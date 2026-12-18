-- ============================================================================
-- Retrospectiva 2026 do Gestão + «o que você quer ver em 2027?»
-- 15/12/2026, refeita em 18/12/2026 · pedido do Kauan
-- (era 20261215150000, nunca aplicada: a versão colidia com a dos avisos por e-mail)
-- ============================================================================
--
-- O lançamento tem TRÊS passos, nesta ordem, em Configurações › Eventos e
-- gincanas › Retrospectiva 2026 (só super_admin):
--
--   1. ENVIAR    o MP4 vai em pedaços para o bucket «retrospectiva».
--   2. CARREGAR  cada computador do público baixa os pedaços aos poucos,
--                espalhado na janela escolhida, e guarda no navegador. Nada
--                aparece na tela de ninguém. O painel mostra quantos têm o vídeo.
--   3. LANÇAR    agora ou com hora marcada: o vídeo abre do arquivo que já está
--                no computador. Sem o passo 2 o banco recusa o lançamento.
--
--   retro_config     uma linha só: o vídeo, o carregamento, o público, o lançamento.
--   retro_carga      quanto do vídeo o computador de cada pessoa já tem.
--   retro_vistas     quem abriu e quem assistiu até o fim.
--   retro_respostas  o texto livre do fim (um por pessoa; pode reescrever).
--
-- Público: todo perfil ativo (menos robô, arquivado e desligado), ou só os
-- setores marcados — pelo cadastro, clone ou liderança (`fn_setores_do_operador`),
-- então o setor alternativo funciona.
--
-- As tabelas não têm policy: leitura e escrita só pelas funções abaixo.
-- Nenhuma tabela existente muda. Reexecutável. Para desfazer, ver o fim.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '15s';

