-- ============================================================================
-- Virada do ano: curtidas no livro de recordações e o número de cada foto
-- ============================================================================
--
-- Pedido de 02/12/2026 (tarde):
--
--   1. «Uma opção de curtida para as fotos do livro, e passar o mouse em cima
--      mostra quem curtiu.» Todo mundo logado curte (e descurte) as fotos
--      PUBLICADAS do livro, uma vez por pessoa; a lista de quem curtiu vem
--      junto com o livro.
--
--   2. «A lógica de variação, para não repetir.» Cada foto da dupla ganha um
--      NÚMERO de ordem (1ª, 2ª, 3ª… foto da roda). O desenho das fotos novas
--      sai desse número (`src/components/Natal/virada/foto/modelos.tsx`,
--      `escolhaPelaOrdem`): os fundos vão em rodízio, então fotos seguidas
--      nunca repetem o modelo e um fundo só volta depois de passar por todos.
--      O número é o mesmo para os dois da dupla (vem do banco), e não muda.
--      As fotos de antes continuam com o desenho que tinham (o front decide
--      pela hora da foto; o número delas não é usado).
--
-- ## O que muda
--
--   • `natal_roda_fotos_duplas.numero` — a ordem da foto (sequência, único).
--     SÓ as fotos novas ganham número: as que já existem ficam com NULL e o
--     desenho delas continua saindo da semente — assim nenhuma foto muda de
--     cara, nem as tiradas entre a publicação do front e esta migration.
--   • `natal_livro_curtidas` — (foto, perfil); RLS ligado, sem policy: só as
--     funções mexem. Some junto com a foto (cascade).
--   • `fn_natal_roda_numero_da_foto(chave, cabine, semente)` → o número da
--     foto, só para quem é da dupla (a tela da foto pede logo depois de
--     registrar, para desenhar).
--   • `fn_natal_livro_curtir(chave, cabine, semente, curtir)` → (curtidas,
--     curti). Só foto publicada.
--   • `fn_natal_livro_ler_v2()` — o mesmo que `fn_natal_livro_ler` (que fica,
--     para o front antigo) mais `numero` e `curtidas` (jsonb: [{id, nome,
--     foto}], na ordem em que curtiram — a foto de perfil aparece na lista).
--
-- Nada é apagado. Reaplicável.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ── 1. O número de cada foto ─────────────────────────────────────────────────
-- Sem default na criação: as linhas que já existem ficam com NULL.
ALTER TABLE public.natal_roda_fotos_duplas ADD COLUMN IF NOT EXISTS numero BIGINT;
CREATE SEQUENCE IF NOT EXISTS public.natal_roda_fotos_duplas_numero_seq OWNED BY public.natal_roda_fotos_duplas.numero;
ALTER TABLE public.natal_roda_fotos_duplas ALTER COLUMN numero SET DEFAULT nextval('public.natal_roda_fotos_duplas_numero_seq');
CREATE UNIQUE INDEX IF NOT EXISTS natal_roda_fotos_duplas_numero ON public.natal_roda_fotos_duplas (numero);
CREATE INDEX IF NOT EXISTS natal_roda_fotos_duplas_foto ON public.natal_roda_fotos_duplas (chave, cabine, semente);

CREATE OR REPLACE FUNCTION public.fn_natal_roda_numero_da_foto(p_chave BIGINT, p_cabine INT, p_semente BIGINT)
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT r.numero
    FROM public.natal_roda_fotos_duplas r
   WHERE r.chave = p_chave AND r.cabine = p_cabine AND r.semente = p_semente
     AND auth.uid() IN (r.perfil_a, r.perfil_b)
   LIMIT 1;
$fn$;

