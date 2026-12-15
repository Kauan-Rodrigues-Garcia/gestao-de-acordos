-- ============================================================================
-- 20261215150000_avisos_por_email.sql
--
-- Avisos por e-mail de pedido de reset de senha e de ticket novo (pedido do
-- Cleber, 15/12/2026). Ele e o Kauan aprovam os resets e atendem os tickets;
-- longe do sistema (férias, celular), um e-mail por pedido avisa que tem coisa
-- esperando, com um link para a tela certa.
--
-- ## O caminho
--
--   fn_senha_pedir (INSERT em senha_pedidos) ─┐
--   ticket novo    (INSERT em tickets)       ─┴→ gatilho grava em avisos_email
--     → o servidor do link único (server/avisosEmail.ts), a cada minuto, pega
--       um lote (fn_aviso_email_pegar_lote), manda por SMTP e fecha
--       (fn_aviso_email_concluir).
--
-- Mesmo desenho da push_fila (20260930124757): fila no banco, quem manda é
-- outro processo. A fila no banco garante que um pedido feito com o servidor
-- fora do ar (deploy) ainda vira e-mail quando ele volta, e que dois
-- contêineres no ar ao mesmo tempo (o Coolify troca com os dois vivos por uns
-- segundos) não mandam o mesmo e-mail duas vezes: o lote é pego com
-- FOR UPDATE SKIP LOCKED e fica reservado por 5 minutos.
--
-- ## O que NÃO vai no e-mail
--
-- Senha, token, link de reset, motivo do pedido e descrição do ticket. Vai só
-- quem pediu, de quem, a marca, quando e o link para a tela de aprovação /
-- do ticket. A lista de destinatários fica no servidor (AVISOS_EMAIL_PARA),
-- não aqui.
--
-- ## Nada pela tabela
--
-- RLS ligada, nenhuma policy, REVOKE de anon/authenticated. Só os gatilhos
-- (DEFINER) escrevem e só a service_role chama as duas funções.
--
-- Erro no gatilho é engolido e registrado (RAISE WARNING): o aviso NUNCA
-- derruba o pedido de reset nem a abertura do ticket.
--
-- Só pedidos novos entram: nada do que já existe vira e-mail.
-- Uma tabela, dois gatilhos, três funções. Nenhuma linha existente muda.
-- Reexecutável.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '15s';

-- ── 1. A fila ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.avisos_email (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo        TEXT        NOT NULL CHECK (tipo IN ('senha', 'ticket')),
  -- senha_pedidos.id ou tickets.id. Sem FK de propósito: o pedido pode ser
  -- apagado e o registro do aviso continua sendo histórico.
  ref_id      UUID        NOT NULL,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
  pego_em     TIMESTAMPTZ,
  enviado_em  TIMESTAMPTZ,
  tentativas  SMALLINT    NOT NULL DEFAULT 0,
  erro        TEXT,
  CONSTRAINT avisos_email_um_por_pedido UNIQUE (tipo, ref_id)
);

CREATE INDEX IF NOT EXISTS avisos_email_pendentes_idx
  ON public.avisos_email (id) WHERE enviado_em IS NULL;

ALTER TABLE public.avisos_email ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.avisos_email FROM anon, authenticated;
GRANT ALL ON public.avisos_email TO service_role;

COMMENT ON TABLE public.avisos_email IS
  'Fila dos avisos por e-mail (reset de senha pedido, ticket novo). Gravada só '
  'pelos gatilhos; lida só pelo servidor (server/avisosEmail.ts). 20261215150000.';

-- ── 2. Os gatilhos ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.fn_aviso_email_enfileirar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  BEGIN
    INSERT INTO public.avisos_email (tipo, ref_id)
    VALUES (TG_ARGV[0], NEW.id)
    ON CONFLICT ON CONSTRAINT avisos_email_um_por_pedido DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'avisos_email: não enfileirou % %: %', TG_ARGV[0], NEW.id, SQLERRM;
  END;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_aviso_email_enfileirar() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_senha_pedidos_aviso_email ON public.senha_pedidos;
CREATE TRIGGER trg_senha_pedidos_aviso_email
  AFTER INSERT ON public.senha_pedidos
  FOR EACH ROW EXECUTE FUNCTION public.fn_aviso_email_enfileirar('senha');

DROP TRIGGER IF EXISTS trg_tickets_aviso_email ON public.tickets;
CREATE TRIGGER trg_tickets_aviso_email
  AFTER INSERT ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.fn_aviso_email_enfileirar('ticket');

-- ── 3. A marca pela cidade do setor (espelho de src/lib/marca.ts) ──────────