-- ── Tabelas ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.retro_config (
  id              BOOLEAN PRIMARY KEY DEFAULT TRUE,
  -- O vídeo enviado. `versao` é a pasta no bucket (sorteada: o endereço não se adivinha).
  versao          UUID,
  arquivo         TEXT,
  partes          INTEGER,
  bytes           BIGINT,
  parte_bytes     INTEGER,
  duracao_s       NUMERIC,
  enviado_em      TIMESTAMPTZ,
  -- O carregamento nos computadores.
  carregar_desde  TIMESTAMPTZ,
  janela_min      INTEGER NOT NULL DEFAULT 30,
  -- Nulo = todo mundo.
  setores         UUID[],
  -- O lançamento (no futuro = agendado).
  liberado_em     TIMESTAMPTZ,
  mudado_por      UUID,
  mudado_em       TIMESTAMPTZ,
  CONSTRAINT rc_uma_linha CHECK (id),
  CONSTRAINT rc_janela    CHECK (janela_min BETWEEN 5 AND 480),
  CONSTRAINT rc_setores   CHECK (setores IS NULL OR cardinality(setores) >= 1)
);
INSERT INTO public.retro_config (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.retro_carga (
  perfil_id      UUID PRIMARY KEY,
  versao         UUID NOT NULL,
  partes         INTEGER NOT NULL DEFAULT 0,
  pronto_em      TIMESTAMPTZ,
  erro           TEXT,
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT rca_erro CHECK (erro IS NULL OR erro IN ('sem_espaco', 'sem_guarda', 'rede'))
);

CREATE TABLE IF NOT EXISTS public.retro_vistas (
  perfil_id    UUID PRIMARY KEY,
  primeira_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ultima_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  vezes        INTEGER NOT NULL DEFAULT 1,
  ate_o_fim    BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.retro_respostas (
  perfil_id      UUID PRIMARY KEY,
  texto          TEXT NOT NULL,
  enviada_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizada_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT rr_texto CHECK (char_length(btrim(texto)) BETWEEN 1 AND 1000)
);

COMMENT ON TABLE public.retro_config IS
  'Retrospectiva 2026: vídeo, carregamento nos computadores, público e lançamento. Escrita só pelas fn_retro_*. Ver 20261218150000.';
COMMENT ON TABLE public.retro_carga IS
  'Quanto do vídeo da Retrospectiva 2026 o último computador de cada pessoa já tem.';
COMMENT ON TABLE public.retro_respostas IS
  'Fim da Retrospectiva 2026: o que cada pessoa quer ver no Gestão em 2027 (texto livre).';

ALTER TABLE public.retro_config    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retro_carga     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retro_vistas    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retro_respostas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.retro_config, public.retro_carga, public.retro_vistas, public.retro_respostas
  FROM PUBLIC, anon, authenticated;

-- ── Ajudantes ───────────────────────────────────────────────────────────────

-- O público: perfil ativo (robô, arquivado e desligado de fora), nos setores marcados.
CREATE OR REPLACE FUNCTION public.fn_retro_e_para(p_perfil UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.perfis p CROSS JOIN public.retro_config c
     WHERE p.id = p_perfil AND p.ativo
       AND NOT COALESCE(p.arquivado, FALSE) AND NOT COALESCE(p.robo, FALSE)
       AND COALESCE(p.situacao::text, '') <> 'desligado'
       AND (c.setores IS NULL OR EXISTS (
             SELECT 1 FROM public.fn_setores_do_operador(p.id) x(setor)
              WHERE x.setor = ANY (c.setores))));
$$;

-- Pode ver agora: lançado e no público, ou o super_admin a qualquer hora.
-- (10 s de folga: no lançamento agendado quem abre é o relógio do computador.)
CREATE OR REPLACE FUNCTION public.fn_retro_pode_ver()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT COALESCE(public.fn_user_is_super_admin(), FALSE)
      OR (EXISTS (SELECT 1 FROM public.retro_config c WHERE c.liberado_em <= NOW() + INTERVAL '10 seconds')
          AND public.fn_retro_e_para((SELECT auth.uid())));
$$;

CREATE OR REPLACE FUNCTION public.fn_retro_so_super_admin()
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT COALESCE((SELECT public.fn_user_is_super_admin()), FALSE) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin cuida da retrospectiva' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- ── Quem assiste ────────────────────────────────────────────────────────────

-- `ativo` falso: nada carregando nem lançado, e o computador apaga o que guardou.
-- `agora` deixa o computador acertar a hora do lançamento pelo relógio do banco.
CREATE OR REPLACE FUNCTION public.fn_retro_minha()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN NULL
    WHEN c.versao IS NULL OR c.carregar_desde IS NULL THEN jsonb_build_object('ativo', FALSE, 'para_mim', FALSE)
    WHEN NOT public.fn_retro_e_para((SELECT auth.uid())) THEN jsonb_build_object('ativo', TRUE, 'para_mim', FALSE)
    ELSE jsonb_build_object(
      'ativo', TRUE, 'para_mim', TRUE, 'agora', NOW(),
      'liberado_em', c.liberado_em,
      'video', jsonb_build_object('versao', c.versao, 'partes', c.partes, 'bytes', c.bytes, 'parte_bytes', c.parte_bytes),
      'carregar_desde', c.carregar_desde, 'janela_min', c.janela_min,
      'vista', (SELECT jsonb_build_object('vezes', v.vezes, 'ate_o_fim', v.ate_o_fim)
                  FROM public.retro_vistas v WHERE v.perfil_id = (SELECT auth.uid())),
      'resposta', (SELECT jsonb_build_object('texto', r.texto, 'enviada_em', r.enviada_em)
                     FROM public.retro_respostas r WHERE r.perfil_id = (SELECT auth.uid())))
  END
  FROM public.retro_config c;
$$;

-- Quanto deste vídeo este computador já tem. Fora de hora ou de outra versão: ignora.
CREATE OR REPLACE FUNCTION public.fn_retro_carga(p_versao UUID, p_partes INTEGER, p_erro TEXT DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_eu     UUID := auth.uid();
  v_total  INTEGER;
  v_partes INTEGER;
BEGIN
  IF v_eu IS NULL THEN RETURN; END IF;
  SELECT c.partes INTO v_total FROM public.retro_config c
   WHERE c.versao = p_versao AND c.carregar_desde IS NOT NULL;
  IF v_total IS NULL OR NOT public.fn_retro_e_para(v_eu) THEN RETURN; END IF;
  v_partes := LEAST(GREATEST(COALESCE(p_partes, 0), 0), v_total);
  INSERT INTO public.retro_carga AS k (perfil_id, versao, partes, pronto_em, erro)
  VALUES (v_eu, p_versao, v_partes, CASE WHEN v_partes = v_total THEN NOW() END,
          CASE WHEN v_partes < v_total THEN p_erro END)
  ON CONFLICT (perfil_id) DO UPDATE
    SET versao = EXCLUDED.versao, partes = EXCLUDED.partes, erro = EXCLUDED.erro, atualizado_em = NOW(),
        pronto_em = CASE WHEN EXCLUDED.pronto_em IS NULL THEN NULL
                         WHEN k.versao = EXCLUDED.versao THEN COALESCE(k.pronto_em, EXCLUDED.pronto_em)
                         ELSE EXCLUDED.pronto_em END;
END;
$$;

-- Abriu (e, no fim, assistiu até o fim). Só conta quem pode ver.
CREATE OR REPLACE FUNCTION public.fn_retro_vi(p_ate_o_fim BOOLEAN DEFAULT FALSE)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_eu UUID := auth.uid();
BEGIN
  IF v_eu IS NULL OR NOT public.fn_retro_pode_ver() THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: a retrospectiva não está liberada' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.retro_vistas AS v (perfil_id, ate_o_fim)
  VALUES (v_eu, COALESCE(p_ate_o_fim, FALSE))
  ON CONFLICT (perfil_id) DO UPDATE
    SET ultima_em = NOW(),
        vezes     = v.vezes + CASE WHEN COALESCE(p_ate_o_fim, FALSE) THEN 0 ELSE 1 END,
        ate_o_fim = v.ate_o_fim OR COALESCE(p_ate_o_fim, FALSE);
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_retro_responder(p_texto TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_eu    UUID := auth.uid();
  v_texto TEXT := btrim(COALESCE(p_texto, ''));
BEGIN
  IF v_eu IS NULL OR NOT public.fn_retro_pode_ver() THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: a retrospectiva não está liberada' USING ERRCODE = '42501';
  END IF;
  IF v_texto = '' THEN
    RAISE EXCEPTION 'Escreva alguma coisa antes de enviar.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_texto) > 1000 THEN
    RAISE EXCEPTION 'O texto pode ter até 1000 letras.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.retro_respostas AS r (perfil_id, texto)
  VALUES (v_eu, v_texto)
  ON CONFLICT (perfil_id) DO UPDATE
    SET texto = EXCLUDED.texto, atualizada_em = NOW();
END;
$$;

-- ── Quem organiza (super_admin) ─────────────────────────────────────────────

-- 1. O vídeo terminou de subir. Troca o anterior, e o carregamento recomeça.
CREATE OR REPLACE FUNCTION public.fn_retro_video(
  p_versao UUID, p_arquivo TEXT, p_partes INTEGER, p_bytes BIGINT, p_parte_bytes INTEGER, p_duracao_s NUMERIC DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  PERFORM public.fn_retro_so_super_admin();
  IF p_versao IS NULL OR COALESCE(p_bytes, 0) <= 0 OR COALESCE(p_parte_bytes, 0) <= 0
     OR p_partes IS DISTINCT FROM CEIL(p_bytes::numeric / p_parte_bytes)::integer THEN
    RAISE EXCEPTION 'O vídeo chegou incompleto. Envie de novo.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.retro_config WHERE liberado_em IS NOT NULL) THEN
    RAISE EXCEPTION 'Recolha o lançamento antes de trocar o vídeo.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.retro_config
     SET versao = p_versao, arquivo = left(btrim(COALESCE(p_arquivo, '')), 200), partes = p_partes, bytes = p_bytes,
         parte_bytes = p_parte_bytes, duracao_s = p_duracao_s, enviado_em = NOW(),
         carregar_desde = NULL, mudado_por = auth.uid(), mudado_em = NOW()
   WHERE id;
  DELETE FROM public.retro_carga WHERE versao <> p_versao;
END;
$$;

-- 2. Começar (ou parar) de carregar, e para quem. Ligado, chamar de novo só
-- troca o público e a janela.
CREATE OR REPLACE FUNCTION public.fn_retro_carregar(p_ligar BOOLEAN, p_janela_min INTEGER DEFAULT 30, p_setores UUID[] DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_setores UUID[];
BEGIN
  PERFORM public.fn_retro_so_super_admin();
  IF NOT COALESCE(p_ligar, FALSE) THEN
    IF EXISTS (SELECT 1 FROM public.retro_config WHERE liberado_em IS NOT NULL) THEN
      RAISE EXCEPTION 'Recolha o lançamento antes de parar o carregamento.' USING ERRCODE = '22023';
    END IF;
    UPDATE public.retro_config SET carregar_desde = NULL, mudado_por = auth.uid(), mudado_em = NOW() WHERE id;
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.retro_config WHERE versao IS NOT NULL) THEN
    RAISE EXCEPTION 'Envie o vídeo primeiro.' USING ERRCODE = '22023';
  END IF;
  -- Lista vazia = ninguém, e isso é erro (nulo = todo mundo).
  IF p_setores IS NOT NULL THEN
    SELECT array_agg(s.id) INTO v_setores FROM public.setores s WHERE s.id = ANY (p_setores);
    IF COALESCE(cardinality(v_setores), 0) = 0 THEN
      RAISE EXCEPTION 'Escolha pelo menos um setor (ou «Todo mundo»).' USING ERRCODE = '22023';
    END IF;
  END IF;
  UPDATE public.retro_config
     SET carregar_desde = COALESCE(carregar_desde, NOW()),
         janela_min = LEAST(GREATEST(COALESCE(p_janela_min, 30), 5), 480),
         setores = v_setores, mudado_por = auth.uid(), mudado_em = NOW()
   WHERE id;
END;
$$;

-- 3. Lançar (agora ou na hora marcada) e recolher.
CREATE OR REPLACE FUNCTION public.fn_retro_liberar(p_liberar BOOLEAN, p_quando TIMESTAMPTZ DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  PERFORM public.fn_retro_so_super_admin();
  IF COALESCE(p_liberar, FALSE)
     AND NOT EXISTS (SELECT 1 FROM public.retro_config WHERE versao IS NOT NULL AND carregar_desde IS NOT NULL) THEN
    RAISE EXCEPTION 'Carregue o vídeo nos computadores antes de lançar.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.retro_config
     SET liberado_em = CASE WHEN COALESCE(p_liberar, FALSE) THEN GREATEST(COALESCE(p_quando, NOW()), NOW()) END,
         mudado_por  = auth.uid(), mudado_em = NOW()
   WHERE id;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_retro_painel()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  PERFORM public.fn_retro_so_super_admin();
  RETURN (
    WITH publico AS MATERIALIZED (
      SELECT p.id, p.nome, s.nome AS setor, k.partes, k.pronto_em, k.erro, k.atualizado_em,
             (v.perfil_id IS NOT NULL) AS abriu, COALESCE(v.ate_o_fim, FALSE) AS ate_o_fim
        FROM public.perfis p
        CROSS JOIN public.retro_config c
        LEFT JOIN public.setores s      ON s.id = p.setor_id
        LEFT JOIN public.retro_carga k  ON k.perfil_id = p.id AND k.versao = c.versao
        LEFT JOIN public.retro_vistas v ON v.perfil_id = p.id
       WHERE public.fn_retro_e_para(p.id)
    )
    SELECT jsonb_build_object(
      'agora', NOW(),
      'liberado_em', c.liberado_em,
      'video', CASE WHEN c.versao IS NOT NULL THEN jsonb_build_object(
                 'versao', c.versao, 'partes', c.partes, 'bytes', c.bytes, 'parte_bytes', c.parte_bytes,
                 'arquivo', c.arquivo, 'duracao_s', c.duracao_s, 'enviado_em', c.enviado_em) END,
      'carregar_desde', c.carregar_desde,
      'janela_min', c.janela_min,
      'setores_marcados', c.setores,
      'setores', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome) ORDER BY s.nome), '[]'::jsonb)
                    FROM public.setores s),
      'publico',    (SELECT count(*) FROM publico),
      'prontos',    (SELECT count(*) FROM publico x WHERE x.pronto_em IS NOT NULL),
      'carregando', (SELECT count(*) FROM publico x WHERE x.pronto_em IS NULL AND x.erro IS NULL AND x.atualizado_em IS NOT NULL),
      'com_erro',   (SELECT count(*) FROM publico x WHERE x.erro IS NOT NULL),
      'abriram',    (SELECT count(*) FROM publico x WHERE x.abriu),
      'ate_o_fim',  (SELECT count(*) FROM publico x WHERE x.ate_o_fim),
      'faltam', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                     'nome', x.nome, 'setor', x.setor, 'partes', x.partes, 'erro', x.erro, 'em', x.atualizado_em)
                     ORDER BY x.setor NULLS LAST, x.nome), '[]'::jsonb)
                   FROM publico x WHERE x.pronto_em IS NULL),
      'respostas', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                        'nome', p.nome, 'setor', s.nome, 'texto', r.texto, 'em', r.atualizada_em)
                      ORDER BY r.atualizada_em DESC), '[]'::jsonb)
                      FROM public.retro_respostas r
                      LEFT JOIN public.perfis p ON p.id = r.perfil_id
                      LEFT JOIN public.setores s ON s.id = p.setor_id))
      FROM public.retro_config c);
