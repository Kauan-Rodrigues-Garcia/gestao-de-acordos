-- ============================================================================
-- Pix automático — a correção de valor se distribui pelos NRs da pessoa
-- 09/12/2026
-- ============================================================================
--
-- ## O defeito
--
-- Pedido do usuário (09/12): «não está sendo descontado no próximo NR
-- aprovado, só está descontando em 1, assim ficando valor sobrando».
--
-- Desde 20261117140000 um saldo fica preso a UM NR por vez
-- (`pix_automatico_saldos.acordo_id`). O NR desconta no máximo a comissão dele
-- e o resto só procurava outro NR DEPOIS que aquele fosse pago. Só que o
-- pagamento é em lote: a lista sai com todos os NRs aprovados da pessoa de uma
-- vez, e o resto nunca entrava. Ex. (09/12): a Agatha tinha −R$ 10,00 e 7 NRs
-- aprovados; o desconto foi só de R$ 3,42 num NR e os R$ 6,58 ficaram de fora.
--
-- ## O conserto
--
--   1. O saldo se DISTRIBUI na hora por quantos NRs aprovados e não pagos
--      forem precisos. Cada NR continua levando no máximo a comissão dele
--      (nunca fica negativo).
--   2. Menos trabalho: se existe um NR cuja comissão cobre o desconto inteiro,
--      ele leva tudo sozinho (o mais antigo deles). Só quando nenhum cobre o
--      desconto é repartido, começando pelo NR de maior comissão — o menor
--      número de NRs possível.
--   3. Ordem dos NRs (decisão do usuário, 09/12: «sempre atual do mês»):
--      primeiro os do MÊS ATUAL (horário de Brasília) — o pagamento sai mês a
--      mês, e correção em NR de outro mês não entrava no lote; depois os dos
--      últimos 45 dias; por último os mais antigos. Ex. (09/12): a Heloisa
--      tinha −8,59 num NR de 30/11, fora da lista de dezembro.
--   4. As partes de um saldo são os NRs NÃO PAGOS da pessoa com `ajuste_valor`
--      (só as RPCs do saldo gravam esse campo). `acordo_id` passa a apontar
--      para uma das partes — a primeira — e serve só de etiqueta.
--   5. Pagar um NR quita a parte dele; as outras partes já estão nos outros
--      NRs. Desfazer o pagamento devolve a parte ao saldo, e o NR continua com
--      ela.
--   6. Agora: os saldos em aberto saem dos NRs não pagos e são distribuídos de
--      novo pela regra nova (ALTERA DADOS — só `ajuste_*` de NR não pago e a
--      etiqueta do saldo; nenhum valor de saldo muda).
--
-- Reexecutável. Nenhuma tabela nova.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '120s';

-- ── Quanto do saldo já está nos NRs ────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.fn_pix_saldo_reservado(p_empresa UUID, p_operador UUID)
RETURNS NUMERIC
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT ROUND(COALESCE(SUM(a.ajuste_valor), 0), 2)
    FROM public.pix_automatico_acordos a
   WHERE a.empresa_id = p_empresa AND a.operador_id = p_operador
     AND a.ajuste_valor IS NOT NULL AND NOT COALESCE(a.pago, FALSE);
$function$;

-- A etiqueta do saldo: a primeira parte que ainda não foi paga (ou nenhuma).
CREATE OR REPLACE FUNCTION public.fn_pix_saldo_ponteiro(p_empresa UUID, p_operador UUID)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_id UUID;
BEGIN
  SELECT a.id INTO v_id
    FROM public.pix_automatico_acordos a
   WHERE a.empresa_id = p_empresa AND a.operador_id = p_operador
     AND a.ajuste_valor IS NOT NULL AND NOT COALESCE(a.pago, FALSE)
   ORDER BY a.ajuste_em NULLS LAST, a.criado_em, a.id
   LIMIT 1;

  UPDATE public.pix_automatico_saldos
     SET acordo_id     = v_id,
         reservado_em  = CASE WHEN v_id IS NULL THEN NULL ELSE NOW() END,
         atualizado_em = NOW()
   WHERE empresa_id = p_empresa AND operador_id = p_operador
     AND acordo_id IS DISTINCT FROM v_id;

  RETURN v_id;
END;
$function$;

