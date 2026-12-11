-- ============================================================================
-- Virada do ano: a roda-gigante (e a montanha-russa) junta qualquer setor
-- ============================================================================
--
-- Pedido de 11/12/2026: tirar a limitação de setor da roda. Play 1 pode girar
-- com Play 2, Play 3, Receptivo etc. Até aqui o sorteio formava os pares
-- DENTRO de cada setor do cadastro (`PARTITION BY setor_id`), e quem estava
-- sozinho no setor ficava esperando mesmo com gente de outro setor na fila.
--
-- Agora a fila é uma só: em ordem de quem girou menos hoje (empate: sorte),
-- a 1ª pessoa faz par com a 2ª, a 3ª com a 4ª... Basta haver duas pessoas
-- livres na fila para a roda girar. Continua valendo:
--   • só par completo embarca (quem sobra sozinho espera a próxima volta);
--   • quem está numa volta vizinha (chave ± 4) fica de fora desta;
--   • sem foto, desligado ou arquivado não gira;
--   • no máximo 8 cabines por volta;
--   • a primeira pergunta sorteia e grava, as outras leem.
--
-- O setor gravado na cabine (`natal_roda_cabines.setor_id`) passa a ser o de
-- CADA pessoa (antes era o do par, que era o mesmo para os dois). O livro já
-- lê o setor de cada um (`a_setor` / `b_setor`), então nada mais muda.
--
-- Só a função muda; tabelas, voltas já sorteadas e fotos ficam como estão.
-- Reaplicável. Substitui a versão de 20261202130000.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.fn_natal_roda_cabines(p_chave BIGINT)
RETURNS TABLE(cabine INT, ordem INT, perfil_id UUID, nome TEXT, foto_url TEXT, setor_nome TEXT)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $fn$
#variable_conflict use_column
DECLARE
  v_eu     UUID := auth.uid();
  v_minuto BIGINT := floor(extract(epoch FROM now()) / 60)::BIGINT;
  v_dia    DATE;
  v_nova   BIGINT;
BEGIN
  IF v_eu IS NULL OR p_chave IS NULL OR p_chave NOT BETWEEN v_minuto - 30 AND v_minuto + 30 THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.perfis p WHERE p.id = v_eu) THEN RETURN; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.natal_roda_voltas v WHERE v.chave = p_chave) THEN
    v_dia := (to_timestamp(p_chave * 60) AT TIME ZONE 'America/Sao_Paulo')::DATE;
    -- Menos de duas pessoas livres na fila (de qualquer setor): nada é
    -- gravado, a roda espera e a próxima pergunta tenta de novo.
    IF (
      SELECT count(*)
        FROM public.natal_roda_inscricoes i
        JOIN public.perfis p ON p.id = i.perfil_id
       WHERE p.ativo AND NOT p.arquivado AND p.situacao <> 'desligado'
         AND NULLIF(btrim(p.foto_url), '') IS NOT NULL
         -- ainda girando (ou já sorteado) numa volta vizinha: fica de fora
         AND NOT EXISTS (SELECT 1 FROM public.natal_roda_cabines x
                          WHERE x.perfil_id = p.id AND x.chave IN (p_chave - 4, p_chave + 4))
    ) < 2 THEN
      RETURN;
    END IF;
    INSERT INTO public.natal_roda_voltas (chave, dia) VALUES (p_chave, v_dia)
    ON CONFLICT DO NOTHING
    RETURNING natal_roda_voltas.chave INTO v_nova;

    IF v_nova IS NOT NULL THEN
      INSERT INTO public.natal_roda_cabines (chave, cabine, ordem, perfil_id, setor_id)
      WITH fila AS (
        SELECT p.id, p.setor_id,
               (SELECT count(*) FROM public.natal_roda_cabines c
                  JOIN public.natal_roda_voltas v ON v.chave = c.chave
                 WHERE v.dia = v_dia AND c.perfil_id = p.id) AS voltas_hoje,
               random() AS sorte
          FROM public.natal_roda_inscricoes i
          JOIN public.perfis p ON p.id = i.perfil_id
         WHERE p.ativo AND NOT p.arquivado AND p.situacao <> 'desligado'
           AND NULLIF(btrim(p.foto_url), '') IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM public.natal_roda_cabines x
                            WHERE x.perfil_id = p.id AND x.chave IN (p_chave - 4, p_chave + 4))
      ),
      numerada AS (
        -- uma fila só, sem separar por setor
        SELECT f.*, (row_number() OVER (ORDER BY f.voltas_hoje, f.sorte) - 1) AS pos
          FROM fila f
      ),
      pares AS (
        -- só par completo (quem sobra sozinho espera a próxima volta)
        SELECT n.pos / 2 AS par,
               min(n.voltas_hoje) AS menos, random() AS sorte,
               array_agg(n.id ORDER BY n.pos) AS ids,
               array_agg(n.setor_id ORDER BY n.pos) AS setores
          FROM numerada n
         GROUP BY n.pos / 2
        HAVING count(*) = 2
      ),
      escolhidos AS (
        SELECT (row_number() OVER (ORDER BY pr.menos, pr.sorte) - 1) AS cab, pr.ids, pr.setores
          FROM pares pr
         ORDER BY pr.menos, pr.sorte
         LIMIT 8
      )
      -- cada pessoa gravada com o PRÓPRIO setor
      SELECT p_chave, e.cab::SMALLINT, (u.k - 1)::SMALLINT, u.id, u.setor_id
        FROM escolhidos e
        CROSS JOIN LATERAL unnest(e.ids, e.setores) WITH ORDINALITY AS u(id, setor_id, k);
    END IF;
  END IF;

  RETURN QUERY
  SELECT c.cabine::INT, c.ordem::INT, p.id, p.nome::TEXT, p.foto_url::TEXT, s.nome::TEXT
    FROM public.natal_roda_cabines c
    JOIN public.perfis p ON p.id = c.perfil_id
    LEFT JOIN public.setores s ON s.id = c.setor_id
   WHERE c.chave = p_chave
   ORDER BY c.cabine, c.ordem;
END;
$fn$;

REVOKE ALL ON FUNCTION public.fn_natal_roda_cabines(BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_natal_roda_cabines(BIGINT) TO authenticated;

COMMIT;
