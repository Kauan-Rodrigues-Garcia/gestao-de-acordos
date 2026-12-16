-- ============================================================================
-- 20261216140000_votacao_destaques_gerente_administra.sql
--
-- Destaques do Ano: o GERENTE do setor administra a votação (16/12/2026,
-- pedido do Cleber para a gerente do Play 5).
--
-- Até aqui só a diretoria e o super_admin acompanhavam, encerravam, decidiam
-- e liberavam. Agora, na votação de tipo 'destaques', o gerente (cargo
-- `gerencia`, ativo) de um setor da votação — pelo cadastro ou por equipe,
-- `fn_setores_do_operador` — pode também:
--
--   * listar a votação (`fn_votacao_lideranca_listar` devolve só as dele);
--   * acompanhar (`fn_votacao_lideranca_apuracao`): aberta, só quem votou e
--     quando — a contagem só sai depois de encerrada, como já era;
--   * encerrar e reabrir (`fn_votacao_lideranca_mudar`);
--   * decidir quem leva cada categoria (`fn_votacao_lideranca_desempatar`):
--     os empates e repetidos, como a diretoria, e — só nos destaques —
--     TROCAR o vencedor de qualquer categoria, mesmo sem empate;
--   * liberar o resultado (`fn_votacao_lideranca_liberar`).
--
-- Em quem cada um votou continua só com o super_admin
-- (`fn_votacao_lideranca_registro` não muda). Montar, abrir, guardar e
-- cancelar continuam do super_admin. Na liderança e na dos gerentes nada muda.
--
-- O corpo das funções é o de 20261104230000 (apuracao) e 20261112160000 (as
-- outras), com a trava nova. Nenhum voto muda. Reaplicável.
-- Reverter: reaplicar as cinco de 20261104230000/20261112160000; DROP de
-- fn_vl_administra.
-- Depende da 20261215160000.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '60s';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'vl_tipo' AND conrelid = 'public.votacao_lideranca'::regclass
                    AND pg_get_constraintdef(oid) LIKE '%destaques%') THEN
    RAISE EXCEPTION 'Aplique antes a 20261215160000_votacao_destaques.sql.';
  END IF;
  IF to_regprocedure('public.fn_setores_do_operador(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Falta public.fn_setores_do_operador(uuid).';
  END IF;
END $$;

-- ── 1. Quem administra esta votação ─────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.fn_vl_administra(p_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT (SELECT public.fn_vl_eh_diretoria())
      OR EXISTS (
           SELECT 1
             FROM public.votacao_lideranca v
             JOIN public.perfis p ON p.id = (SELECT auth.uid())
            WHERE v.id = p_id
              AND v.tipo = 'destaques'
              AND p.ativo
              AND p.perfil::text = 'gerencia'
              AND EXISTS (SELECT 1 FROM public.fn_setores_do_operador(p.id) s(setor_id)
                           WHERE s.setor_id = ANY (v.setor_ids)));
$$;

REVOKE ALL ON FUNCTION public.fn_vl_administra(UUID) FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.fn_vl_administra(UUID) IS
  'Diretoria/super_admin, ou (só nos destaques) o gerente ativo de um setor da votacao. Interna. 20261216140000.';

-- ── 2. Listar: a diretoria vê todas; o gerente, as que administra ───────────

CREATE OR REPLACE FUNCTION public.fn_votacao_lideranca_listar()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_diretoria BOOLEAN := (SELECT public.fn_vl_eh_diretoria());
BEGIN
  IF NOT v_diretoria AND NOT EXISTS (
    SELECT 1 FROM public.perfis p WHERE p.id = (SELECT auth.uid()) AND p.ativo AND p.perfil::text = 'gerencia'
  ) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só a diretoria ou o super_admin' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'id', v.id, 'titulo', v.titulo, 'produto', v.produto, 'estado', v.estado, 'tipo', v.tipo,
             'copiada_de', v.copiada_de,
             'perguntas', jsonb_array_length(v.perguntas), 'participantes', cardinality(v.participantes),
             'eleitores', cardinality(COALESCE(v.eleitores, v.participantes)),
             'um_por_candidato', v.um_por_candidato, 'um_titulo', v.um_titulo,
             'votaram', (SELECT count(*) FROM public.votacao_lideranca_envios e WHERE e.votacao_id = v.id),
             'criada_em', v.criada_em, 'aberta_em', v.aberta_em, 'encerrada_em', v.encerrada_em,
             'liberada_em', v.liberada_em, 'cancelada_em', v.cancelada_em, 'guardada_em', v.guardada_em)
           ORDER BY v.criada_em DESC)
    FROM public.votacao_lideranca v
    -- 20261216140000: o gerente só vê os destaques do setor dele.
    WHERE v_diretoria OR public.fn_vl_administra(v.id)), '[]'::jsonb);