-- Tira a correção de todos os NRs não pagos da pessoa. Devolve os NRs, «111, 222».
CREATE OR REPLACE FUNCTION public.fn_pix_saldo_limpar_partes(p_empresa UUID, p_operador UUID)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_nrs TEXT;
BEGIN
  PERFORM set_config('app.pix_saldo_rpc', '1', true);
  WITH limpos AS (
    UPDATE public.pix_automatico_acordos
       SET ajuste_valor = NULL, ajuste_motivo = NULL, ajuste_em = NULL,
           ajuste_por = NULL, ajuste_por_nome = NULL
     WHERE empresa_id = p_empresa AND operador_id = p_operador
       AND ajuste_valor IS NOT NULL AND NOT COALESCE(pago, FALSE)
    RETURNING nr_cliente
  )
  SELECT string_agg(nr_cliente, ', ' ORDER BY nr_cliente) INTO v_nrs FROM limpos;
  PERFORM set_config('app.pix_saldo_rpc', '', true);

  UPDATE public.pix_automatico_saldos
     SET acordo_id = NULL, reservado_em = NULL, atualizado_em = NOW()
   WHERE empresa_id = p_empresa AND operador_id = p_operador AND acordo_id IS NOT NULL;

  RETURN v_nrs;
END;
$function$;

-- Grava UMA parte num NR e confere que ficou. Interna.
CREATE OR REPLACE FUNCTION public.fn_pix_saldo_gravar_parte(
  p_acordo_id UUID, p_parcela NUMERIC, p_motivo TEXT, p_por UUID, p_por_nome TEXT
)
RETURNS public.pix_automatico_acordos
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_acordo public.pix_automatico_acordos;
BEGIN
  PERFORM set_config('app.pix_saldo_rpc', '1', true);
  UPDATE public.pix_automatico_acordos
     SET ajuste_valor    = p_parcela,
         ajuste_motivo   = p_motivo,
         ajuste_em       = clock_timestamp(),
         ajuste_por      = p_por,
         ajuste_por_nome = p_por_nome
   WHERE id = p_acordo_id
  RETURNING * INTO v_acordo;
  PERFORM set_config('app.pix_saldo_rpc', '', true);

  -- A prova: a correção está no NR. Se algum gatilho a desfez, nada fica pela metade.
  IF v_acordo.ajuste_valor IS DISTINCT FROM p_parcela THEN
    RAISE EXCEPTION
      'PIX_SALDO_NAO_GRAVOU: a correcao nao ficou gravada no NR %. Nada foi alterado.', v_acordo.nr_cliente
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN v_acordo;
END;
$function$;

-- A faixa do NR na fila: 1 = mês atual (Brasília), 2 = últimos 45 dias, 3 = mais antigo.
CREATE OR REPLACE FUNCTION public.fn_pix_saldo_faixa(p_criado_em TIMESTAMPTZ)
RETURNS INT
LANGUAGE sql STABLE
AS $function$
  SELECT CASE
    WHEN (p_criado_em AT TIME ZONE 'America/Sao_Paulo')
         >= date_trunc('month', NOW() AT TIME ZONE 'America/Sao_Paulo') THEN 1
    WHEN p_criado_em >= NOW() - INTERVAL '45 days' THEN 2
    ELSE 3
  END;
$function$;

