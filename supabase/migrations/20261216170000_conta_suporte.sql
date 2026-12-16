-- ============================================================================
-- Conta «Suporte»: o agente do gestão pelo Claude Code
-- ============================================================================
--
-- Pedido do Cleber, 16/12/2026. Uma conta própria, «Suporte» (cargo
-- administrador, `robo = true`), para a IA atender tickets, aprovar ou recusar
-- reset de senha (sempre com o «pode» de quem está no comando) e ler resumos e
-- números do sistema, por um MCP local (`scripts/suporte-mcp/`).
--
-- O que muda:
--   1. `suporte_contas`: quem é conta de suporte. Sem acesso pelo app; só a
--      service_role grava. Apagar a linha tira todo o poder extra da conta.
--   2. `fn_user_e_suporte()` e a guarda `fn_suporte_exigir()` (suporte ou
--      super admin).
--   3. Reset de senha: `fn_senha_pedido_reservar` e `fn_senha_pedido_recusar`
--      aceitavam só super admin; agora aceitam também a conta de suporte.
--      Cópia fiel da definição VIVA em 16/12/2026, só a guarda muda.
--   4. Funções `fn_suporte_*` (leitura e ação), todas SECURITY DEFINER, só
--      para `authenticated` e barradas pela guarda. Leem todas as empresas.
--      As ações passam pelos gatilhos de sempre (eventos, notificações,
--      avisos por e-mail): para quem abriu o ticket, quem agiu é «Suporte».
--   5. `fn_suporte_registrar`: o MCP grava no `logs_sistema` cada ação, com
--      quem autorizou.
--
-- Nunca sai daqui: senha provisória, token, CPF. A conta em si (auth + perfil
-- + linha em `suporte_contas`) é criada fora da migration, uma vez.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '15s';

-- ── 1. Quem é conta de suporte ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.suporte_contas (
  perfil_id  UUID PRIMARY KEY REFERENCES public.perfis(id) ON DELETE CASCADE,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.suporte_contas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.suporte_contas FROM anon, authenticated;
GRANT ALL ON public.suporte_contas TO service_role;
COMMENT ON TABLE public.suporte_contas IS
  'Contas de suporte (agente do Claude Code). Só service_role grava. 20261216170000.';

-- ── 2. A conta da sessão é de suporte? ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_user_e_suporte()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.suporte_contas sc
      JOIN public.perfis p ON p.id = sc.perfil_id
     WHERE sc.perfil_id = (SELECT auth.uid())
       AND COALESCE(p.ativo, TRUE)
       AND NOT COALESCE(p.arquivado, FALSE)
       AND p.situacao IS DISTINCT FROM 'desligado'
  );
$function$;
REVOKE ALL ON FUNCTION public.fn_user_e_suporte() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_user_e_suporte() TO authenticated;

CREATE OR REPLACE FUNCTION public.fn_suporte_exigir()
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT (public.fn_user_e_suporte() OR public.fn_user_is_super_admin()) THEN
    RAISE EXCEPTION 'SUPORTE_SEM_PERMISSAO: só a conta de suporte usa isto'
      USING ERRCODE = '42501';
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.fn_suporte_exigir() FROM PUBLIC, anon, authenticated;