END;
$$;

-- ── 3. Acompanhar / apurar ──────────────────────────────────────────────────
-- Aberta: só quem votou e quando. Encerrada ou liberada: a contagem também.

CREATE OR REPLACE FUNCTION public.fn_votacao_lideranca_apuracao(p_id UUID)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_estado TEXT;
BEGIN
  IF NOT (SELECT public.fn_vl_administra(p_id)) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só a diretoria ou o super_admin' USING ERRCODE = '42501';
  END IF;
  SELECT estado INTO v_estado FROM public.votacao_lideranca WHERE id = p_id;
  IF v_estado IS NULL THEN
    RAISE EXCEPTION 'Votação não encontrada.' USING ERRCODE = '22023';
  END IF;
  RETURN public.fn_vl_montar(p_id, v_estado IN ('encerrada', 'liberada'), TRUE);
END;
$$;

-- ── 4. Mudar o estado: o gerente encerra e reabre os destaques dele ─────────
--
--   abrir       rascunho → aberta                         super_admin
--   encerrar    aberta → encerrada                        quem administra
--   cancelar    rascunho/aberta/encerrada → cancelada     super_admin
--   reabrir     encerrada (fora da gaveta) → aberta       super_admin; gerente nos destaques
--   guardar     encerrada → encerrada guardada            super_admin
--   desguardar  guardada → encerrada                      super_admin

