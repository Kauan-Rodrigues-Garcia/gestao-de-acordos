-- ============================================================================
-- Virada do ano: UMA foto por dupla, para sempre
-- ============================================================================
--
-- Cleber, 02/12/2026: «cada dupla só pode tirar uma foto, independente do dia;
-- se cair a mesma dupla de novo, não pode tirar foto; e só pode salvar no
-- livro uma vez». Duas duplas já tinham tirado duas fotos na mesma volta.
--
--   1. Limpa o livro: fica UMA foto por dupla (a primeira publicada; sem
--      publicada, a primeira tirada). Hoje: 2 linhas saem.
--   2. `natal_roda_fotos_duplas` — a foto de cada dupla (a dupla em ordem,
--      perfil_a < perfil_b, é a chave). Começa com as do livro.
--   3. `fn_natal_roda_foto_da_dupla(par)` — a dupla (eu + par) já tem foto?
--   4. `fn_natal_roda_registrar_foto(chave, cabine, semente)` — na hora em que
--      a foto sai: grava a foto da dupla se ela ainda não tem; se já tem,
--      devolve a que já existe (e a tela não mostra foto nova).
--   5. `fn_natal_livro_enviar` só aceita a foto registrada da dupla, e o livro
--      ganha o índice único (perfil_a, perfil_b): uma foto por dupla no livro.
--
-- Reaplicável.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

-- 1. Uma foto por dupla no livro.
DELETE FROM public.natal_livro_fotos f
 USING (
   SELECT chave, cabine, semente,
          row_number() OVER (PARTITION BY perfil_a, perfil_b ORDER BY publicada_em NULLS LAST, tirada_em, semente) AS n
     FROM public.natal_livro_fotos
 ) x
 WHERE x.chave = f.chave AND x.cabine = f.cabine AND x.semente = f.semente AND x.n > 1;

CREATE UNIQUE INDEX IF NOT EXISTS natal_livro_fotos_uma_por_dupla ON public.natal_livro_fotos (perfil_a, perfil_b);

-- 2. A foto de cada dupla.
CREATE TABLE IF NOT EXISTS public.natal_roda_fotos_duplas (
  perfil_a  UUID        NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  perfil_b  UUID        NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  chave     BIGINT      NOT NULL,
  cabine    SMALLINT    NOT NULL CHECK (cabine BETWEEN 0 AND 7),
  semente   BIGINT      NOT NULL CHECK (semente > 0),
  tirada_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (perfil_a, perfil_b),
  CHECK (perfil_a < perfil_b)
);
ALTER TABLE public.natal_roda_fotos_duplas ENABLE ROW LEVEL SECURITY;

INSERT INTO public.natal_roda_fotos_duplas (perfil_a, perfil_b, chave, cabine, semente, tirada_em)
SELECT f.perfil_a, f.perfil_b, f.chave, f.cabine, f.semente, f.tirada_em
  FROM public.natal_livro_fotos f
ON CONFLICT (perfil_a, perfil_b) DO NOTHING;

-- 3. A dupla (eu + par) já tem foto?
CREATE OR REPLACE FUNCTION public.fn_natal_roda_foto_da_dupla(p_par UUID)
RETURNS TABLE(chave BIGINT, cabine INT, semente BIGINT, tirada_em TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT r.chave, r.cabine::INT, r.semente, r.tirada_em
    FROM public.natal_roda_fotos_duplas r
   WHERE auth.uid() IS NOT NULL AND p_par IS NOT NULL
     AND r.perfil_a = LEAST(auth.uid(), p_par) AND r.perfil_b = GREATEST(auth.uid(), p_par);
$fn$;

-- 4. A foto saiu: grava a da dupla (se ainda não tem) e devolve a registrada.
CREATE OR REPLACE FUNCTION public.fn_natal_roda_registrar_foto(p_chave BIGINT, p_cabine INT, p_semente BIGINT)
RETURNS TABLE(chave BIGINT, cabine INT, semente BIGINT, tirada_em TIMESTAMPTZ, nova BOOLEAN)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $fn$
#variable_conflict use_column
DECLARE
  v_eu   UUID := auth.uid();
  v_par  UUID;
  v_nova BOOLEAN := false;
BEGIN
  IF v_eu IS NULL OR p_chave IS NULL OR p_cabine IS NULL OR p_semente IS NULL OR p_semente <= 0 THEN RETURN; END IF;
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

  INSERT INTO public.natal_roda_fotos_duplas (perfil_a, perfil_b, chave, cabine, semente)
  VALUES (LEAST(v_eu, v_par), GREATEST(v_eu, v_par), p_chave, p_cabine, p_semente)
  ON CONFLICT (perfil_a, perfil_b) DO NOTHING
  RETURNING true INTO v_nova;

  RETURN QUERY
  SELECT r.chave, r.cabine::INT, r.semente, r.tirada_em, COALESCE(v_nova, false) OR r.semente = p_semente
    FROM public.natal_roda_fotos_duplas r
   WHERE r.perfil_a = LEAST(v_eu, v_par) AND r.perfil_b = GREATEST(v_eu, v_par);
END;
$fn$;

-- 5. O livro só aceita a foto registrada da dupla.
CREATE OR REPLACE FUNCTION public.fn_natal_livro_enviar(p_chave BIGINT, p_cabine INT, p_semente BIGINT, p_tirada_em TIMESTAMPTZ)
RETURNS TABLE(enviou_eu BOOLEAN, enviou_par BOOLEAN)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $fn$
#variable_conflict use_column
DECLARE
  v_eu    UUID := auth.uid();
  v_par   UUID;
  v_a     UUID;
  v_b     UUID;
  v_dela  BIGINT;
BEGIN
  IF v_eu IS NULL OR p_chave IS NULL OR p_cabine IS NULL OR p_semente IS NULL OR p_semente <= 0 THEN RETURN; END IF;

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

  -- Uma foto por dupla: a primeira que chega fica sendo a da dupla.
  INSERT INTO public.natal_roda_fotos_duplas (perfil_a, perfil_b, chave, cabine, semente, tirada_em)
  VALUES (v_a, v_b, p_chave, p_cabine, p_semente, LEAST(COALESCE(p_tirada_em, now()), now()))
  ON CONFLICT (perfil_a, perfil_b) DO NOTHING;
  SELECT r.semente INTO v_dela FROM public.natal_roda_fotos_duplas r WHERE r.perfil_a = v_a AND r.perfil_b = v_b;
  IF v_dela IS DISTINCT FROM p_semente THEN
    RAISE EXCEPTION 'JA_TEM_FOTO: essa dupla já tem a foto dela (uma foto por dupla).' USING ERRCODE = 'P0001';
  END IF;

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

REVOKE ALL ON FUNCTION public.fn_natal_roda_foto_da_dupla(UUID)                         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_natal_roda_registrar_foto(BIGINT, INT, BIGINT)         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_natal_livro_enviar(BIGINT, INT, BIGINT, TIMESTAMPTZ)   FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_natal_roda_foto_da_dupla(UUID)                      TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_natal_roda_registrar_foto(BIGINT, INT, BIGINT)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_natal_livro_enviar(BIGINT, INT, BIGINT, TIMESTAMPTZ) TO authenticated;

COMMENT ON TABLE public.natal_roda_fotos_duplas IS 'Virada 2026/2027: a foto de cada dupla da roda-gigante (uma por dupla, para sempre). Ver a migration 20261202150000.';

COMMIT;