-- ── 3. Reset de senha: a conta de suporte também decide ─────────────────────
CREATE OR REPLACE FUNCTION public.fn_senha_pedido_reservar(p_pedido uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_eu    UUID := (SELECT auth.uid());
  v_p     public.senha_pedidos%ROWTYPE;
  v_alvo  public.perfis%ROWTYPE;
  v_outro TEXT;
BEGIN
  IF v_eu IS NULL OR NOT (public.fn_user_is_super_admin() OR public.fn_user_e_suporte()) THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'so_super_admin');
  END IF;
  SELECT * INTO v_p FROM public.senha_pedidos WHERE id = p_pedido FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'pedido_inexistente'); END IF;
  IF v_p.status = 'executando' AND v_p.reservado_em >= now() - INTERVAL '5 minutes'
     AND v_p.reservado_por IS DISTINCT FROM v_eu THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'em_andamento',
      'por', (SELECT nome FROM public.perfis WHERE id = v_p.reservado_por));
  END IF;
  IF v_p.status NOT IN ('pendente', 'executando', 'expirado') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ja_decidido', 'por', v_p.decidido_por_nome);
  END IF;
  IF v_p.status = 'expirado' THEN
    SELECT sp.solicitante_nome INTO v_outro
      FROM public.senha_pedidos sp
     WHERE sp.alvo_id = v_p.alvo_id AND sp.id <> v_p.id AND sp.status IN ('pendente', 'executando')
     LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object('ok', FALSE, 'erro', 'ja_pedido', 'por', v_outro);
    END IF;
  END IF;
  SELECT * INTO v_alvo FROM public.perfis WHERE id = v_p.alvo_id;
  IF NOT FOUND OR NOT public.fn_senha_pode_ser_pedido(v_alvo) THEN
    UPDATE public.senha_pedidos
       SET status = 'cancelado', decidido_por_id = v_eu,
           decidido_por_nome = (SELECT nome FROM public.perfis WHERE id = v_eu),
           decidido_em = now(), erro = 'A pessoa foi desligada, excluída ou mudou para um cargo de cúpula.'
     WHERE id = v_p.id;
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'sem_efeito');
  END IF;
  UPDATE public.senha_pedidos
     SET status = 'executando', reservado_por = v_eu, reservado_em = now()
   WHERE id = v_p.id;
  RETURN jsonb_build_object('ok', TRUE, 'alvo_id', v_alvo.id, 'alvo_nome', v_alvo.nome,
                            'alvo_usuario', v_alvo.usuario, 'empresa_id', v_alvo.empresa_id,
                            'solicitante_nome', v_p.solicitante_nome);
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_senha_pedido_recusar(p_pedido uuid, p_motivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_eu     UUID := (SELECT auth.uid());
  v_nome   TEXT;
  v_p      public.senha_pedidos%ROWTYPE;
  v_motivo TEXT := NULLIF(btrim(COALESCE(p_motivo, '')), '');
BEGIN
  IF v_eu IS NULL OR NOT (public.fn_user_is_super_admin() OR public.fn_user_e_suporte()) THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'so_super_admin');
  END IF;
  IF length(COALESCE(v_motivo, '')) > 300 THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'motivo_longo');
  END IF;

  SELECT * INTO v_p FROM public.senha_pedidos WHERE id = p_pedido FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'pedido_inexistente'); END IF;
  IF v_p.status = 'executando' AND v_p.reservado_em >= now() - INTERVAL '5 minutes' THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'em_andamento');
  END IF;
  IF v_p.status NOT IN ('pendente', 'executando') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ja_decidido', 'por', v_p.decidido_por_nome);
  END IF;

  SELECT nome INTO v_nome FROM public.perfis WHERE id = v_eu;
  UPDATE public.senha_pedidos
     SET status = 'recusado', decidido_por_id = v_eu, decidido_por_nome = v_nome,
         decidido_em = now(), motivo_recusa = v_motivo
   WHERE id = v_p.id;

  IF v_p.solicitante_id IS NOT NULL THEN
    INSERT INTO public.notificacoes (usuario_id, titulo, mensagem, empresa_id, rota, autor_id, autor_nome)
    SELECT v_p.solicitante_id, 'Reset de senha recusado',
           format('O pedido de resetar a senha de %s foi recusado%s', v_p.alvo_nome,
                  CASE WHEN v_motivo IS NULL THEN '.' ELSE ': ' || v_motivo END),
           s.empresa_id, '/senhas', v_eu, v_nome
      FROM public.perfis s WHERE s.id = v_p.solicitante_id;
  END IF;

  RETURN jsonb_build_object('ok', TRUE);
END;
$function$;

-- ── 4a. Resumo do dia ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_suporte_resumo()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_hoje DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::DATE;
  v      JSONB;
