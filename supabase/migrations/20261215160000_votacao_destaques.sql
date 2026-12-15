-- ============================================================================
-- 20261215160000_votacao_destaques.sql
--
-- Votação «Destaques do Ano» (15/12/2026, pedido da gerência do Play 5).
--
-- Um SETOR vota entre si — operadores e liderança juntos — em categorias
-- positivas («Quem mais veste a camisa?», «Voz de ouro»…). A mecânica é a da
-- Votação da Liderança: quem concorre é quem vota (eleitores nulo), não se
-- vota em si mesmo, a diretoria apura, decide empates e libera. Muda só:
--
--   - o tipo `destaques`, para a tela falar «colega» e não «líder», e para
--     não travar com uma votação da liderança aberta na mesma operação
--     (o índice único é por produto E tipo);
--   - o mínimo de perguntas: 5 (a da liderança continua 15).
--
-- As regras vêm de quem organiza, como na liderança: o Play 5 vota com
-- um_por_candidato = false (a mesma pessoa em várias categorias) e
-- um_titulo = true (cada pessoa leva um título só: 15 categorias, 15
-- ganhadores; empate e repetido a diretoria decide).
--
-- As outras funções já tratam todo tipo que não é 'gerentes' como a liderança
-- (minha, votar, pendentes, resultado, meus_resultados): não mudam.
--
-- Nenhuma votação existente muda. Reaplicável.
-- Depende da 20261112160000 e da 20261112235500.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '60s';

DO $$
BEGIN
  IF to_regprocedure('public.fn_vl_eh_gerente(uuid[])') IS NULL THEN
    RAISE EXCEPTION 'Aplique antes a 20261112160000 e a 20261112235500.';
  END IF;
END $$;

-- ── 1. O tipo novo ──────────────────────────────────────────────────────────

ALTER TABLE public.votacao_lideranca DROP CONSTRAINT IF EXISTS vl_tipo;
ALTER TABLE public.votacao_lideranca ADD CONSTRAINT vl_tipo CHECK (tipo IN ('lideranca', 'gerentes', 'destaques'));

-- ── 2. Gravar: aceita «destaques», com a regra de quem vota da liderança ───
--
-- Cópia da 20261112160000 com três mudanças: o tipo aceito, os eleitores nulos
-- também para «destaques», e o mínimo de perguntas (5).