REVOKE ALL ON FUNCTION public.fn_pix_saldo_faixa(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_pix_saldo_reservado(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_pix_saldo_ponteiro(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_pix_saldo_limpar_partes(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_pix_saldo_gravar_parte(UUID, NUMERIC, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;

-- ── 1 a 3. O saldo livre se distribui pelos NRs ────────────────────────────
-- Interna: sem checar permissão (quem chama já checou, ou é gatilho).
-- Devolve o NR da etiqueta (a primeira parte), ou NULL se nada está num NR.

CREATE OR REPLACE FUNCTION public.fn_pix_saldo_auto(p_empresa UUID, p_operador UUID)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_saldo   public.pix_automatico_saldos;
  v_acordo  public.pix_automatico_acordos;
  v_livre   NUMERIC(12,2);
  v_parcela NUMERIC(12,2);
  v_faixa   INT;
  v_por     TEXT;
BEGIN
  SELECT * INTO v_saldo
    FROM public.pix_automatico_saldos
   WHERE empresa_id = p_empresa AND operador_id = p_operador
     FOR UPDATE;
  IF v_saldo.id IS NULL THEN
    RETURN NULL;
  END IF;

  v_por   := COALESCE(v_saldo.criado_por_nome, 'Automático');
  v_livre := ROUND(v_saldo.valor - public.fn_pix_saldo_reservado(p_empresa, p_operador), 2);

  -- Nada livre, ou as partes passam do saldo (sinal trocado): não mexe.
  IF v_livre = 0 OR sign(v_livre) <> sign(v_saldo.valor) THEN
    RETURN public.fn_pix_saldo_ponteiro(p_empresa, p_operador);
  END IF;

  -- Mês atual primeiro; depois os últimos 45 dias; os mais antigos só se ainda sobrar.
  FOREACH v_faixa IN ARRAY ARRAY[1, 2, 3] LOOP
    EXIT WHEN v_livre = 0;

    IF v_livre > 0 THEN
      -- O que a empresa DEVE entra inteiro, num NR só: o mais antigo da faixa.
      SELECT a.* INTO v_acordo
        FROM public.pix_automatico_acordos a
       WHERE a.empresa_id = p_empresa AND a.operador_id = p_operador
         AND a.status = 'aprovado' AND NOT COALESCE(a.pago, FALSE) AND a.ajuste_valor IS NULL
         AND public.fn_pix_saldo_faixa(a.criado_em) = v_faixa
       ORDER BY a.criado_em, a.id
       LIMIT 1
         FOR UPDATE SKIP LOCKED;
      IF FOUND THEN
        PERFORM public.fn_pix_saldo_gravar_parte(v_acordo.id, v_livre, v_saldo.motivo, v_saldo.criado_por, v_por);
        PERFORM public.fn_pix_log(
          v_acordo.empresa_id, v_acordo.id, v_acordo.nr_cliente, 'saldo_aplicado',
          'Correcao de R$ ' || public.fn_pix_valor_br(v_livre)
            || ' entrou sozinha no NR ' || v_acordo.nr_cliente || ' (proximo pagamento de '
            || COALESCE(v_acordo.operador_nome, '—') || ')'
            || COALESCE(' — ' || v_saldo.motivo, ''),
          v_livre, v_acordo.operador_id, v_acordo.operador_nome,
          NULL, jsonb_build_object('ajuste_valor', v_livre, 'saldo', v_saldo.valor, 'automatico', true));
        v_livre := 0;
      END IF;
      CONTINUE;
    END IF;

    -- Desconto: um NR que cubra tudo; senão o de maior comissão, e repete.
    LOOP
      EXIT WHEN v_livre = 0;

      SELECT a.* INTO v_acordo
        FROM public.pix_automatico_acordos a
       WHERE a.empresa_id = p_empresa AND a.operador_id = p_operador
         AND a.status = 'aprovado' AND NOT COALESCE(a.pago, FALSE) AND a.ajuste_valor IS NULL
         AND public.fn_pix_saldo_faixa(a.criado_em) = v_faixa
         AND public.fn_pix_comissao_da_linha(a) >= -v_livre
       ORDER BY a.criado_em, a.id
       LIMIT 1
         FOR UPDATE SKIP LOCKED;

      IF NOT FOUND THEN
        SELECT a.* INTO v_acordo
          FROM public.pix_automatico_acordos a
         WHERE a.empresa_id = p_empresa AND a.operador_id = p_operador
           AND a.status = 'aprovado' AND NOT COALESCE(a.pago, FALSE) AND a.ajuste_valor IS NULL
           AND public.fn_pix_saldo_faixa(a.criado_em) = v_faixa
           AND public.fn_pix_comissao_da_linha(a) > 0
         ORDER BY public.fn_pix_comissao_da_linha(a) DESC, a.criado_em, a.id
         LIMIT 1
           FOR UPDATE SKIP LOCKED;
      END IF;
      EXIT WHEN NOT FOUND;   -- sem NR com comissão: o resto espera o próximo aprovado

      v_parcela := public.fn_pix_saldo_parcela(v_livre, public.fn_pix_comissao_da_linha(v_acordo));
      EXIT WHEN v_parcela = 0;

      PERFORM public.fn_pix_saldo_gravar_parte(v_acordo.id, v_parcela, v_saldo.motivo, v_saldo.criado_por, v_por);
      v_livre := ROUND(v_livre - v_parcela, 2);

      PERFORM public.fn_pix_log(
        v_acordo.empresa_id, v_acordo.id, v_acordo.nr_cliente, 'saldo_aplicado',
        'Correcao de R$ ' || public.fn_pix_valor_br(v_parcela)
          || ' entrou sozinha no NR ' || v_acordo.nr_cliente || ' (proximo pagamento de '
          || COALESCE(v_acordo.operador_nome, '—') || ')'
          || CASE WHEN v_parcela <> v_saldo.valor
                  THEN ' — parte de um saldo de R$ ' || public.fn_pix_valor_br(v_saldo.valor)
                    || CASE WHEN v_livre <> 0
                            THEN '; faltam R$ ' || public.fn_pix_valor_br(v_livre)
                            ELSE '' END
                  ELSE '' END
          || COALESCE(' — ' || v_saldo.motivo, ''),
        v_parcela, v_acordo.operador_id, v_acordo.operador_nome,
        NULL, jsonb_build_object('ajuste_valor', v_parcela, 'saldo', v_saldo.valor, 'automatico', true));
    END LOOP;
  END LOOP;

  RETURN public.fn_pix_saldo_ponteiro(p_empresa, p_operador);
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_pix_saldo_auto(UUID, UUID) FROM PUBLIC, anon, authenticated;

-- ── «Corrigir valor» na linha: põe neste NR a parte do que está livre ───────

CREATE OR REPLACE FUNCTION public.fn_pix_saldo_aplicar(p_acordo_id UUID)
RETURNS public.pix_automatico_acordos
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_acordo  public.pix_automatico_acordos;
  v_saldo   public.pix_automatico_saldos;
  v_autor   UUID := auth.uid();
  v_nome    TEXT;
  v_livre   NUMERIC(12,2);
  v_parcela NUMERIC(12,2);
BEGIN
  SELECT * INTO v_acordo FROM public.pix_automatico_acordos WHERE id = p_acordo_id FOR UPDATE;

  IF v_acordo.id IS NULL THEN
    RAISE EXCEPTION 'PIX_SALDO_ACORDO: registro nao encontrado — recarregue a lista.'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT public.fn_can_access_empresa(v_acordo.empresa_id) THEN
    RAISE EXCEPTION 'PIX_SALDO_EMPRESA: esta empresa nao e sua.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.fn_pix_pode_ajustar_saldo() THEN
    RAISE EXCEPTION 'PIX_SALDO_SEM_PERMISSAO: voce nao pode aplicar correcao de valor.'
      USING ERRCODE = '42501';
  END IF;
  IF v_acordo.status <> 'aprovado' THEN
    RAISE EXCEPTION
      'PIX_SALDO_SO_APROVADO: o NR % esta como "%" — a correcao so entra em acordo aprovado.',
      v_acordo.nr_cliente, v_acordo.status USING ERRCODE = 'check_violation';
  END IF;
  IF v_acordo.pago THEN
    RAISE EXCEPTION
      'PIX_SALDO_JA_PAGO: a comissao do NR % ja foi paga. Desfaca o pagamento antes de aplicar a correcao.',
      v_acordo.nr_cliente USING ERRCODE = 'check_violation';
  END IF;
  IF v_acordo.ajuste_valor IS NOT NULL THEN
    RAISE EXCEPTION
      'PIX_SALDO_JA_APLICADO: o NR % ja carrega uma correcao.', v_acordo.nr_cliente
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO v_saldo
    FROM public.pix_automatico_saldos
   WHERE empresa_id = v_acordo.empresa_id AND operador_id = v_acordo.operador_id
     FOR UPDATE;
  IF v_saldo.id IS NULL THEN
    RAISE EXCEPTION
      'PIX_SALDO_INEXISTENTE: nao ha saldo de divergencia para este operador.'
      USING ERRCODE = 'check_violation';
  END IF;

  v_livre := ROUND(v_saldo.valor - public.fn_pix_saldo_reservado(v_acordo.empresa_id, v_acordo.operador_id), 2);
  IF v_livre = 0 OR sign(v_livre) <> sign(v_saldo.valor) THEN
    RAISE EXCEPTION
      'PIX_SALDO_RESERVADO: este saldo ja esta todo distribuido nos NRs aguardando pagamento.'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Desconto em partes: este NR leva até a comissão dele.
  v_parcela := public.fn_pix_saldo_parcela(v_livre, public.fn_pix_comissao_da_linha(v_acordo));
  IF v_parcela = 0 THEN
    RAISE EXCEPTION
      'PIX_SALDO_SEM_COMISSAO: o NR % nao tem comissao para descontar.', v_acordo.nr_cliente
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT COALESCE(NULLIF(TRIM(p.nome), ''), 'Alguem') INTO v_nome
    FROM public.perfis p WHERE p.id = v_autor;

  v_acordo := public.fn_pix_saldo_gravar_parte(v_acordo.id, v_parcela, v_saldo.motivo, v_autor, v_nome);
  PERFORM public.fn_pix_saldo_ponteiro(v_acordo.empresa_id, v_acordo.operador_id);

  PERFORM public.fn_pix_log(
    v_acordo.empresa_id, v_acordo.id, v_acordo.nr_cliente, 'saldo_aplicado',
    'Aplicou correcao de R$ ' || public.fn_pix_valor_br(v_parcela)
      || ' no NR ' || v_acordo.nr_cliente
      || CASE WHEN v_parcela <> v_saldo.valor
              THEN ' (de um saldo de R$ ' || public.fn_pix_valor_br(v_saldo.valor) || ')'
              ELSE '' END
      || COALESCE(' — ' || v_saldo.motivo, ''),
    v_parcela, v_acordo.operador_id, v_acordo.operador_nome,
    NULL, jsonb_build_object('ajuste_valor', v_parcela, 'saldo', v_saldo.valor));

  RETURN v_acordo;
END;
$function$;

-- ── Retirar a parte de um NR: ela volta a ficar livre ───────────────────────
-- Não redistribui sozinho: quem retira quer escolher onde pôr («Corrigir valor»).

CREATE OR REPLACE FUNCTION public.fn_pix_saldo_retirar(p_acordo_id UUID)
RETURNS public.pix_automatico_acordos
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_acordo public.pix_automatico_acordos;
  v_valor  NUMERIC(12,2);
  v_soltos INT;
BEGIN
  SELECT * INTO v_acordo FROM public.pix_automatico_acordos WHERE id = p_acordo_id FOR UPDATE;

  IF v_acordo.id IS NULL THEN
    RAISE EXCEPTION 'PIX_SALDO_ACORDO: registro nao encontrado — recarregue a lista.'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT public.fn_can_access_empresa(v_acordo.empresa_id) THEN
    RAISE EXCEPTION 'PIX_SALDO_EMPRESA: esta empresa nao e sua.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.fn_pix_pode_ajustar_saldo() THEN
    RAISE EXCEPTION 'PIX_SALDO_SEM_PERMISSAO: voce nao pode retirar a correcao.'
      USING ERRCODE = '42501';
  END IF;

  IF v_acordo.ajuste_valor IS NULL THEN
    -- Etiqueta presa aqui sem correção no NR: acerta e pronto.
    UPDATE public.pix_automatico_saldos
       SET acordo_id = NULL, reservado_em = NULL, atualizado_em = NOW()
     WHERE acordo_id = p_acordo_id;
    GET DIAGNOSTICS v_soltos = ROW_COUNT;
    IF v_soltos = 0 THEN
      RAISE EXCEPTION 'PIX_SALDO_SEM_CORRECAO: este acordo nao carrega correcao.'
        USING ERRCODE = 'check_violation';
    END IF;
    PERFORM public.fn_pix_saldo_ponteiro(v_acordo.empresa_id, v_acordo.operador_id);
    RETURN v_acordo;
  END IF;

  IF v_acordo.pago THEN
    RAISE EXCEPTION
      'PIX_SALDO_JA_PAGO: a comissao do NR % ja foi paga. Desfaca o pagamento para reabrir a correcao.',
      v_acordo.nr_cliente USING ERRCODE = 'check_violation';
  END IF;

  v_valor := v_acordo.ajuste_valor;

  PERFORM set_config('app.pix_saldo_rpc', '1', true);
  UPDATE public.pix_automatico_acordos
     SET ajuste_valor = NULL, ajuste_motivo = NULL,
         ajuste_em = NULL, ajuste_por = NULL, ajuste_por_nome = NULL
   WHERE id = v_acordo.id
  RETURNING * INTO v_acordo;
  PERFORM set_config('app.pix_saldo_rpc', '', true);

  IF v_acordo.ajuste_valor IS NOT NULL THEN
    RAISE EXCEPTION
      'PIX_SALDO_NAO_GRAVOU: a correcao nao saiu do NR %. Nada foi alterado.', v_acordo.nr_cliente
      USING ERRCODE = 'check_violation';
  END IF;

  PERFORM public.fn_pix_saldo_ponteiro(v_acordo.empresa_id, v_acordo.operador_id);

  PERFORM public.fn_pix_log(
    v_acordo.empresa_id, v_acordo.id, v_acordo.nr_cliente, 'saldo_retirado',
    'Retirou a correcao de R$ ' || public.fn_pix_valor_br(v_valor)
      || ' do NR ' || v_acordo.nr_cliente || ' — essa parte do saldo voltou a ficar livre',
    v_valor, v_acordo.operador_id, v_acordo.operador_nome,
    jsonb_build_object('ajuste_valor', v_valor), NULL);

  RETURN v_acordo;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_pix_saldo_aplicar(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_pix_saldo_retirar(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_pix_saldo_aplicar(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_pix_saldo_retirar(UUID) TO authenticated;

-- ── Anotar: tira o saldo de TODOS os NRs, muda e distribui de novo ─────────

CREATE OR REPLACE FUNCTION public.fn_pix_saldo_definir(
  p_empresa_id  UUID,
  p_operador_id UUID,
  p_valor       NUMERIC,
  p_motivo      TEXT DEFAULT NULL,
  p_somar       BOOLEAN DEFAULT FALSE
)
RETURNS public.pix_automatico_saldos
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_atual   public.pix_automatico_saldos;
  v_antes   NUMERIC(12,2);
  v_novo    NUMERIC(12,2);
  v_nome    TEXT;
  v_setor   UUID;
  v_autor   UUID := auth.uid();
  v_autor_n TEXT;
  v_nrs     TEXT;
BEGIN
  IF NOT public.fn_can_access_empresa(p_empresa_id) THEN
    RAISE EXCEPTION 'PIX_SALDO_EMPRESA: esta empresa nao e sua.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.fn_pix_pode_ajustar_saldo() THEN
    RAISE EXCEPTION 'PIX_SALDO_SEM_PERMISSAO: voce nao pode anotar saldo de divergencia.'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.nome, p.setor_id INTO v_nome, v_setor
    FROM public.perfis p
   WHERE p.id = p_operador_id AND p.empresa_id = p_empresa_id;
  IF v_nome IS NULL THEN
    RAISE EXCEPTION 'PIX_SALDO_OPERADOR: operador nao encontrado nesta empresa.'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT COALESCE(NULLIF(TRIM(p.nome), ''), 'Alguem') INTO v_autor_n
    FROM public.perfis p WHERE p.id = v_autor;

  SELECT * INTO v_atual
    FROM public.pix_automatico_saldos
   WHERE empresa_id = p_empresa_id AND operador_id = p_operador_id
     FOR UPDATE;

  -- Já está em NRs esperando pagamento: a correção sai de todos (nenhum foi
  -- pago — pago quita a parte dele) e o saldo inteiro volta a ficar livre.
  IF v_atual.id IS NOT NULL THEN
    v_nrs := public.fn_pix_saldo_limpar_partes(p_empresa_id, p_operador_id);
    IF v_nrs IS NOT NULL THEN
      PERFORM public.fn_pix_log(
        p_empresa_id, NULL, v_nrs, 'saldo_retirado',
        'A correcao saiu dos NRs ' || v_nrs || ' para o saldo de ' || v_nome || ' ser alterado',
        v_atual.valor, p_operador_id, v_nome, NULL, NULL);
    END IF;
  END IF;

  v_antes := v_atual.valor;
  v_novo  := ROUND(
    CASE WHEN p_somar THEN COALESCE(v_antes, 0) + p_valor ELSE p_valor END, 2);

  IF v_novo = 0 THEN
    IF v_atual.id IS NOT NULL THEN
      DELETE FROM public.pix_automatico_saldos WHERE id = v_atual.id;
      PERFORM public.fn_pix_log(
        p_empresa_id, NULL, '—', 'saldo_removido',
        'Zerou o saldo de divergencia de ' || v_nome,
        v_antes, p_operador_id, v_nome,
        jsonb_build_object('valor', v_antes), NULL);
    END IF;
    RETURN NULL;
  END IF;

  IF v_atual.id IS NULL THEN
    INSERT INTO public.pix_automatico_saldos (
      empresa_id, operador_id, operador_nome, setor_id, valor, motivo,
      criado_por, criado_por_nome
    ) VALUES (
      p_empresa_id, p_operador_id, v_nome, v_setor, v_novo, NULLIF(TRIM(p_motivo), ''),
      v_autor, v_autor_n
    )
    RETURNING * INTO v_atual;
    PERFORM public.fn_pix_log(
      p_empresa_id, NULL, '—', 'saldo_anotado',
      'Anotou saldo de R$ ' || public.fn_pix_valor_br(v_novo) || ' para ' || v_nome
        || COALESCE(' — ' || NULLIF(TRIM(p_motivo), ''), ''),
      v_novo, p_operador_id, v_nome,
      NULL, jsonb_build_object('valor', v_novo, 'motivo', p_motivo));
  ELSE
    UPDATE public.pix_automatico_saldos
       SET valor         = v_novo,
           motivo        = COALESCE(NULLIF(TRIM(p_motivo), ''), motivo),
           operador_nome = v_nome,
           setor_id      = COALESCE(v_setor, setor_id),
           atualizado_em = NOW()
     WHERE id = v_atual.id
    RETURNING * INTO v_atual;
    PERFORM public.fn_pix_log(
      p_empresa_id, NULL, '—', 'saldo_alterado',
      'Alterou o saldo de ' || v_nome
        || ': R$ ' || public.fn_pix_valor_br(v_antes)
        || ' → R$ ' || public.fn_pix_valor_br(v_novo),
      v_novo, p_operador_id, v_nome,
      jsonb_build_object('valor', v_antes), jsonb_build_object('valor', v_novo));
  END IF;

  -- E se distribui sozinho pelos próximos pagamentos da pessoa.
  PERFORM public.fn_pix_saldo_auto(p_empresa_id, p_operador_id);
  SELECT * INTO v_atual FROM public.pix_automatico_saldos WHERE id = v_atual.id;
  RETURN v_atual;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_pix_saldo_definir(UUID, UUID, NUMERIC, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_pix_saldo_definir(UUID, UUID, NUMERIC, TEXT, BOOLEAN) TO authenticated;

-- ── 5. Pagar quita a parte do NR; desfazer devolve ─────────────────────────
-- Mesmo gatilho de 20261117140000 (AFTER UPDATE OF pago), função refeita.

CREATE OR REPLACE FUNCTION public.fn_pix_saldo_no_pagamento()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_saldo  public.pix_automatico_saldos;
  v_resto  NUMERIC(12,2);
  v_total  NUMERIC(12,2);
BEGIN
  IF NEW.ajuste_valor IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_saldo
    FROM public.pix_automatico_saldos
   WHERE empresa_id = NEW.empresa_id AND operador_id = NEW.operador_id
     FOR UPDATE;

  -- Pagou: a parte deste NR aconteceu.
  IF NEW.pago AND NOT COALESCE(OLD.pago, FALSE) THEN
    IF v_saldo.id IS NOT NULL THEN
      v_resto := ROUND(v_saldo.valor - NEW.ajuste_valor, 2);
      IF v_resto = 0 THEN
        DELETE FROM public.pix_automatico_saldos WHERE id = v_saldo.id;
      ELSE
        UPDATE public.pix_automatico_saldos
           SET valor = v_resto, atualizado_em = NOW()
         WHERE id = v_saldo.id;
      END IF;
    END IF;

    PERFORM public.fn_pix_log(
      NEW.empresa_id, NEW.id, NEW.nr_cliente, 'saldo_quitado',
      'Quitou R$ ' || public.fn_pix_valor_br(NEW.ajuste_valor)
        || ' do saldo no pagamento do NR ' || NEW.nr_cliente
        || CASE WHEN COALESCE(v_resto, 0) <> 0
                THEN ' — faltam R$ ' || public.fn_pix_valor_br(v_resto)
                ELSE '' END,
      NEW.ajuste_valor, NEW.operador_id, NEW.operador_nome,
      jsonb_build_object('ajuste_valor', NEW.ajuste_valor), jsonb_build_object('resto', v_resto));

    -- Só a etiqueta sai deste NR. NÃO redistribui aqui: o lote marca vários
    -- NRs como pagos num UPDATE só, e cada linha já vê as outras pagas — o
    -- resto (que já está nos outros NRs do lote) iria parar num NR de fora.
    -- O que estava sem NR continua esperando o próximo aprovado.
    IF COALESCE(v_resto, 0) <> 0 THEN
      PERFORM public.fn_pix_saldo_ponteiro(NEW.empresa_id, NEW.operador_id);
    END IF;

  -- Desfez o pagamento: a parte deste NR volta para o saldo, e fica nele.
  ELSIF NOT NEW.pago AND COALESCE(OLD.pago, FALSE) THEN
    IF v_saldo.id IS NULL THEN
      INSERT INTO public.pix_automatico_saldos (
        empresa_id, operador_id, operador_nome, setor_id, valor, motivo,
        acordo_id, reservado_em, criado_por, criado_por_nome
      ) VALUES (
        NEW.empresa_id, NEW.operador_id, NEW.operador_nome, NEW.setor_id,
        NEW.ajuste_valor, NEW.ajuste_motivo, NEW.id, NOW(),
        NEW.ajuste_por, NEW.ajuste_por_nome
      );
    ELSE
      v_total := ROUND(v_saldo.valor + NEW.ajuste_valor, 2);
      IF v_total = 0 THEN
        DELETE FROM public.pix_automatico_saldos WHERE id = v_saldo.id;
      ELSE
        UPDATE public.pix_automatico_saldos
           SET valor = v_total, atualizado_em = NOW()
         WHERE id = v_saldo.id;
        PERFORM public.fn_pix_saldo_ponteiro(NEW.empresa_id, NEW.operador_id);
      END IF;
    END IF;

    PERFORM public.fn_pix_log(
      NEW.empresa_id, NEW.id, NEW.nr_cliente, 'saldo_devolvido',
      'Desfez o pagamento do NR ' || NEW.nr_cliente
        || ' — a correcao de R$ ' || public.fn_pix_valor_br(NEW.ajuste_valor)
        || ' voltou a ficar pendente',
      NEW.ajuste_valor, NEW.operador_id, NEW.operador_nome,
      NULL, jsonb_build_object('ajuste_valor', NEW.ajuste_valor));
  END IF;

  RETURN NEW;
END;
$function$;

-- O NR com correção que sai de «aprovado» larga a parte dele (BEFORE). O
-- gatilho AFTER `trg_pix_saldo_procura_nr` (20261117140000) chama
-- `fn_pix_saldo_auto`, que põe essa parte em outro NR e acerta a etiqueta.
CREATE OR REPLACE FUNCTION public.fn_pix_saldo_sai_do_aprovado()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.status = 'aprovado' AND NEW.status IS DISTINCT FROM 'aprovado'
     AND NEW.ajuste_valor IS NOT NULL AND NOT COALESCE(NEW.pago, FALSE) THEN
    UPDATE public.pix_automatico_saldos
       SET acordo_id = NULL, reservado_em = NULL, atualizado_em = NOW()
     WHERE acordo_id = NEW.id;
    PERFORM public.fn_pix_log(
      NEW.empresa_id, NEW.id, NEW.nr_cliente, 'saldo_retirado',
      'O NR ' || NEW.nr_cliente || ' saiu de aprovado: a correcao de R$ '
        || public.fn_pix_valor_br(NEW.ajuste_valor) || ' voltou para o saldo',
      NEW.ajuste_valor, NEW.operador_id, NEW.operador_nome, NULL, NULL);
    NEW.ajuste_valor := NULL; NEW.ajuste_motivo := NULL; NEW.ajuste_em := NULL;
    NEW.ajuste_por := NULL; NEW.ajuste_por_nome := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_pix_saldo_sai_do_aprovado() FROM PUBLIC, anon, authenticated;

-- ── 6. Os saldos em aberto: tira dos NRs não pagos e distribui de novo ─────

DO $agora$
DECLARE
  r     RECORD;
  v_nrs TEXT;
  n     INT := 0;
BEGIN
  FOR r IN
    SELECT empresa_id, operador_id, operador_nome, valor
      FROM public.pix_automatico_saldos
     ORDER BY operador_nome
  LOOP
    v_nrs := public.fn_pix_saldo_limpar_partes(r.empresa_id, r.operador_id);
    IF v_nrs IS NOT NULL THEN
      PERFORM public.fn_pix_log(
        r.empresa_id, NULL, v_nrs, 'saldo_retirado',
        'Redistribuicao 09/12: a correcao saiu dos NRs ' || v_nrs || ' de '
          || COALESCE(r.operador_nome, '—') || ' para entrar pela regra nova',
        r.valor, r.operador_id, r.operador_nome, NULL, NULL);
    END IF;
    PERFORM public.fn_pix_saldo_auto(r.empresa_id, r.operador_id);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'Saldos redistribuidos: %', n;
END
$agora$;

COMMIT;