BEGIN
  PERFORM public.fn_suporte_exigir();

  SELECT jsonb_build_object(
    'agora', now(),
    'tickets', (
      SELECT jsonb_build_object(
        'abertos',          COALESCE(sum(x.n), 0),
        'por_status',       COALESCE(jsonb_object_agg(x.status, x.n) FILTER (WHERE x.status IS NOT NULL), '{}'::JSONB),
        'sem_responsavel',  COALESCE(sum(x.sem_resp), 0),
        'parados_2_dias',   COALESCE(sum(x.parados), 0),
        'mais_antigo',      min(x.mais_antigo)
      )
      FROM (
        SELECT t.status, count(*) AS n,
               count(*) FILTER (WHERE t.responsavel_id IS NULL) AS sem_resp,
               count(*) FILTER (WHERE t.atualizado_em < now() - INTERVAL '2 days') AS parados,
               min(t.criado_em) AS mais_antigo
          FROM public.tickets t
         WHERE t.status IN ('aberto', 'em_andamento', 'pendente')
         GROUP BY t.status
      ) x
    ),
    'senhas', jsonb_build_object(
      'pendentes',     (SELECT count(*) FROM public.senha_pedidos WHERE status IN ('pendente', 'executando')),
      'mais_antigo',   (SELECT min(criado_em) FROM public.senha_pedidos WHERE status IN ('pendente', 'executando')),
      'expirados_24h', (SELECT count(*) FROM public.senha_pedidos
                         WHERE status = 'expirado' AND COALESCE(expira_em, criado_em) > now() - INTERVAL '24 hours')
    ),
    'transferencias_pendentes', (SELECT count(*) FROM public.transferencia_pedidos WHERE status = 'pendente'),
    'avisos_email', jsonb_build_object(
      'na_fila',  (SELECT count(*) FROM public.avisos_email WHERE enviado_em IS NULL AND tentativas < 5),
      'com_erro', (SELECT count(*) FROM public.avisos_email WHERE enviado_em IS NULL AND erro IS NOT NULL)
    ),
    'cron_24h', jsonb_build_object(
      'ok',     (SELECT count(*) FROM cron.job_run_details WHERE status = 'succeeded' AND start_time > now() - INTERVAL '24 hours'),
      'falhas', (SELECT COALESCE(jsonb_agg(jsonb_build_object('job', f.jobname, 'vezes', f.n, 'ultima', f.ultima) ORDER BY f.n DESC), '[]'::JSONB)
                   FROM (SELECT j.jobname, count(*) AS n, max(d.start_time) AS ultima
                           FROM cron.job_run_details d
                           JOIN cron.job j ON j.jobid = d.jobid
                          WHERE d.status = 'failed' AND d.start_time > now() - INTERVAL '24 hours'
                          GROUP BY j.jobname) f)
    ),
    'acordos_hoje', (SELECT count(*) FROM public.acordos
                      WHERE criado_em >= (v_hoje::TIMESTAMP AT TIME ZONE 'America/Sao_Paulo'))
  ) INTO v;

  RETURN v;
END;
$function$;

