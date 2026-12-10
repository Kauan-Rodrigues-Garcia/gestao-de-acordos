-- ============================================================================
-- Virada do ano: a roda-gigante ganha FILA PRÓPRIA (vazia)
-- ============================================================================
--
-- Cleber, 02/12/2026: a roda NÃO pode herdar a fila do trenzinho — quem
-- estava na fila do trem foi parar na roda sem ter pedido. A roda passa a ter
-- a sua fila (`natal_roda_inscricoes`), que começa vazia: só gira quem
-- inserir o ticket na bilheteria da roda. A fila do trem
-- (`natal_trem_inscricoes`) fica como está, sem mexer.
--
--   natal_roda_inscricoes       — a fila da roda (RLS ligado, sem policy).
--   fn_natal_roda_inscricao()   — estou na fila? quantos estão? tenho foto?
--   fn_natal_roda_inscrever(b)  — entrar (só com foto) ou sair.
--   fn_natal_roda_cabines(...)  — o mesmo sorteio, agora lendo a fila da roda.
--
-- E apaga as voltas já sorteadas com a fila do trem (natal_roda_voltas e, em
-- cascata, natal_roda_cabines; só existem desde 02/12/2026 10:25) — só na
-- primeira vez (enquanto `natal_roda_inscricoes` não existe).
--
-- Reaplicável: aplicar de novo não apaga nenhuma volta.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

-- As voltas sorteadas com a fila do trem saem (as cabines vão junto, em
-- cascata) — SÓ na primeira vez, antes de a fila da roda existir. Aplicar de
-- novo NÃO apaga: as cabines são o que prova quem estava com quem, e sem elas
-- o livro perde o setor das fotos e ninguém consegue mais mandar a foto que
-- faltava (auditoria de 02/12/2026, noite).
DO $guarda$
BEGIN
  IF to_regclass('public.natal_roda_inscricoes') IS NULL THEN
    DELETE FROM public.natal_roda_voltas WHERE true;
  END IF;
END
$guarda$;

CREATE TABLE IF NOT EXISTS public.natal_roda_inscricoes (
  perfil_id   UUID PRIMARY KEY REFERENCES public.perfis(id) ON DELETE CASCADE,
  inscrito_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.natal_roda_inscricoes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.fn_natal_roda_inscricao()
RETURNS TABLE(inscrito BOOLEAN, total INT, tem_foto BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT EXISTS (SELECT 1 FROM public.natal_roda_inscricoes i WHERE i.perfil_id = p.id),
         (SELECT count(*)::INT FROM public.natal_roda_inscricoes),
         NULLIF(btrim(p.foto_url), '') IS NOT NULL
    FROM public.perfis p
   WHERE p.id = auth.uid();
$fn$;

CREATE OR REPLACE FUNCTION public.fn_natal_roda_inscrever(p_entrar BOOLEAN)
RETURNS TABLE(inscrito BOOLEAN, total INT, tem_foto BOOLEAN)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_foto BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  IF p_entrar THEN
    SELECT NULLIF(btrim(p.foto_url), '') IS NOT NULL INTO v_foto FROM public.perfis p WHERE p.id = auth.uid();
    IF NOT COALESCE(v_foto, false) THEN
      RAISE EXCEPTION 'SEM_FOTO: só quem tem foto de perfil entra na fila da roda-gigante' USING ERRCODE = 'P0001';
    END IF;
    INSERT INTO public.natal_roda_inscricoes (perfil_id) VALUES (auth.uid()) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.natal_roda_inscricoes WHERE perfil_id = auth.uid();
  END IF;
  RETURN QUERY SELECT * FROM public.fn_natal_roda_inscricao();
END;
$fn$;

-- O sorteio: igual ao de 20261130180000, só trocando a fila do trem pela da roda.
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
    -- Sem nenhum par (dois do mesmo setor) na fila: nada é gravado, a roda
    -- espera e a próxima pergunta tenta de novo.
    IF NOT EXISTS (
      SELECT 1
        FROM public.natal_roda_inscricoes i
        JOIN public.perfis p ON p.id = i.perfil_id
       WHERE p.ativo AND NOT p.arquivado AND p.situacao <> 'desligado'
         AND NULLIF(btrim(p.foto_url), '') IS NOT NULL
       GROUP BY p.setor_id
      HAVING count(*) >= 2
    ) THEN
      RETURN;
    END IF;
    -- Quem chegar primeiro sorteia; o segundo espera aqui e cai no DO NOTHING.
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

REVOKE ALL ON FUNCTION public.fn_natal_roda_inscricao()         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_natal_roda_inscrever(BOOLEAN)  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_natal_roda_inscricao()         TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_natal_roda_inscrever(BOOLEAN)  TO authenticated;

COMMENT ON TABLE public.natal_roda_inscricoes IS 'Virada 2026/2027: a fila da roda-gigante (própria; não herda a do trenzinho). Ver a migration 20261202110000.';

COMMIT;
