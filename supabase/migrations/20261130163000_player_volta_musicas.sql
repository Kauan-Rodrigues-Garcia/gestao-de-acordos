-- ============================================================================
-- «O player vai voltar» — as músicas da liderança e da gerência
-- 30/11/2026 · pedido do Kauan
-- ============================================================================
--
-- Um card que abre para LÍDER e GERÊNCIA avisando que o player vai voltar e
-- pedindo as músicas que vão servir de base: de 3 a 5. Que pelo menos
-- 1 precisa ser animada é só texto no card (ninguém marca qual é).
-- Cada música vem da busca do player (YouTube) ou de um link do YouTube/Spotify.
-- Resposta que não vale é DEVOLVIDA pelo super_admin com o motivo, e o card
-- volta a abrir para a pessoa.
--
--   player_musicas_config     uma linha só: liberado ou não, quando e por quem.
--   player_musicas_respostas  uma resposta por pessoa.
--
-- Nasce RECOLHIDO: ninguém vê nada até o super_admin liberar em
-- Configurações › Eventos e gincanas.
--
-- TESTE (01/12/2026): o super_admin responde o card de verdade pelo botão «Testar
-- em mim», mesmo recolhido. A resposta dele vem à parte no painel (`teste`), não
-- conta entre as da liderança, pode ser refeita e apagada.
--
-- As tabelas não têm policy: leitura e escrita só pelas funções abaixo.
-- Nenhuma tabela existente muda. Reexecutável.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '15s';

-- ── Tabelas ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.player_musicas_config (
  id            BOOLEAN PRIMARY KEY DEFAULT TRUE,
  liberado_em   TIMESTAMPTZ,
  mudado_por    UUID,
  mudado_em     TIMESTAMPTZ,
  CONSTRAINT pmc_uma_linha CHECK (id)
);
INSERT INTO public.player_musicas_config (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.player_musicas_respostas (
  perfil_id     UUID PRIMARY KEY,
  musicas       JSONB NOT NULL,
  enviada_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  devolvida_em  TIMESTAMPTZ,
  devolvida_por UUID,
  motivo        TEXT,
  CONSTRAINT pmr_musicas CHECK (jsonb_typeof(musicas) = 'array' AND jsonb_array_length(musicas) BETWEEN 3 AND 5),
  CONSTRAINT pmr_motivo  CHECK (motivo IS NULL OR char_length(motivo) <= 300)
);

COMMENT ON TABLE public.player_musicas_respostas IS
  'Músicas escolhidas pela liderança e gerência para o player. Escrita só pelas fn_player_musicas_*. Ver 20261130163000.';

ALTER TABLE public.player_musicas_config    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_musicas_respostas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_musicas_config, public.player_musicas_respostas FROM PUBLIC, anon, authenticated;

-- ── Para quem é: líder e gerência ativos (robô e desligado ficam de fora) ───

CREATE OR REPLACE FUNCTION public.fn_pm_e_para(p_perfil UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.perfis p
     WHERE p.id = p_perfil AND p.ativo
       AND p.perfil::text IN ('lider', 'gerencia')
       AND NOT COALESCE(p.arquivado, FALSE) AND NOT COALESCE(p.robo, FALSE)
       AND COALESCE(p.situacao::text, '') <> 'desligado');
$$;

-- ── Quem responde ───────────────────────────────────────────────────────────

-- Nulo = não é para mim, ou está recolhido.
CREATE OR REPLACE FUNCTION public.fn_player_musicas_minha()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT jsonb_build_object(
    'liberado_em', c.liberado_em,
    'resposta', (SELECT jsonb_build_object('musicas', r.musicas, 'enviada_em', r.enviada_em,
                                           'devolvida_em', r.devolvida_em, 'motivo', r.motivo)
                   FROM public.player_musicas_respostas r WHERE r.perfil_id = (SELECT auth.uid())))
  FROM public.player_musicas_config c
  WHERE c.liberado_em IS NOT NULL AND public.fn_pm_e_para((SELECT auth.uid()));
$$;

CREATE OR REPLACE FUNCTION public.fn_player_musicas_enviar(p_musicas JSONB)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_eu UUID := auth.uid();
  v_limpas JSONB;
  v_para  BOOLEAN := v_eu IS NOT NULL AND public.fn_pm_e_para(v_eu);
  v_teste BOOLEAN := v_eu IS NOT NULL AND NOT v_para AND COALESCE(public.fn_user_is_super_admin(), FALSE);
BEGIN
  IF NOT v_para AND NOT v_teste THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: este card é da liderança e da gerência' USING ERRCODE = '42501';
  END IF;
  IF NOT v_teste AND NOT EXISTS (SELECT 1 FROM public.player_musicas_config c WHERE c.liberado_em IS NOT NULL) THEN
    RAISE EXCEPTION 'A escolha das músicas não está aberta.' USING ERRCODE = '22023';
  END IF;
  IF p_musicas IS NULL OR jsonb_typeof(p_musicas) <> 'array' THEN
    RAISE EXCEPTION 'Escolha pelo menos 3 músicas.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_musicas) < 3 THEN
    RAISE EXCEPTION 'Escolha pelo menos 3 músicas.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_musicas) > 5 THEN
    RAISE EXCEPTION 'São no máximo 5 músicas.' USING ERRCODE = '22023';
  END IF;

  -- Música de verdade: nome, artista e o endereço no YouTube ou no Spotify.
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_musicas) m
     WHERE jsonb_typeof(m) <> 'object'
        OR char_length(btrim(COALESCE(m->>'titulo', '')))  NOT BETWEEN 1 AND 120
        OR char_length(btrim(COALESCE(m->>'artista', ''))) NOT BETWEEN 1 AND 120
        OR char_length(COALESCE(m->>'link', '')) > 400
        OR COALESCE(m->>'link', '') !~ '^https://(open\.spotify\.com/track/|www\.youtube\.com/watch\?v=)') THEN
    RAISE EXCEPTION 'Resposta inválida: escolha as músicas na busca ou cole um link do YouTube ou do Spotify.' USING ERRCODE = '22023';
  END IF;
  IF (SELECT LEAST(count(DISTINCT m->>'link'), count(DISTINCT lower(btrim(m->>'titulo')) || '|' || lower(btrim(m->>'artista'))))
        FROM jsonb_array_elements(p_musicas) m) <> jsonb_array_length(p_musicas) THEN
    RAISE EXCEPTION 'Há músicas repetidas. Escolha músicas diferentes.' USING ERRCODE = '22023';
  END IF;

  -- Só os campos conhecidos; imagem de outro endereço vira nulo.
  SELECT jsonb_agg(jsonb_build_object(
    'titulo', btrim(e.m->>'titulo'), 'artista', btrim(e.m->>'artista'), 'link', e.m->>'link',
    'capa',    CASE WHEN e.m->>'capa' ~ '^https://i\.ytimg\.com/' AND char_length(e.m->>'capa') <= 400 THEN e.m->>'capa' END,
    'origem',  CASE WHEN e.m->>'origem' = 'link' THEN 'link' ELSE 'busca' END) ORDER BY e.o)
  INTO v_limpas
  FROM jsonb_array_elements(p_musicas) WITH ORDINALITY AS e(m, o);

  -- Uma resposta por pessoa; só troca a que foi devolvida (o teste troca sempre).
  INSERT INTO public.player_musicas_respostas AS r (perfil_id, musicas)
  VALUES (v_eu, v_limpas)
  ON CONFLICT (perfil_id) DO UPDATE
    SET musicas = EXCLUDED.musicas, enviada_em = NOW(), devolvida_em = NULL, devolvida_por = NULL, motivo = NULL
    WHERE r.devolvida_em IS NOT NULL OR v_teste;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Você já enviou as suas músicas.' USING ERRCODE = '23505';
  END IF;