-- ── 4b. Tickets ─────────────────────────────────────────────────────────────
-- Abertos (aberto/em andamento/pendente) ou, com p_abertos = false, todos dos
-- últimos 30 dias.
CREATE OR REPLACE FUNCTION public.fn_suporte_tickets(p_abertos BOOLEAN DEFAULT TRUE, p_limite INTEGER DEFAULT 50)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v JSONB;
BEGIN
  PERFORM public.fn_suporte_exigir();

  SELECT COALESCE(jsonb_agg(item ORDER BY ordem_prio, criado), '[]'::JSONB) INTO v
    FROM (
      SELECT jsonb_build_object(
               'numero',        t.numero,
               'status',        t.status,
               'prioridade',    t.prioridade,
               'categoria',     t.categoria,
               'assunto',       t.assunto,
               'aberto_por',    t.aberto_por_nome,
               'setor',         s.nome,
               'empresa',       e.nome,
               'responsavel',   t.responsavel_nome,
               'criado_em',     t.criado_em,
               'atualizado_em', t.atualizado_em,
               'fechado_em',    t.fechado_em,
               'mensagens',     (SELECT count(*) FROM public.tickets_mensagens m WHERE m.ticket_id = t.id),
               'ultima_mensagem_em', (SELECT max(m.criado_em) FROM public.tickets_mensagens m WHERE m.ticket_id = t.id)
             ) AS item,
             CASE t.prioridade WHEN 'urgente' THEN 0 WHEN 'alta' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END AS ordem_prio,
             t.criado_em AS criado
        FROM public.tickets t
        LEFT JOIN public.setores s  ON s.id = t.setor_id
        LEFT JOIN public.empresas e ON e.id = t.empresa_id
       WHERE CASE WHEN COALESCE(p_abertos, TRUE)
                  THEN t.status IN ('aberto', 'em_andamento', 'pendente')
                  ELSE t.criado_em > now() - INTERVAL '30 days' END
       ORDER BY ordem_prio, t.criado_em
       LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 50), 200))
    ) x;

  RETURN v;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_suporte_ticket(p_numero BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  t public.tickets%ROWTYPE;
BEGIN
  PERFORM public.fn_suporte_exigir();

  SELECT * INTO t FROM public.tickets WHERE numero = p_numero;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ticket_inexistente');
  END IF;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'numero',        t.numero,
    'status',        t.status,
    'prioridade',    t.prioridade,
    'categoria',     t.categoria,
    'assunto',       t.assunto,
    'descricao',     t.descricao,
    'campos',        t.campos,
    'aberto_por',    t.aberto_por_nome,
    'cargo_de_quem_abriu', (SELECT p.perfil::TEXT FROM public.perfis p WHERE p.id = t.aberto_por),
    'setor',         (SELECT s.nome FROM public.setores s WHERE s.id = t.setor_id),
    'empresa',       (SELECT e.nome FROM public.empresas e WHERE e.id = t.empresa_id),
    'responsavel',   t.responsavel_nome,
    'criado_em',     t.criado_em,
    'atualizado_em', t.atualizado_em,
    'fechado_em',    t.fechado_em,
    'mensagens', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
               'em', m.criado_em, 'autor', m.autor_nome, 'texto', m.texto,
               'anexos', jsonb_array_length(m.anexos)) ORDER BY m.criado_em), '[]'::JSONB)
        FROM public.tickets_mensagens m WHERE m.ticket_id = t.id),
    'eventos', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
               'em', ev.criado_em, 'autor', ev.autor_nome, 'tipo', ev.tipo, 'de', ev.de, 'para', ev.para)
               ORDER BY ev.criado_em), '[]'::JSONB)
        FROM public.tickets_eventos ev WHERE ev.ticket_id = t.id)
  );
END;
$function$;

-- Assumir: a conta vira responsável; «aberto» passa a «em andamento».
CREATE OR REPLACE FUNCTION public.fn_suporte_ticket_assumir(p_numero BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_eu   UUID := (SELECT auth.uid());
  v_nome TEXT;
  t      public.tickets%ROWTYPE;
BEGIN
  PERFORM public.fn_suporte_exigir();
  SELECT nome INTO v_nome FROM public.perfis WHERE id = v_eu;

  SELECT * INTO t FROM public.tickets WHERE numero = p_numero FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ticket_inexistente');
  END IF;
  IF t.status IN ('concluido', 'recusado', 'cancelado') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ticket_fechado', 'status', t.status);
  END IF;

  UPDATE public.tickets
     SET responsavel_id   = v_eu,
         responsavel_nome = v_nome,
         status           = CASE WHEN status = 'aberto' THEN 'em_andamento' ELSE status END
   WHERE id = t.id;

  RETURN jsonb_build_object('ok', TRUE, 'numero', t.numero,
    'status', CASE WHEN t.status = 'aberto' THEN 'em_andamento' ELSE t.status END);
END;
$function$;

-- Status: em andamento, pendente, concluído, recusado (ou de volta a aberto).
-- Cancelar é de quem abriu, não daqui. Sem responsável, a conta assume.
CREATE OR REPLACE FUNCTION public.fn_suporte_ticket_status(p_numero BIGINT, p_status TEXT)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_eu   UUID := (SELECT auth.uid());
  v_nome TEXT;
  t      public.tickets%ROWTYPE;
BEGIN
  PERFORM public.fn_suporte_exigir();
  IF p_status IS NULL OR p_status NOT IN ('aberto', 'em_andamento', 'pendente', 'concluido', 'recusado') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'status_invalido');
  END IF;
  SELECT nome INTO v_nome FROM public.perfis WHERE id = v_eu;

  SELECT * INTO t FROM public.tickets WHERE numero = p_numero FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ticket_inexistente');
  END IF;
  IF t.status = 'cancelado' THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ticket_cancelado');
  END IF;
  IF t.status = p_status THEN
    RETURN jsonb_build_object('ok', TRUE, 'numero', t.numero, 'status', t.status, 'sem_mudanca', TRUE);
  END IF;

  UPDATE public.tickets
     SET status           = p_status,
         responsavel_id   = CASE WHEN responsavel_id IS NULL AND p_status <> 'aberto' THEN v_eu ELSE responsavel_id END,
         responsavel_nome = CASE WHEN responsavel_id IS NULL AND p_status <> 'aberto' THEN v_nome ELSE responsavel_nome END
   WHERE id = t.id;

  RETURN jsonb_build_object('ok', TRUE, 'numero', t.numero, 'de', t.status, 'status', p_status);