CREATE OR REPLACE FUNCTION public.fn_votacao_lideranca_gravar(p_id UUID, p_dados JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_tipo          TEXT := COALESCE(NULLIF(btrim(p_dados->>'tipo'), ''), 'lideranca');
  v_perguntas     JSONB;
  v_participantes UUID[];
  v_eleitores     UUID[];
  v_min_perg      INTEGER;
  v_um_cand       BOOLEAN := COALESCE((p_dados->>'um_por_candidato')::boolean, TRUE);
  v_um_tit        BOOLEAN := COALESCE((p_dados->>'um_titulo')::boolean, TRUE);
  v_textos        TEXT[];
  v_cedulas       JSONB;
  v_sem_cedula    INTEGER;
  v_id            UUID;
BEGIN
  IF NOT (SELECT public.fn_user_is_super_admin()) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin organiza a votação' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'A votação veio num formato errado.' USING ERRCODE = '22023';
  END IF;
  IF v_tipo NOT IN ('lideranca', 'gerentes', 'destaques') THEN
    RAISE EXCEPTION 'Tipo de votação desconhecido: %', v_tipo USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_dados->'perguntas') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'As perguntas vieram num formato errado.' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', btrim(q->>'id'), 'emoji', COALESCE(q->>'emoji', ''), 'texto', btrim(q->>'texto'))
         ORDER BY n), '[]'::jsonb)
    INTO v_perguntas
  FROM jsonb_array_elements(p_dados->'perguntas') WITH ORDINALITY AS t(q, n)
  WHERE btrim(COALESCE(q->>'id', '')) <> '' AND btrim(COALESCE(q->>'texto', '')) <> '';

  v_min_perg := CASE v_tipo WHEN 'lideranca' THEN 15 WHEN 'destaques' THEN 5 ELSE 3 END;
  IF jsonb_array_length(v_perguntas) < v_min_perg THEN
    RAISE EXCEPTION 'São % perguntas; o mínimo é %.', jsonb_array_length(v_perguntas), v_min_perg USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(DISTINCT q->>'id') FROM jsonb_array_elements(v_perguntas) q) <> jsonb_array_length(v_perguntas) THEN
    RAISE EXCEPTION 'Há perguntas repetidas.' USING ERRCODE = '22023';
  END IF;

  -- Quem concorre e quem vota: só quem existe e está ativo, sem repetir.
  SELECT COALESCE(array_agg(p.id ORDER BY p.id), ARRAY[]::UUID[]) INTO v_participantes
    FROM public.perfis p WHERE p.id = ANY (public.fn_vl_uuids(p_dados->'participantes')) AND p.ativo;

  IF v_tipo IN ('lideranca', 'destaques') THEN
    -- Quem concorre é quem vota.
    v_eleitores := NULL;
    v_cedulas := NULL;
    IF cardinality(v_participantes) < 3 THEN
      RAISE EXCEPTION 'Precisa de pelo menos 3 participantes ativos.' USING ERRCODE = '22023';
    END IF;
  ELSE
    SELECT COALESCE(array_agg(p.id ORDER BY p.id), ARRAY[]::UUID[]) INTO v_eleitores
      FROM public.perfis p WHERE p.id = ANY (public.fn_vl_uuids(p_dados->'eleitores')) AND p.ativo;
    IF cardinality(v_participantes) < 2 THEN
      RAISE EXCEPTION 'Precisa de pelo menos 2 gerentes concorrendo.' USING ERRCODE = '22023';
    END IF;
    IF cardinality(v_eleitores) < 1 THEN
      RAISE EXCEPTION 'Escolha quem vota (setores, equipes ou pessoas).' USING ERRCODE = '22023';
    END IF;
    -- Cada setor vota no seu gerente: só eleitores da votação, só candidatos dela.
    IF jsonb_typeof(p_dados->'cedula_por_eleitor') = 'object' THEN
      SELECT COALESCE(jsonb_object_agg(e::text, c), '{}'::jsonb) INTO v_cedulas
        FROM unnest(v_eleitores) e,
             LATERAL (SELECT COALESCE(jsonb_agg(DISTINCT x), '[]'::jsonb) AS c
                        FROM unnest(public.fn_vl_uuids(p_dados->'cedula_por_eleitor'->(e::text))) x
                       WHERE x = ANY (v_participantes)) l;
      SELECT count(*) INTO v_sem_cedula FROM jsonb_each(v_cedulas) WHERE jsonb_array_length(value) = 0;
      IF v_sem_cedula > 0 THEN
        RAISE EXCEPTION '% pessoa(s) votariam sem nenhum gerente na cédula: ligue um gerente ao setor delas ou tire-as.', v_sem_cedula
          USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::TEXT[]) INTO v_textos
    FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_dados->'cargos_eleitores') = 'array'
                                        THEN p_dados->'cargos_eleitores' ELSE '[]'::jsonb END) x;

  IF p_id IS NULL THEN
    INSERT INTO public.votacao_lideranca (
      titulo, produto, tipo, setor_ids, equipe_ids, cargos, cargos_eleitores, perguntas,
      participantes, eleitores, um_por_candidato, um_titulo, cedula_por_eleitor, criada_por)
    VALUES (
      btrim(COALESCE(p_dados->>'titulo', '')), p_dados->>'produto', v_tipo,
      public.fn_vl_uuids(p_dados->'setor_ids'), public.fn_vl_uuids(p_dados->'equipe_ids'),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_dados->'cargos') = 'array'
                                                           THEN p_dados->'cargos' ELSE '[]'::jsonb END)), ARRAY[]::TEXT[]),
      v_textos, v_perguntas, v_participantes, v_eleitores, v_um_cand, v_um_tit, v_cedulas, auth.uid())
    RETURNING id INTO v_id;
    PERFORM public.fn_vl_registrar(v_id, 'criada', jsonb_build_object(
      'tipo', v_tipo, 'perguntas', jsonb_array_length(v_perguntas), 'participantes', cardinality(v_participantes),
      'eleitores', cardinality(COALESCE(v_eleitores, v_participantes))));
  ELSE
    UPDATE public.votacao_lideranca
       SET titulo = btrim(COALESCE(p_dados->>'titulo', '')), produto = p_dados->>'produto', tipo = v_tipo,
           setor_ids = public.fn_vl_uuids(p_dados->'setor_ids'), equipe_ids = public.fn_vl_uuids(p_dados->'equipe_ids'),
           cargos = COALESCE(ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_dados->'cargos') = 'array'
                                                                         THEN p_dados->'cargos' ELSE '[]'::jsonb END)), ARRAY[]::TEXT[]),
           cargos_eleitores = v_textos, perguntas = v_perguntas, participantes = v_participantes,
           eleitores = v_eleitores, um_por_candidato = v_um_cand, um_titulo = v_um_tit,
           cedula_por_eleitor = v_cedulas, atualizada_em = NOW()
     WHERE id = p_id AND estado = 'rascunho'
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Só dá para editar a votação enquanto ela é rascunho.' USING ERRCODE = '22023';
    END IF;
    PERFORM public.fn_vl_registrar(v_id, 'editada', jsonb_build_object(
      'tipo', v_tipo, 'perguntas', jsonb_array_length(v_perguntas), 'participantes', cardinality(v_participantes),
      'eleitores', cardinality(COALESCE(v_eleitores, v_participantes))));
  END IF;
  RETURN v_id;
END;
$$;

COMMENT ON FUNCTION public.fn_votacao_lideranca_gravar(UUID, JSONB) IS
  'Cria ou edita (rascunho) uma votação de liderança, de gerentes ou de destaques (um setor vota entre si). 20261215160000.';

REVOKE ALL ON FUNCTION public.fn_votacao_lideranca_gravar(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_votacao_lideranca_gravar(UUID, JSONB) TO authenticated;

-- ── 3. Prova ────────────────────────────────────────────────────────────────

DO $prova$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'vl_tipo' AND conrelid = 'public.votacao_lideranca'::regclass
                    AND pg_get_constraintdef(oid) LIKE '%destaques%') THEN
    RAISE EXCEPTION 'PROVA: a trava do tipo não aceita «destaques».';
  END IF;
  IF position('''destaques''' in pg_get_functiondef('public.fn_votacao_lideranca_gravar(uuid,jsonb)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'PROVA: fn_votacao_lideranca_gravar não conhece «destaques».';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.fn_votacao_lideranca_gravar(uuid,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.fn_votacao_lideranca_gravar(uuid,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PROVA: permissão de fn_votacao_lideranca_gravar errada.';
  END IF;
END
$prova$;

INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES ('20261215160000', 'votacao_destaques', ARRAY[]::TEXT[])
ON CONFLICT (version) DO NOTHING;

COMMIT;
