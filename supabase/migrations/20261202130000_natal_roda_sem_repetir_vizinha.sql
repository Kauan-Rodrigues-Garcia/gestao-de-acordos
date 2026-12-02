-- ============================================================================
-- Virada do ano: a mesma pessoa não aparece em duas cabines ao mesmo tempo
-- ============================================================================
--
-- Cleber, 02/12/2026: «já tem 2 pessoas clonadas». A roda mostra, ao mesmo
-- tempo, cabines de voltas VIZINHAS (cada cabine troca o par quando passa na
-- plataforma, a 30 s uma da outra). Cada volta era sorteada sozinha, então a
-- mesma dupla caía na volta n e na n+1 e aparecia duas vezes na roda.
--
-- Agora quem está sorteado numa volta vizinha (a anterior ou a seguinte, a
-- chave ± 4 minutos) fica de fora desta. Duas voltas de distância já não se
-- cruzam na roda (uma cabine fica no máximo 4 min com o mesmo par), então a
-- pessoa pode girar de novo uma volta sim, uma volta não.
--
-- Só a função muda; tabelas e dados ficam como estão. Reaplicável.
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
    -- Sem nenhum par (dois do mesmo setor) livre na fila: nada é gravado, a
    -- roda espera e a próxima pergunta tenta de novo.
    IF NOT EXISTS (
      SELECT 1
        FROM public.natal_roda_inscricoes i
        JOIN public.perfis p ON p.id = i.perfil_id
       WHERE p.ativo AND NOT p.arquivado AND p.situacao <> 'desligado'
         AND NULLIF(btrim(p.foto_url), '') IS NOT NULL
         -- ainda girando (ou já sorteado) numa volta vizinha: fica de fora
         AND NOT EXISTS (SELECT 1 FROM public.natal_roda_cabines x
                          WHERE x.perfil_id = p.id AND x.chave IN (p_chave - 4, p_chave + 4))
       GROUP BY p.setor_id
      HAVING count(*) >= 2
    ) THEN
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
        SELECT f.*, (row_number() OVER (PARTITION BY f.setor_id ORDER BY f.voltas_hoje, f.sorte) - 1) AS pos
          FROM fila f
      ),
      pares AS (
        -- só par completo (o que sobra sozinho no setor espera o par)
        SELECT n.setor_id, n.pos / 2 AS par,
               min(n.voltas_hoje) AS menos, random() AS sorte,
               array_agg(n.id ORDER BY n.pos) AS ids
          FROM numerada n
         GROUP BY n.setor_id, n.pos / 2
        HAVING count(*) = 2
      ),
      escolhidos AS (
        SELECT (row_number() OVER (ORDER BY pr.menos, pr.sorte) - 1) AS cab, pr.ids, pr.setor_id
          FROM pares pr
         ORDER BY pr.menos, pr.sorte
         LIMIT 8
      )
      SELECT p_chave, e.cab::SMALLINT, (u.k - 1)::SMALLINT, u.id, e.setor_id
        FROM escolhidos e
        CROSS JOIN LATERAL unnest(e.ids) WITH ORDINALITY AS u(id, k);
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