END;
$function$;

-- Responder: mensagem no ticket em nome da conta. A assinatura vem pronta no
-- texto (o MCP põe).
CREATE OR REPLACE FUNCTION public.fn_suporte_ticket_responder(p_numero BIGINT, p_texto TEXT)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_eu    UUID := (SELECT auth.uid());
  v_texto TEXT := NULLIF(btrim(COALESCE(p_texto, '')), '');
  v_id    UUID;
  t       public.tickets%ROWTYPE;
BEGIN
  PERFORM public.fn_suporte_exigir();
  IF v_texto IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'texto_vazio');
  END IF;
  IF length(v_texto) > 4000 THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'texto_longo');
  END IF;

  SELECT * INTO t FROM public.tickets WHERE numero = p_numero;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ticket_inexistente');
  END IF;

  INSERT INTO public.tickets_mensagens (ticket_id, autor_id, autor_nome, autor_foto, texto)
  SELECT t.id, p.id, p.nome, p.foto_url, v_texto
    FROM public.perfis p WHERE p.id = v_eu
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('ok', TRUE, 'numero', t.numero, 'mensagem_id', v_id);
END;
$function$;

-- Categoria: corrigir a que veio errada (as chaves de `Tickets/categorias.ts`).
CREATE OR REPLACE FUNCTION public.fn_suporte_ticket_categoria(p_numero BIGINT, p_categoria TEXT)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  t public.tickets%ROWTYPE;
BEGIN
  PERFORM public.fn_suporte_exigir();
  IF p_categoria IS NULL OR p_categoria NOT IN (
       'senha', 'acesso', 'erro_acordo', 'erro_venda', 'erro_sistema', 'recebimento',
       'divergencia_venda', 'cadastro_usuario', 'equipe', 'melhoria', 'outro') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'categoria_invalida');
  END IF;

  SELECT * INTO t FROM public.tickets WHERE numero = p_numero FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'ticket_inexistente');
  END IF;

  UPDATE public.tickets SET categoria = p_categoria WHERE id = t.id;
  RETURN jsonb_build_object('ok', TRUE, 'numero', t.numero, 'de', t.categoria, 'para', p_categoria);
END;
$function$;

-- ── 4c. Pedidos de reset de senha (sem a senha) ─────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_suporte_senhas(p_pendentes BOOLEAN DEFAULT TRUE)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v JSONB;
BEGIN
  PERFORM public.fn_suporte_exigir();

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id',                sp.id,
           'status',            sp.status,
           'criado_em',         sp.criado_em,
           'expira_em',         sp.expira_em,
           'solicitante',       sp.solicitante_nome,
           'solicitante_cargo', sp.solicitante_cargo,
           'solicitante_setor', (SELECT s.nome FROM public.setores s WHERE s.id = sp.solicitante_setor_id),
           'alvo',              sp.alvo_nome,
           'alvo_usuario',      sp.alvo_usuario,
           'alvo_cargo',        sp.alvo_cargo,
           'alvo_setor',        (SELECT s.nome FROM public.setores s WHERE s.id = sp.alvo_setor_id),
           'alvo_ativo',        (SELECT COALESCE(p.ativo, TRUE) AND p.situacao IS DISTINCT FROM 'desligado'
                                   FROM public.perfis p WHERE p.id = sp.alvo_id),
           'empresa',           (SELECT e.nome FROM public.empresas e WHERE e.id = sp.empresa_id),
           'motivo',            sp.motivo,
           'decidido_por',      sp.decidido_por_nome,
           'decidido_em',       sp.decidido_em,
           'motivo_recusa',     sp.motivo_recusa
         ) ORDER BY sp.criado_em), '[]'::JSONB)
    INTO v
    FROM public.senha_pedidos sp
   WHERE CASE WHEN COALESCE(p_pendentes, TRUE)
              THEN sp.status IN ('pendente', 'executando')
              ELSE sp.criado_em > now() - INTERVAL '7 days' END;

  RETURN v;