END;
$$;

-- ── Quem organiza (super_admin) ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.fn_player_musicas_painel()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT (SELECT public.fn_user_is_super_admin()) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin acompanha as músicas' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'liberado_em', (SELECT c.liberado_em FROM public.player_musicas_config c),
    'teste', (
      SELECT jsonb_build_object('id', r.perfil_id, 'musicas', r.musicas, 'enviada_em', r.enviada_em,
                                'devolvida_em', r.devolvida_em, 'motivo', r.motivo)
        FROM public.player_musicas_respostas r
       WHERE r.perfil_id = auth.uid() AND NOT public.fn_pm_e_para(r.perfil_id)),
    'pessoas', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', p.id, 'nome', p.nome, 'cargo', p.perfil::text, 'setor', s.nome,
        'musicas', COALESCE(r.musicas, '[]'::jsonb), 'enviada_em', r.enviada_em,
        'devolvida_em', r.devolvida_em, 'motivo', r.motivo) ORDER BY p.nome), '[]'::jsonb)
      FROM public.perfis p
      LEFT JOIN public.setores s ON s.id = p.setor_id
      LEFT JOIN public.player_musicas_respostas r ON r.perfil_id = p.id
      WHERE public.fn_pm_e_para(p.id)));
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_player_musicas_liberar(p_liberar BOOLEAN)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT (SELECT public.fn_user_is_super_admin()) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin libera o card' USING ERRCODE = '42501';
  END IF;
  UPDATE public.player_musicas_config
     SET liberado_em = CASE WHEN COALESCE(p_liberar, FALSE) THEN COALESCE(liberado_em, NOW()) END,
         mudado_por = auth.uid(), mudado_em = NOW()
   WHERE id;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_player_musicas_devolver(p_perfil UUID, p_motivo TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT (SELECT public.fn_user_is_super_admin()) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin devolve a resposta' USING ERRCODE = '42501';
  END IF;
  UPDATE public.player_musicas_respostas
     SET devolvida_em = NOW(), devolvida_por = auth.uid(), motivo = NULLIF(btrim(COALESCE(p_motivo, '')), '')
   WHERE perfil_id = p_perfil AND devolvida_em IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta pessoa não tem resposta para devolver.' USING ERRCODE = '22023';
  END IF;
END;
$$;

-- Apaga só a resposta de teste de quem chama.
CREATE OR REPLACE FUNCTION public.fn_player_musicas_apagar_teste()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT (SELECT public.fn_user_is_super_admin()) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin testa o card' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.player_musicas_respostas r
   WHERE r.perfil_id = auth.uid() AND NOT public.fn_pm_e_para(r.perfil_id);
END;
$$;

-- ── Permissões ──────────────────────────────────────────────────────────────

REVOKE ALL ON FUNCTION public.fn_pm_e_para(UUID)                        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_player_musicas_minha()                 FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_player_musicas_enviar(JSONB)           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_player_musicas_painel()                FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_player_musicas_liberar(BOOLEAN)        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_player_musicas_devolver(UUID, TEXT)    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_player_musicas_apagar_teste()          FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.fn_player_musicas_minha()              TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_player_musicas_enviar(JSONB)        TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_player_musicas_painel()             TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_player_musicas_liberar(BOOLEAN)     TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_player_musicas_devolver(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_player_musicas_apagar_teste()       TO authenticated;

COMMIT;
