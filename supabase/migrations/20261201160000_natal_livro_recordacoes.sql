-- ============================================================================
-- Virada do ano: o livro de recordações da roda-gigante
-- ============================================================================
--
-- Pedido do Cleber, 01/12/2026. Na roda-gigante da virada (migration
-- 20261130180000), a dupla de uma cabine pode tirar uma foto juntos: a foto
-- só sai quando OS DOIS clicam na câmera (o combinado é entre os navegadores,
-- por broadcast do Realtime; nada disso passa pelo banco). Depois, cada um
-- pode mandar a foto para o LIVRO DE RECORDAÇÕES — e ela só aparece no livro
-- quando OS DOIS mandarem. Quem fechou sem mandar pode abrir de novo depois
-- (a foto fica guardada no navegador de cada um) e mandar.
--
-- ## O que fica gravado
--
-- Só o aceite: a volta (chave), a cabine, a semente da foto e quem mandou. O
-- desenho sai de novo da semente no navegador (o modelo, a frase e o lado de
-- cada um: `src/components/Natal/virada/foto/modelos.tsx`); as fotos de
-- perfil são as de agora. Nenhuma imagem é guardada.
--
-- ## Quem pode mandar
--
-- Só quem estava NAQUELA cabine NAQUELA volta, e o par é quem estava com ela
-- (`natal_roda_cabines`, da migration 20261130180000 — esta depende dela).
-- Ninguém manda foto de cabine em que não foi, nem com outra pessoa.
--
-- ## Quem pode ler
--
-- Todo mundo logado vê as fotos publicadas (as que os dois mandaram), com
-- nome, foto e setor da dupla — o setor com que giraram (gravado na cabine),
-- mesmo que alguém tenha sido transferido depois.
-- As que só um mandou aparecem só para os dois da dupla (para saber que falta
-- o outro).
--
-- ## Tabela (RLS ligado, sem policy: só as funções mexem)
--
-- `natal_livro_fotos` — uma linha por foto mandada: (chave, cabine, semente),
-- a dupla em ordem (perfil_a < perfil_b) e a hora em que cada um mandou.
-- `publicada_em` é a hora em que o segundo mandou.
--
-- Funções (SECURITY DEFINER, só `authenticated`):
--   fn_natal_livro_enviar(chave, cabine, semente, tirada_em) → (enviou_eu, enviou_par)
--   fn_natal_livro_estado(chave, cabine, semente)            → (enviou_eu, enviou_par)
--   fn_natal_livro_ler()                                      → as fotos do livro
--
-- Reaplicável.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.natal_livro_fotos (
  chave        BIGINT      NOT NULL,
  cabine       SMALLINT    NOT NULL CHECK (cabine BETWEEN 0 AND 7),
  semente      BIGINT      NOT NULL CHECK (semente > 0),
  perfil_a     UUID        NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  perfil_b     UUID        NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  enviou_a     TIMESTAMPTZ,
  enviou_b     TIMESTAMPTZ,
  tirada_em    TIMESTAMPTZ NOT NULL,
  publicada_em TIMESTAMPTZ GENERATED ALWAYS AS (
    CASE WHEN enviou_a IS NOT NULL AND enviou_b IS NOT NULL THEN GREATEST(enviou_a, enviou_b) END
  ) STORED,
  PRIMARY KEY (chave, cabine, semente),
  CHECK (perfil_a < perfil_b)
);
CREATE INDEX IF NOT EXISTS natal_livro_fotos_a ON public.natal_livro_fotos (perfil_a);
CREATE INDEX IF NOT EXISTS natal_livro_fotos_b ON public.natal_livro_fotos (perfil_b);
CREATE INDEX IF NOT EXISTS natal_livro_fotos_publicadas ON public.natal_livro_fotos (publicada_em) WHERE publicada_em IS NOT NULL;
ALTER TABLE public.natal_livro_fotos ENABLE ROW LEVEL SECURITY;

-- ── Mandar para o livro (o meu lado) ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_natal_livro_enviar(p_chave BIGINT, p_cabine INT, p_semente BIGINT, p_tirada_em TIMESTAMPTZ)
RETURNS TABLE(enviou_eu BOOLEAN, enviou_par BOOLEAN)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $fn$
#variable_conflict use_column
DECLARE
  v_eu  UUID := auth.uid();
  v_par UUID;
  v_a   UUID;
  v_b   UUID;