END;
$function$;

-- ── 4d. Consultas prontas (só números agregados) ────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_suporte_consulta(p_nome TEXT, p_mes INTEGER DEFAULT NULL, p_ano INTEGER DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_agora  TIMESTAMP := now() AT TIME ZONE 'America/Sao_Paulo';
  v_mes    INTEGER := COALESCE(p_mes, EXTRACT(MONTH FROM v_agora)::INTEGER);
  v_ano    INTEGER := COALESCE(p_ano, EXTRACT(YEAR FROM v_agora)::INTEGER);
  v_ini    TIMESTAMPTZ;
  v_fim    TIMESTAMPTZ;
  v        JSONB;
BEGIN
  PERFORM public.fn_suporte_exigir();
  IF v_mes NOT BETWEEN 1 AND 12 OR v_ano NOT BETWEEN 2024 AND 2100 THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'periodo_invalido');
  END IF;
  v_ini := make_timestamp(v_ano, v_mes, 1, 0, 0, 0) AT TIME ZONE 'America/Sao_Paulo';
  v_fim := (make_timestamp(v_ano, v_mes, 1, 0, 0, 0) + INTERVAL '1 month') AT TIME ZONE 'America/Sao_Paulo';

  IF p_nome = 'acordos_por_setor' THEN
    -- Acordos CADASTRADOS no mês (criado_em), por empresa e setor. Não é
    -- recebimento: recebido tem regra própria (59, Analítico, conciliação).
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'empresa', x.empresa, 'setor', x.setor, 'acordos', x.n, 'valor', x.valor,
             'pagos', x.pagos, 'nao_pagos', x.nao_pagos, 'verificar', x.verificar)
             ORDER BY x.empresa, x.n DESC), '[]'::JSONB) INTO v
      FROM (
        SELECT e.nome AS empresa, COALESCE(s.nome, '(sem setor)') AS setor, count(*) AS n,
               round(sum(a.valor), 2) AS valor,
               count(*) FILTER (WHERE a.status = 'pago') AS pagos,
               count(*) FILTER (WHERE a.status = 'nao_pago') AS nao_pagos,
               count(*) FILTER (WHERE a.status = 'verificar_pendente') AS verificar
          FROM public.acordos a
          LEFT JOIN public.setores s  ON s.id = a.setor_id
          LEFT JOIN public.empresas e ON e.id = a.empresa_id
         WHERE a.criado_em >= v_ini AND a.criado_em < v_fim
         GROUP BY e.nome, s.nome
      ) x;

  ELSIF p_nome = 'pessoas_por_setor' THEN
    -- Quem está ativo hoje, por empresa, setor e cargo (cadastro; sem clones,
    -- sem robôs). O período não se aplica.
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'empresa', x.empresa, 'setor', x.setor, 'cargo', x.cargo, 'pessoas', x.n)
             ORDER BY x.empresa, x.setor, x.cargo), '[]'::JSONB) INTO v
      FROM (
        SELECT e.nome AS empresa, COALESCE(s.nome, '(sem setor)') AS setor, p.perfil::TEXT AS cargo, count(*) AS n
          FROM public.perfis p
          LEFT JOIN public.setores s  ON s.id = p.setor_id
          LEFT JOIN public.empresas e ON e.id = p.empresa_id
         WHERE COALESCE(p.ativo, TRUE) AND NOT COALESCE(p.arquivado, FALSE)
           AND p.situacao IS DISTINCT FROM 'desligado' AND NOT COALESCE(p.robo, FALSE)
         GROUP BY e.nome, s.nome, p.perfil
      ) x;

  ELSIF p_nome = 'tickets_do_mes' THEN
    SELECT jsonb_build_object(
             'abertos_no_mes', count(*),
             'por_categoria',  COALESCE((SELECT jsonb_object_agg(c.categoria, c.n) FROM (
                                 SELECT categoria, count(*) n FROM public.tickets
                                  WHERE criado_em >= v_ini AND criado_em < v_fim GROUP BY categoria) c), '{}'::JSONB),
             'por_status',     COALESCE((SELECT jsonb_object_agg(c.status, c.n) FROM (
                                 SELECT status, count(*) n FROM public.tickets
                                  WHERE criado_em >= v_ini AND criado_em < v_fim GROUP BY status) c), '{}'::JSONB),
             'horas_ate_fechar_media', round((avg(EXTRACT(EPOCH FROM (fechado_em - criado_em)) / 3600)
                                         FILTER (WHERE fechado_em IS NOT NULL))::NUMERIC, 1))
      INTO v
      FROM public.tickets
     WHERE criado_em >= v_ini AND criado_em < v_fim;

  ELSIF p_nome = 'senhas_do_mes' THEN
    SELECT jsonb_build_object(
             'pedidos',    count(*),
             'por_status', COALESCE((SELECT jsonb_object_agg(c.status, c.n) FROM (
                             SELECT status, count(*) n FROM public.senha_pedidos
                              WHERE criado_em >= v_ini AND criado_em < v_fim GROUP BY status) c), '{}'::JSONB),
             'minutos_ate_decidir_media', round((avg(EXTRACT(EPOCH FROM (decidido_em - criado_em)) / 60)
                                            FILTER (WHERE decidido_em IS NOT NULL))::NUMERIC, 1))
      INTO v
      FROM public.senha_pedidos
     WHERE criado_em >= v_ini AND criado_em < v_fim;

  ELSE
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'consulta_desconhecida',
      'disponiveis', jsonb_build_array('acordos_por_setor', 'pessoas_por_setor', 'tickets_do_mes', 'senhas_do_mes'));
  END IF;

  RETURN jsonb_build_object('ok', TRUE, 'consulta', p_nome, 'mes', v_mes, 'ano', v_ano, 'dados', v);
