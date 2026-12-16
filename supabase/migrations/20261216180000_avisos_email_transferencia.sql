-- ============================================================================
-- 20261216180000_avisos_email_transferencia.sql
--
-- Pedido de transferência de setor também vira aviso por e-mail (pedido do
-- Cleber, 16/12/2026), junto com reset de senha e ticket novo
-- (20261215150000_avisos_por_email).
--
--   fn_transferencia_pedir (INSERT em transferencia_pedidos)
--     → gatilho grava em avisos_email (tipo 'transferencia')
--     → server/avisosEmail.ts manda «[Gestão] Transferência: …».
--
-- O pedido e as pessoas (transferencia_pedido_itens) entram na mesma
-- transação; o aviso só fica visível depois do COMMIT, então quando o servidor
-- pega o lote as pessoas já estão lá.
--
-- No e-mail vai: quem pediu (nome, cargo, setor), tirar ou trazer, setor de
-- origem e de destino, quantas pessoas e até 5 nomes, a marca e o link da tela
-- de Transferências. NÃO vai o motivo do pedido (mesma regra dos outros).
--
-- Muda: o CHECK de avisos_email.tipo (ganha 'transferencia'), um gatilho novo
-- e fn_aviso_email_pegar_lote (igual à de 20261215150000 + o ramo novo).
-- Nenhuma linha existente muda. Só pedidos novos entram. Reexecutável.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '15s';

-- ── 1. O tipo novo ──────────────────────────────────────────────────────────

ALTER TABLE public.avisos_email DROP CONSTRAINT IF EXISTS avisos_email_tipo_check;
ALTER TABLE public.avisos_email
  ADD CONSTRAINT avisos_email_tipo_check CHECK (tipo IN ('senha', 'ticket', 'transferencia'));

COMMENT ON TABLE public.avisos_email IS
  'Fila dos avisos por e-mail (reset de senha pedido, ticket novo, pedido de transferência). '
  'Gravada só pelos gatilhos; lida só pelo servidor (server/avisosEmail.ts). 20261215150000 + 20261216180000.';

-- ── 2. O gatilho (mesma função dos outros dois) ────────────────────────────

DROP TRIGGER IF EXISTS trg_transferencia_pedidos_aviso_email ON public.transferencia_pedidos;
CREATE TRIGGER trg_transferencia_pedidos_aviso_email
  AFTER INSERT ON public.transferencia_pedidos
  FOR EACH ROW EXECUTE FUNCTION public.fn_aviso_email_enfileirar('transferencia');

-- ── 3. O lote, agora com transferência ─────────────────────────────────────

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
      SELECT jsonb_build_object(
               'id', p.id,
               'tipo', 'transferencia',
               'criado_em', tp.criado_em,
               'status', tp.status,
               'direcao', tp.direcao,
               'solicitante', tp.solicitante_nome,
               'solicitante_cargo', tp.solicitante_cargo,
               'solicitante_setor', (SELECT s.nome FROM public.setores s WHERE s.id = tp.solicitante_setor_id),
               'origem', (SELECT s.nome FROM public.setores s WHERE s.id = tp.origem_setor_id),
               'destino', (SELECT s.nome FROM public.setores s WHERE s.id = tp.destino_setor_id),
               'pessoas', (SELECT count(*) FROM public.transferencia_pedido_itens i WHERE i.pedido_id = tp.id),
               'nomes', COALESCE((SELECT jsonb_agg(x.perfil_nome ORDER BY x.perfil_nome)
                                    FROM (SELECT i.perfil_nome FROM public.transferencia_pedido_itens i
                                           WHERE i.pedido_id = tp.id
                                           ORDER BY i.perfil_nome LIMIT 5) x), '[]'::JSONB),
               'marca', public.fn_aviso_email_marca(tp.solicitante_setor_id, tp.empresa_id)
             )
        FROM pegos p
        JOIN public.transferencia_pedidos tp ON tp.id = p.ref_id
       WHERE p.tipo = 'transferencia'
      UNION ALL
      -- O pedido sumiu (apagado) entre o gatilho e agora: volta só o id, e o
      -- servidor fecha sem mandar.
      SELECT jsonb_build_object('id', p.id, 'tipo', p.tipo, 'sumiu', TRUE)
        FROM pegos p
       WHERE NOT EXISTS (SELECT 1 FROM public.senha_pedidos sp WHERE p.tipo = 'senha' AND sp.id = p.ref_id)
         AND NOT EXISTS (SELECT 1 FROM public.tickets t WHERE p.tipo = 'ticket' AND t.id = p.ref_id)
         AND NOT EXISTS (SELECT 1 FROM public.transferencia_pedidos tp WHERE p.tipo = 'transferencia' AND tp.id = p.ref_id)
    ) x;

  RETURN v_lote;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_aviso_email_pegar_lote(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_aviso_email_pegar_lote(INTEGER) TO service_role;

COMMIT;