BEGIN
  IF v_eu IS NULL OR p_chave IS NULL OR p_cabine IS NULL OR p_semente IS NULL OR p_semente <= 0 THEN RETURN; END IF;

  -- Eu estava nessa cabine nessa volta, e o par é quem estava comigo.
  IF NOT EXISTS (SELECT 1 FROM public.natal_roda_cabines c WHERE c.chave = p_chave AND c.cabine = p_cabine AND c.perfil_id = v_eu) THEN
    RAISE EXCEPTION 'Você não estava nessa cabine.' USING ERRCODE = '42501';
  END IF;
  SELECT c.perfil_id INTO v_par
    FROM public.natal_roda_cabines c
   WHERE c.chave = p_chave AND c.cabine = p_cabine AND c.perfil_id <> v_eu
   LIMIT 1;
  IF v_par IS NULL THEN
    RAISE EXCEPTION 'Essa cabine não tinha par.' USING ERRCODE = '42501';
  END IF;

  v_a := LEAST(v_eu, v_par);
  v_b := GREATEST(v_eu, v_par);

  INSERT INTO public.natal_livro_fotos AS f (chave, cabine, semente, perfil_a, perfil_b, enviou_a, enviou_b, tirada_em)
  VALUES (
    p_chave, p_cabine, p_semente, v_a, v_b,
    CASE WHEN v_eu = v_a THEN now() END,
    CASE WHEN v_eu = v_b THEN now() END,
    LEAST(COALESCE(p_tirada_em, now()), now())
  )
  ON CONFLICT (chave, cabine, semente) DO UPDATE
     SET enviou_a = CASE WHEN v_eu = f.perfil_a THEN COALESCE(f.enviou_a, now()) ELSE f.enviou_a END,
         enviou_b = CASE WHEN v_eu = f.perfil_b THEN COALESCE(f.enviou_b, now()) ELSE f.enviou_b END;

  RETURN QUERY
  SELECT (CASE WHEN v_eu = f.perfil_a THEN f.enviou_a ELSE f.enviou_b END) IS NOT NULL,
         (CASE WHEN v_eu = f.perfil_a THEN f.enviou_b ELSE f.enviou_a END) IS NOT NULL
    FROM public.natal_livro_fotos f
   WHERE f.chave = p_chave AND f.cabine = p_cabine AND f.semente = p_semente;
END;
$fn$;

-- ── O estado de uma foto (quem já mandou), para quem é da dupla ──────────────
CREATE OR REPLACE FUNCTION public.fn_natal_livro_estado(p_chave BIGINT, p_cabine INT, p_semente BIGINT)
RETURNS TABLE(enviou_eu BOOLEAN, enviou_par BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT (CASE WHEN auth.uid() = f.perfil_a THEN f.enviou_a ELSE f.enviou_b END) IS NOT NULL,
         (CASE WHEN auth.uid() = f.perfil_a THEN f.enviou_b ELSE f.enviou_a END) IS NOT NULL
    FROM public.natal_livro_fotos f
   WHERE f.chave = p_chave AND f.cabine = p_cabine AND f.semente = p_semente
     AND auth.uid() IN (f.perfil_a, f.perfil_b);
$fn$;

-- ── O livro: as publicadas (de todo mundo) e as minhas que faltam o par ──────
CREATE OR REPLACE FUNCTION public.fn_natal_livro_ler()
RETURNS TABLE(
  chave BIGINT, cabine INT, semente BIGINT, tirada_em TIMESTAMPTZ, publicada_em TIMESTAMPTZ,
  enviou_eu BOOLEAN, enviou_par BOOLEAN,
  a_id UUID, a_nome TEXT, a_foto TEXT, a_setor TEXT,
  b_id UUID, b_nome TEXT, b_foto TEXT, b_setor TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
#variable_conflict use_column
DECLARE
  v_eu UUID := auth.uid();
BEGIN
  IF v_eu IS NULL OR NOT EXISTS (SELECT 1 FROM public.perfis p WHERE p.id = v_eu) THEN RETURN; END IF;
  RETURN QUERY
  SELECT f.chave, f.cabine::INT, f.semente, f.tirada_em, f.publicada_em,
         (CASE WHEN v_eu = f.perfil_a THEN f.enviou_a WHEN v_eu = f.perfil_b THEN f.enviou_b END) IS NOT NULL,
         (CASE WHEN v_eu = f.perfil_a THEN f.enviou_b WHEN v_eu = f.perfil_b THEN f.enviou_a END) IS NOT NULL,
         pa.id, pa.nome::TEXT, pa.foto_url::TEXT, sa.nome::TEXT,
         pb.id, pb.nome::TEXT, pb.foto_url::TEXT, sb.nome::TEXT
    FROM public.natal_livro_fotos f
    JOIN public.perfis pa ON pa.id = f.perfil_a
    JOIN public.perfis pb ON pb.id = f.perfil_b
    LEFT JOIN public.natal_roda_cabines ca ON ca.chave = f.chave AND ca.cabine = f.cabine AND ca.perfil_id = f.perfil_a
    LEFT JOIN public.natal_roda_cabines cb ON cb.chave = f.chave AND cb.cabine = f.cabine AND cb.perfil_id = f.perfil_b
    LEFT JOIN public.setores sa ON sa.id = ca.setor_id
    LEFT JOIN public.setores sb ON sb.id = cb.setor_id
   WHERE f.publicada_em IS NOT NULL OR v_eu IN (f.perfil_a, f.perfil_b)
   ORDER BY f.publicada_em NULLS LAST, f.tirada_em
   LIMIT 600;
END;
$fn$;

REVOKE ALL ON FUNCTION public.fn_natal_livro_enviar(BIGINT, INT, BIGINT, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_natal_livro_estado(BIGINT, INT, BIGINT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_natal_livro_ler() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_natal_livro_enviar(BIGINT, INT, BIGINT, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_natal_livro_estado(BIGINT, INT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_natal_livro_ler() TO authenticated;

COMMENT ON TABLE public.natal_livro_fotos IS 'Virada 2026/2027: as fotos da roda-gigante mandadas para o livro de recordações (só o aceite de cada um da dupla; o desenho sai da semente no navegador). Ver a migration 20261201160000.';

COMMIT;