CREATE OR REPLACE FUNCTION public.fn_aviso_email_marca(p_setor UUID, p_empresa UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE(
    (SELECT CASE lower(translate(btrim(c.nome), 'áàâãÁÀÂÃíÍ', 'aaaaaaaaii'))
              WHEN 'birigui' THEN 'BookPlay'
              WHEN 'marilia' THEN 'PaguePlay'
            END
       FROM public.setores s
       JOIN public.rh_celulas c ON c.id = s.cidade_id
      WHERE s.id = p_setor),
    (SELECT e.nome FROM public.empresas e WHERE e.id = p_empresa)
  );
$function$;

REVOKE ALL ON FUNCTION public.fn_aviso_email_marca(UUID, UUID) FROM PUBLIC, anon, authenticated;

-- ── 4. Pegar um lote ────────────────────────────────────────────────────────
--
-- Reserva até p_limite avisos (os não enviados, com menos de 5 tentativas, e
-- sem reserva ou com reserva de mais de 5 minutos) e devolve cada um com o que
-- o e-mail precisa. De carona, apaga os enviados há mais de 30 dias.

CREATE OR REPLACE FUNCTION public.fn_aviso_email_pegar_lote(p_limite INTEGER DEFAULT 20)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_lote JSONB;
BEGIN
  DELETE FROM public.avisos_email
   WHERE enviado_em IS NOT NULL AND enviado_em < now() - INTERVAL '30 days';

  WITH escolhidos AS (
    SELECT a.id
      FROM public.avisos_email a
     WHERE a.enviado_em IS NULL
       AND a.tentativas < 5
       AND (a.pego_em IS NULL OR a.pego_em < now() - INTERVAL '5 minutes')
     ORDER BY a.id
     LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 20), 100))
     FOR UPDATE SKIP LOCKED
  ), pegos AS (
    UPDATE public.avisos_email a
       SET pego_em = now(), tentativas = a.tentativas + 1
      FROM escolhidos e
     WHERE a.id = e.id
    RETURNING a.id, a.tipo, a.ref_id
  )
  SELECT COALESCE(jsonb_agg(item ORDER BY (item->>'id')::BIGINT), '[]'::JSONB)
    INTO v_lote
    FROM (
      SELECT jsonb_build_object(
               'id', p.id,
               'tipo', 'senha',
               'criado_em', sp.criado_em,
               'status', sp.status,
               'solicitante', sp.solicitante_nome,
               'solicitante_setor', (SELECT s.nome FROM public.setores s WHERE s.id = sp.solicitante_setor_id),
               'alvo', sp.alvo_nome,
               'alvo_cargo', sp.alvo_cargo,
               'alvo_setor', (SELECT s.nome FROM public.setores s WHERE s.id = sp.alvo_setor_id),
               'marca', public.fn_aviso_email_marca(COALESCE(sp.alvo_setor_id, sp.solicitante_setor_id), sp.empresa_id)
             ) AS item
        FROM pegos p
        JOIN public.senha_pedidos sp ON sp.id = p.ref_id
       WHERE p.tipo = 'senha'
      UNION ALL
      SELECT jsonb_build_object(
               'id', p.id,
               'tipo', 'ticket',
               'criado_em', t.criado_em,
               'status', t.status,
               'numero', t.numero,
               'assunto', t.assunto,
               'categoria', t.categoria,
               'prioridade', t.prioridade,
               'solicitante', t.aberto_por_nome,
               'solicitante_setor', (SELECT s.nome FROM public.setores s WHERE s.id = t.setor_id),
               'marca', public.fn_aviso_email_marca(t.setor_id, t.empresa_id)
             )
        FROM pegos p
        JOIN public.tickets t ON t.id = p.ref_id
       WHERE p.tipo = 'ticket'
      UNION ALL
      -- O pedido sumiu (apagado) entre o gatilho e agora: volta só o id, e o
      -- servidor fecha sem mandar.
      SELECT jsonb_build_object('id', p.id, 'tipo', p.tipo, 'sumiu', TRUE)
        FROM pegos p
       WHERE NOT EXISTS (SELECT 1 FROM public.senha_pedidos sp WHERE p.tipo = 'senha' AND sp.id = p.ref_id)
         AND NOT EXISTS (SELECT 1 FROM public.tickets t WHERE p.tipo = 'ticket' AND t.id = p.ref_id)
    ) x;

  RETURN v_lote;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_aviso_email_pegar_lote(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_aviso_email_pegar_lote(INTEGER) TO service_role;

-- ── 5. Fechar ───────────────────────────────────────────────────────────────
--
-- p_erro NULL: enviado. Com erro: solta a reserva e guarda o erro; volta no
-- próximo lote até a 5ª tentativa.

CREATE OR REPLACE FUNCTION public.fn_aviso_email_concluir(p_id BIGINT, p_erro TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  UPDATE public.avisos_email
     SET enviado_em = CASE WHEN p_erro IS NULL THEN now() END,
         pego_em    = CASE WHEN p_erro IS NULL THEN pego_em END,
         erro       = left(p_erro, 500)
   WHERE id = p_id;
$function$;

REVOKE ALL ON FUNCTION public.fn_aviso_email_concluir(BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_aviso_email_concluir(BIGINT, TEXT) TO service_role;

COMMIT;