END;
$function$;

-- ── 5. Registro de cada ação, com quem autorizou ────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_suporte_registrar(p_acao TEXT, p_descricao TEXT, p_detalhes JSONB DEFAULT '{}'::JSONB)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_eu UUID := (SELECT auth.uid());
BEGIN
  PERFORM public.fn_suporte_exigir();
  IF p_acao IS NULL OR p_acao !~ '^suporte_[a-z_]{1,40}$' THEN
    RAISE EXCEPTION 'acao invalida' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.logs_sistema
    (usuario_id, usuario_nome, usuario_cargo, empresa_id, acao, categoria, severidade, origem,
     descricao, detalhes)
  SELECT p.id, p.nome, p.perfil::TEXT, p.empresa_id, p_acao, 'sistema',
         CASE WHEN p_acao LIKE 'suporte_senha%' THEN 'critico' ELSE 'info' END, 'api',
         left(COALESCE(p_descricao, p_acao), 500), COALESCE(p_detalhes, '{}'::JSONB)
    FROM public.perfis p WHERE p.id = v_eu;
END;
$function$;

-- ── Permissões: só authenticated (a guarda decide quem passa) ───────────────
DO $grants$
DECLARE
  f RECORD;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS assinatura
      FROM pg_proc p
     WHERE p.pronamespace = 'public'::regnamespace
       AND p.proname IN ('fn_suporte_resumo', 'fn_suporte_tickets', 'fn_suporte_ticket',
                         'fn_suporte_ticket_assumir', 'fn_suporte_ticket_status',
                         'fn_suporte_ticket_responder', 'fn_suporte_ticket_categoria',
                         'fn_suporte_senhas', 'fn_suporte_consulta', 'fn_suporte_registrar')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f.assinatura);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.assinatura);
  END LOOP;
END;
$grants$;

COMMIT;
