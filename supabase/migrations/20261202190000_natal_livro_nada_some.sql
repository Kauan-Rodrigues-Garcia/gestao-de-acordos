-- ============================================================================
-- Virada do ano: nenhuma foto da roda some do livro
-- ============================================================================
--
-- Auditoria de 02/12/2026 (noite): «ver se tem como as fotos do livro serem
-- removidas, e corrigir». Nada apaga foto de propósito, mas havia três jeitos
-- de uma foto SUMIR para quem é da dupla:
--
--   1. A foto só ficava guardada no navegador (`localStorage`, até 40). Quem
--      trocou de computador, limpou o navegador, passou de 40 fotos ou perdeu
--      a resposta do banco na hora da foto não tinha mais como mandar para o
--      livro — e, como é UMA foto por dupla para sempre, também não podia
--      tirar outra. A foto ficava presa, sem nunca publicar.
--      → `fn_natal_roda_minhas_fotos()`: as fotos registradas das MINHAS
--        duplas (`natal_roda_fotos_duplas`), de qualquer computador. A aba
--        «Suas fotos» junta essas com as do navegador.
--
--   2. O livro tinha um teto (600 no v1, 2000 no v2) e cortava pelas MAIS
--      NOVAS: passando do teto, a foto que acabou de publicar não aparecia.
--      → `fn_natal_livro_ler_v2()` escolhe primeiro as da própria pessoa e
--        depois as mais novas, com teto de 5000; a ordem que sai é a mesma de
--        antes (a tela ordena do seu jeito de qualquer forma).
--
--   3. A migration 20261202110000 apagava TODAS as voltas (e, em cascata, as
--      cabines) se fosse aplicada de novo. Corrigida no próprio arquivo: só
--      apaga na primeira vez. (Nada a aplicar aqui por causa disso.)
--
-- Depende da 20261202170000 (a coluna `numero`): cole DEPOIS dela. Se ela não
-- estiver no banco, esta para no erro e não muda nada (é uma transação só).
--
-- Nada é apagado. Reaplicável.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

-- ── 1. As fotos das minhas duplas, de qualquer computador ────────────────────
CREATE OR REPLACE FUNCTION public.fn_natal_roda_minhas_fotos()
RETURNS TABLE(
  chave BIGINT, cabine INT, semente BIGINT, tirada_em TIMESTAMPTZ, numero BIGINT,
  a_id UUID, a_nome TEXT, a_foto TEXT, a_setor TEXT,
  b_id UUID, b_nome TEXT, b_foto TEXT, b_setor TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  -- A hora da foto: a do livro quando já foi mandada (é a que o livro desenha),
  -- senão a do registro.
  SELECT r.chave, r.cabine::INT, r.semente, COALESCE(f.tirada_em, r.tirada_em), r.numero,
         pa.id, pa.nome::TEXT, pa.foto_url::TEXT, sa.nome::TEXT,
         pb.id, pb.nome::TEXT, pb.foto_url::TEXT, sb.nome::TEXT
    FROM public.natal_roda_fotos_duplas r
    JOIN public.perfis pa ON pa.id = r.perfil_a
    JOIN public.perfis pb ON pb.id = r.perfil_b
    LEFT JOIN public.natal_livro_fotos f ON f.chave = r.chave AND f.cabine = r.cabine AND f.semente = r.semente
    LEFT JOIN public.natal_roda_cabines ca ON ca.chave = r.chave AND ca.cabine = r.cabine AND ca.perfil_id = r.perfil_a
    LEFT JOIN public.natal_roda_cabines cb ON cb.chave = r.chave AND cb.cabine = r.cabine AND cb.perfil_id = r.perfil_b
    LEFT JOIN public.setores sa ON sa.id = ca.setor_id
    LEFT JOIN public.setores sb ON sb.id = cb.setor_id
   WHERE auth.uid() IS NOT NULL AND auth.uid() IN (r.perfil_a, r.perfil_b)
   ORDER BY r.tirada_em DESC
   LIMIT 500;
$fn$;

-- ── 2. O livro não corta as mais novas ───────────────────────────────────────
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
  WITH escolhidas AS (
    -- Se passar do teto, sai a mais antiga dos outros — nunca a minha nem a nova.
    SELECT f.*
      FROM public.natal_livro_fotos f
     WHERE f.publicada_em IS NOT NULL OR v_eu IN (f.perfil_a, f.perfil_b)
     ORDER BY (v_eu IN (f.perfil_a, f.perfil_b)) DESC, f.publicada_em DESC NULLS FIRST, f.tirada_em DESC
     LIMIT 5000
  )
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
    FROM escolhidas f
    JOIN public.perfis pa ON pa.id = f.perfil_a
    JOIN public.perfis pb ON pb.id = f.perfil_b
    LEFT JOIN public.natal_roda_fotos_duplas r ON r.perfil_a = f.perfil_a AND r.perfil_b = f.perfil_b AND r.semente = f.semente
    LEFT JOIN public.natal_roda_cabines ca ON ca.chave = f.chave AND ca.cabine = f.cabine AND ca.perfil_id = f.perfil_a
    LEFT JOIN public.natal_roda_cabines cb ON cb.chave = f.chave AND cb.cabine = f.cabine AND cb.perfil_id = f.perfil_b
    LEFT JOIN public.setores sa ON sa.id = ca.setor_id
    LEFT JOIN public.setores sb ON sb.id = cb.setor_id
   ORDER BY f.publicada_em NULLS LAST, f.tirada_em;
END;
$fn$;

REVOKE ALL ON FUNCTION public.fn_natal_roda_minhas_fotos() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_natal_livro_ler_v2()      FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_natal_roda_minhas_fotos() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_natal_livro_ler_v2()      TO authenticated;

COMMIT;