-- ── 2. As curtidas ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.natal_livro_curtidas (
  chave      BIGINT      NOT NULL,
  cabine     SMALLINT    NOT NULL,
  semente    BIGINT      NOT NULL,
  perfil_id  UUID        NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  curtida_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (chave, cabine, semente, perfil_id),
  FOREIGN KEY (chave, cabine, semente) REFERENCES public.natal_livro_fotos (chave, cabine, semente) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS natal_livro_curtidas_perfil ON public.natal_livro_curtidas (perfil_id);
ALTER TABLE public.natal_livro_curtidas ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.fn_natal_livro_curtir(p_chave BIGINT, p_cabine INT, p_semente BIGINT, p_curtir BOOLEAN)
RETURNS TABLE(curtidas INT, curti BOOLEAN)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $fn$
#variable_conflict use_column
DECLARE
  v_eu UUID := auth.uid();
BEGIN
  IF v_eu IS NULL OR NOT EXISTS (SELECT 1 FROM public.perfis p WHERE p.id = v_eu) THEN RETURN; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.natal_livro_fotos f
     WHERE f.chave = p_chave AND f.cabine = p_cabine AND f.semente = p_semente AND f.publicada_em IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Essa foto não está no livro.' USING ERRCODE = 'P0002';
  END IF;

  IF COALESCE(p_curtir, true) THEN
    INSERT INTO public.natal_livro_curtidas (chave, cabine, semente, perfil_id)
    VALUES (p_chave, p_cabine, p_semente, v_eu)
    ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.natal_livro_curtidas c
     WHERE c.chave = p_chave AND c.cabine = p_cabine AND c.semente = p_semente AND c.perfil_id = v_eu;
  END IF;

  RETURN QUERY
  SELECT count(*)::INT, COALESCE(bool_or(c.perfil_id = v_eu), false)
    FROM public.natal_livro_curtidas c
   WHERE c.chave = p_chave AND c.cabine = p_cabine AND c.semente = p_semente;
END;
$fn$;

-- ── 3. O livro com o número e as curtidas ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_natal_livro_ler_v2()
RETURNS TABLE(
  chave BIGINT, cabine INT, semente BIGINT, tirada_em TIMESTAMPTZ, publicada_em TIMESTAMPTZ,
  enviou_eu BOOLEAN, enviou_par BOOLEAN,
  a_id UUID, a_nome TEXT, a_foto TEXT, a_setor TEXT,
  b_id UUID, b_nome TEXT, b_foto TEXT, b_setor TEXT,
  numero BIGINT, curtidas JSONB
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
         pb.id, pb.nome::TEXT, pb.foto_url::TEXT, sb.nome::TEXT,
         r.numero,
         COALESCE((
           SELECT jsonb_agg(jsonb_build_object('id', pc.id, 'nome', pc.nome, 'foto', pc.foto_url) ORDER BY c.curtida_em, pc.id)
             FROM public.natal_livro_curtidas c
             JOIN public.perfis pc ON pc.id = c.perfil_id
            WHERE c.chave = f.chave AND c.cabine = f.cabine AND c.semente = f.semente
         ), '[]'::jsonb)
    FROM public.natal_livro_fotos f
    JOIN public.perfis pa ON pa.id = f.perfil_a
    JOIN public.perfis pb ON pb.id = f.perfil_b
    LEFT JOIN public.natal_roda_fotos_duplas r ON r.perfil_a = f.perfil_a AND r.perfil_b = f.perfil_b AND r.semente = f.semente
    LEFT JOIN public.natal_roda_cabines ca ON ca.chave = f.chave AND ca.cabine = f.cabine AND ca.perfil_id = f.perfil_a
    LEFT JOIN public.natal_roda_cabines cb ON cb.chave = f.chave AND cb.cabine = f.cabine AND cb.perfil_id = f.perfil_b
    LEFT JOIN public.setores sa ON sa.id = ca.setor_id
    LEFT JOIN public.setores sb ON sb.id = cb.setor_id
   WHERE f.publicada_em IS NOT NULL OR v_eu IN (f.perfil_a, f.perfil_b)
   ORDER BY f.publicada_em NULLS LAST, f.tirada_em
   LIMIT 2000;
END;
$fn$;

REVOKE ALL ON FUNCTION public.fn_natal_roda_numero_da_foto(BIGINT, INT, BIGINT)        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_natal_livro_curtir(BIGINT, INT, BIGINT, BOOLEAN)      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_natal_livro_ler_v2()                                  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_natal_roda_numero_da_foto(BIGINT, INT, BIGINT)     TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_natal_livro_curtir(BIGINT, INT, BIGINT, BOOLEAN)   TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_natal_livro_ler_v2()                               TO authenticated;

COMMENT ON TABLE public.natal_livro_curtidas IS 'Virada 2026/2027: quem curtiu cada foto do livro de recordações (uma vez por pessoa). Ver a migration 20261202170000.';
COMMENT ON COLUMN public.natal_roda_fotos_duplas.numero IS 'A ordem da foto (1ª, 2ª…): o desenho das fotos novas sai dela, em rodízio, para não repetir. Ver a migration 20261202170000.';

COMMIT;