CREATE OR REPLACE FUNCTION public.fn_votacao_lideranca_mudar(p_id UUID, p_acao TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_ok BOOLEAN;
BEGIN
  IF p_acao IS NULL OR p_acao NOT IN ('abrir', 'encerrar', 'cancelar', 'reabrir', 'guardar', 'desguardar') THEN
    RAISE EXCEPTION 'Ação desconhecida: %', p_acao USING ERRCODE = '22023';
  END IF;
  IF p_acao = 'encerrar' THEN
    IF NOT (SELECT public.fn_vl_administra(p_id)) THEN
      RAISE EXCEPTION 'NAO_AUTORIZADO: só a diretoria ou o super_admin encerram' USING ERRCODE = '42501';
    END IF;
  ELSIF p_acao = 'reabrir' THEN
    -- 20261216140000: o gerente reabre os destaques do setor (a diretoria, não).
    IF NOT ((SELECT public.fn_user_is_super_admin())
            OR (NOT (SELECT public.fn_vl_eh_diretoria()) AND (SELECT public.fn_vl_administra(p_id)))) THEN
      RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin organiza a votação' USING ERRCODE = '42501';
    END IF;
  ELSIF NOT (SELECT public.fn_user_is_super_admin()) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin organiza a votação' USING ERRCODE = '42501';
  END IF;

  BEGIN
    IF p_acao = 'abrir' THEN
      UPDATE public.votacao_lideranca v
         SET estado = 'aberta', aberta_por = auth.uid(), aberta_em = NOW(), atualizada_em = NOW()
       WHERE v.id = p_id AND v.estado = 'rascunho'
      RETURNING TRUE INTO v_ok;
    ELSIF p_acao = 'encerrar' THEN
      UPDATE public.votacao_lideranca v
         SET estado = 'encerrada', encerrada_por = auth.uid(), encerrada_em = NOW(), atualizada_em = NOW()
       WHERE v.id = p_id AND v.estado = 'aberta'
      RETURNING TRUE INTO v_ok;
    ELSIF p_acao = 'cancelar' THEN
      UPDATE public.votacao_lideranca v
         SET estado = 'cancelada', cancelada_por = auth.uid(), cancelada_em = NOW(),
             guardada_em = NULL, guardada_por = NULL, atualizada_em = NOW()
       WHERE v.id = p_id AND v.estado IN ('rascunho', 'aberta', 'encerrada')
      RETURNING TRUE INTO v_ok;
    ELSIF p_acao = 'reabrir' THEN
      UPDATE public.votacao_lideranca v
         SET estado = 'aberta', encerrada_por = NULL, encerrada_em = NULL, atualizada_em = NOW()
       WHERE v.id = p_id AND v.estado = 'encerrada' AND v.guardada_em IS NULL
      RETURNING TRUE INTO v_ok;
    ELSIF p_acao = 'guardar' THEN
      UPDATE public.votacao_lideranca v
         SET guardada_em = NOW(), guardada_por = auth.uid(), atualizada_em = NOW()
       WHERE v.id = p_id AND v.estado = 'encerrada' AND v.guardada_em IS NULL
      RETURNING TRUE INTO v_ok;
    ELSE -- desguardar
      UPDATE public.votacao_lideranca v
         SET guardada_em = NULL, guardada_por = NULL, atualizada_em = NOW()
       WHERE v.id = p_id AND v.estado = 'encerrada' AND v.guardada_em IS NOT NULL
      RETURNING TRUE INTO v_ok;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Já existe uma votação deste tipo aberta nesta operação. Encerre a outra antes.' USING ERRCODE = '22023';
  END;

  IF v_ok IS NULL THEN
    RAISE EXCEPTION 'Não dá para % esta votação no estado atual.', p_acao USING ERRCODE = '22023';
  END IF;
  PERFORM public.fn_vl_registrar(p_id, CASE p_acao
    WHEN 'abrir' THEN 'aberta' WHEN 'encerrar' THEN 'encerrada' WHEN 'cancelar' THEN 'cancelada'
    WHEN 'reabrir' THEN 'reaberta' WHEN 'guardar' THEN 'guardada' ELSE 'tirada_da_gaveta' END);
END;
$$;

-- ── 5. Decidir: nos destaques dá para trocar qualquer categoria ─────────────

CREATE OR REPLACE FUNCTION public.fn_votacao_lideranca_desempatar(p_id UUID, p_pergunta TEXT, p_escolhido UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_pend    RECORD;
  v_ja      BOOLEAN;
  v_topo    UUID[];
  v_motivo  TEXT;
  v_tipo    TEXT;
BEGIN
  IF NOT (SELECT public.fn_vl_administra(p_id)) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só a diretoria decide as categorias' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.votacao_lideranca v WHERE v.id = p_id AND v.estado = 'encerrada') THEN
    RAISE EXCEPTION 'Só dá para decidir com a votação encerrada e antes de liberar.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.votacao_lideranca v WHERE v.id = p_id AND v.guardada_em IS NOT NULL) THEN
    RAISE EXCEPTION 'A votação está guardada: tire da gaveta antes de decidir.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.votacao_lideranca v, jsonb_array_elements(v.perguntas) q
                  WHERE v.id = p_id AND q->>'id' = p_pergunta) THEN
    RAISE EXCEPTION 'Esta categoria não está na votação.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.votacao_lideranca v WHERE v.id = p_id AND p_escolhido = ANY (v.participantes)) THEN
    RAISE EXCEPTION 'Esta pessoa não participa da votação.' USING ERRCODE = '22023';
  END IF;

  SELECT v.tipo INTO v_tipo FROM public.votacao_lideranca v WHERE v.id = p_id;
  SELECT * INTO v_pend FROM public.fn_vl_pendentes(p_id) p WHERE p.pergunta_id = p_pergunta;
  v_ja := EXISTS (SELECT 1 FROM public.votacao_lideranca_desempates d WHERE d.votacao_id = p_id AND d.pergunta_id = p_pergunta);
  -- 20261216140000: nos destaques, quem administra troca qualquer categoria.
  IF v_pend.pergunta_id IS NULL AND NOT v_ja AND v_tipo <> 'destaques' THEN
    RAISE EXCEPTION 'Esta categoria já tem vencedor: não precisa de decisão.' USING ERRCODE = '22023';
  END IF;

  SELECT array_agg(c.candidato_id ORDER BY c.candidato_id) INTO v_topo
    FROM (
      SELECT x.candidato_id, count(*) AS n, max(count(*)) OVER () AS m
        FROM public.votacao_lideranca_votos x
       WHERE x.votacao_id = p_id AND x.pergunta_id = p_pergunta
       GROUP BY x.candidato_id
    ) c
   WHERE c.n = c.m;

  v_motivo := CASE
    WHEN v_pend.pergunta_id IS NULL AND v_ja THEN (SELECT d.motivo FROM public.votacao_lideranca_desempates d
                                                    WHERE d.votacao_id = p_id AND d.pergunta_id = p_pergunta)
    WHEN v_pend.pergunta_id IS NULL THEN 'troca'
    ELSE concat_ws(',', CASE WHEN v_pend.empate THEN 'empate' END, CASE WHEN v_pend.repetido THEN 'repetido' END)
  END;

  INSERT INTO public.votacao_lideranca_desempates (votacao_id, pergunta_id, empatados, escolhido_id, decidido_por, motivo)
  VALUES (p_id, p_pergunta, COALESCE(v_topo, '{}'), p_escolhido, auth.uid(), v_motivo)
  ON CONFLICT (votacao_id, pergunta_id) DO UPDATE
    SET empatados = EXCLUDED.empatados, escolhido_id = EXCLUDED.escolhido_id,
        decidido_por = EXCLUDED.decidido_por, decidido_em = NOW(),
        motivo = COALESCE(EXCLUDED.motivo, public.votacao_lideranca_desempates.motivo);
  PERFORM public.fn_vl_registrar(p_id, 'desempate',
    jsonb_build_object('pergunta_id', p_pergunta, 'primeiros', to_jsonb(COALESCE(v_topo, '{}')),
                       'escolhido_id', p_escolhido, 'motivo', v_motivo));
END;
$$;

-- ── 6. Liberar ──────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.fn_votacao_lideranca_liberar(p_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_pendentes INTEGER;
BEGIN
  IF NOT (SELECT public.fn_vl_administra(p_id)) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só a diretoria libera o resultado' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.votacao_lideranca v WHERE v.id = p_id AND v.estado = 'encerrada') THEN
    RAISE EXCEPTION 'Só dá para liberar uma votação encerrada.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.votacao_lideranca v WHERE v.id = p_id AND v.guardada_em IS NOT NULL) THEN
    RAISE EXCEPTION 'A votação está guardada: tire da gaveta antes de liberar.' USING ERRCODE = '22023';
  END IF;
  SELECT count(*) INTO v_pendentes FROM public.fn_vl_pendentes(p_id);
  IF v_pendentes > 0 THEN
    RAISE EXCEPTION 'Falta decidir % categoria(s) antes de liberar.', v_pendentes USING ERRCODE = '22023';
  END IF;

  UPDATE public.votacao_lideranca
     SET estado = 'liberada', liberada_por = auth.uid(), liberada_em = NOW(), atualizada_em = NOW()
   WHERE id = p_id;
  PERFORM public.fn_vl_registrar(p_id, 'liberada');
END;
$$;

-- ── 7. Quem chama o quê (não muda) ──────────────────────────────────────────

REVOKE ALL ON FUNCTION public.fn_votacao_lideranca_listar()                 FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_votacao_lideranca_apuracao(UUID)           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_votacao_lideranca_mudar(UUID, TEXT)        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_votacao_lideranca_desempatar(UUID, TEXT, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_votacao_lideranca_liberar(UUID)            FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_votacao_lideranca_listar()                 TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_votacao_lideranca_apuracao(UUID)           TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_votacao_lideranca_mudar(UUID, TEXT)        TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_votacao_lideranca_desempatar(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_votacao_lideranca_liberar(UUID)            TO authenticated;

-- ── 8. Prova ────────────────────────────────────────────────────────────────

DO $prova$
BEGIN
  IF has_function_privilege('authenticated', 'public.fn_vl_administra(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PROVA: fn_vl_administra ficou aberta para o app.';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.fn_votacao_lideranca_listar()', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.fn_votacao_lideranca_apuracao(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.fn_votacao_lideranca_mudar(uuid,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.fn_votacao_lideranca_desempatar(uuid,text,uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.fn_votacao_lideranca_liberar(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PROVA: o app perdeu o acesso à votação.';
  END IF;
  IF has_function_privilege('anon', 'public.fn_votacao_lideranca_apuracao(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PROVA: anon chama a apuração.';
  END IF;
  IF position('fn_vl_administra' in pg_get_functiondef('public.fn_votacao_lideranca_liberar(uuid)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'PROVA: fn_votacao_lideranca_liberar não usa fn_vl_administra.';
  END IF;
END
$prova$;

INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES ('20261216140000', 'votacao_destaques_gerente_administra', ARRAY[]::TEXT[])
ON CONFLICT (version) DO NOTHING;

COMMIT;