END;
$$;

-- ── Permissões ──────────────────────────────────────────────────────────────

REVOKE ALL ON FUNCTION public.fn_retro_e_para(UUID)        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_retro_pode_ver()          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_retro_so_super_admin()    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_retro_minha()             FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_retro_carga(UUID, INTEGER, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_retro_vi(BOOLEAN)         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_retro_responder(TEXT)     FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_retro_video(UUID, TEXT, INTEGER, BIGINT, INTEGER, NUMERIC) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_retro_carregar(BOOLEAN, INTEGER, UUID[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_retro_liberar(BOOLEAN, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_retro_painel()            FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.fn_retro_minha()          TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_retro_carga(UUID, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_retro_vi(BOOLEAN)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_retro_responder(TEXT)  TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_retro_video(UUID, TEXT, INTEGER, BIGINT, INTEGER, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_retro_carregar(BOOLEAN, INTEGER, UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_retro_liberar(BOOLEAN, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_retro_painel()         TO authenticated;

-- ── Os pedaços do vídeo: bucket «retrospectiva» ─────────────────────────────
-- Leitura pública pelo endereço (assim o Cloudflare guarda os pedaços e o
-- servidor não entrega o vídeo uma vez por pessoa); listar, enviar e apagar só
-- super_admin. Só onde existe o storage do Supabase (o teste local roda sem ele).

DO $storage$
BEGIN
  IF to_regclass('storage.buckets') IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('retrospectiva', 'retrospectiva', true, 8388608, ARRAY['application/octet-stream'])
  ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit,
                                 allowed_mime_types = EXCLUDED.allowed_mime_types;

  DROP POLICY IF EXISTS "retrospectiva: super_admin cuida" ON storage.objects;
  CREATE POLICY "retrospectiva: super_admin cuida" ON storage.objects FOR ALL TO authenticated
    USING      (bucket_id = 'retrospectiva' AND (SELECT public.fn_user_is_super_admin()))
    WITH CHECK (bucket_id = 'retrospectiva' AND (SELECT public.fn_user_is_super_admin()));
END
$storage$;

COMMIT;

-- ── Para desfazer ───────────────────────────────────────────────────────────
-- DROP FUNCTION IF EXISTS public.fn_retro_painel(), public.fn_retro_liberar(BOOLEAN, TIMESTAMPTZ),
--   public.fn_retro_carregar(BOOLEAN, INTEGER, UUID[]),
--   public.fn_retro_video(UUID, TEXT, INTEGER, BIGINT, INTEGER, NUMERIC),
--   public.fn_retro_responder(TEXT), public.fn_retro_vi(BOOLEAN), public.fn_retro_carga(UUID, INTEGER, TEXT),
--   public.fn_retro_minha(), public.fn_retro_so_super_admin(), public.fn_retro_pode_ver(), public.fn_retro_e_para(UUID);
-- DROP TABLE IF EXISTS public.retro_respostas, public.retro_vistas, public.retro_carga, public.retro_config;
-- (o bucket «retrospectiva» se apaga pelo painel do Storage)
