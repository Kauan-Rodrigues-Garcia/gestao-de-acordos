-- ============================================================================
-- Virada do ano: o sorteio das cabines da roda-gigante
-- ============================================================================
--
-- Pedido do Cleber, 30/11/2026. Em dezembro o trenzinho de Natal sai e entra
-- a roda-gigante da virada, no alto do Analítico
-- (`src/components/Natal/virada/roda/`). Oito cabines; em cada uma, DUAS
-- pessoas do MESMO setor. A roda dá uma volta a cada 4 minutos e cada cabine,
-- ao passar pela plataforma, troca o par.
--
-- ## Quem gira
--
-- A MESMA fila do trenzinho (`natal_trem_inscricoes`, 20261104120100): quem
-- já tinha inserido o ticket do trem está na roda sem fazer nada. Valem as
-- regras do trem (20261105090000): ativo, não arquivado, não desligado e COM
-- foto de perfil. Um sorteio só para o sistema inteiro (todas as empresas e
-- as duas regras), como o trem.
--
-- O setor é o do CADASTRO (`perfis.setor_id`): quem é clone num setor
-- alternativo gira com o pessoal do setor de origem. Quem está sem setor faz
-- par com quem também está sem setor. O setor fica GRAVADO na cabine
-- (`natal_roda_cabines.setor_id`, o do momento do sorteio): quem for
-- transferido depois continua aparecendo com o setor com que girou, na roda
-- e no livro de recordações; o próximo sorteio já usa o setor novo.
--
-- ## A roda espera a fila (Cleber, 02/12/2026)
--
-- Só PAR COMPLETO embarca: duas pessoas do mesmo setor. Quem está sozinho no
-- setor espera na fila até chegar o par. Sem nenhum par na fila, a função
-- devolve a volta vazia e NÃO grava nada — a tela deixa a roda parada e
-- pergunta de novo a cada 20 s (`roda/cabines.ts`); assim que entram dois do
-- mesmo setor, a próxima pergunta sorteia e a roda volta a girar.
--
-- ## O sorteio de cada volta
--
-- Gravado, igual ao do trem: a primeira pergunta pela volta sorteia, as
-- outras leem — a mesma roda para todo mundo. A chave é o minuto em que a
-- cabine 0 passa pela plataforma naquela volta (`chaveDaVolta` em
-- `src/components/Natal/virada/roda/giro.ts`).
--
--   1. Cada pessoa da fila, com quantas voltas já deu hoje.
--   2. Dentro de cada setor, em ordem de quem girou menos (empate: sorte), os
--      pares são formados de dois em dois. Setor com número ímpar deixa um
--      sozinho no fim, e ele NÃO embarca (espera o par).
--   3. As oito cabines levam os pares de quem girou menos; o resto, na sorte.
--
-- Corrida entre duas perguntas ao mesmo tempo: a segunda espera a primeira
-- no índice único de `natal_roda_voltas` e lê o que ela gravou.
--
-- ## Tabelas (RLS ligado, sem policy: só a função mexe)
--
-- `natal_roda_voltas`   — a volta sorteada: a chave e o dia (Brasília).
-- `natal_roda_cabines`  — quem foi em cada cabine de cada volta.
--
-- Limite: só voltas a até 30 minutos de agora.
--
-- Reaplicável.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.natal_roda_voltas (
  chave       BIGINT PRIMARY KEY,
  dia         DATE NOT NULL,
  sorteado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS natal_roda_voltas_do_dia ON public.natal_roda_voltas (dia);
ALTER TABLE public.natal_roda_voltas ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.natal_roda_cabines (
  chave     BIGINT   NOT NULL REFERENCES public.natal_roda_voltas(chave) ON DELETE CASCADE,
  cabine    SMALLINT NOT NULL CHECK (cabine BETWEEN 0 AND 7),
  ordem     SMALLINT NOT NULL CHECK (ordem BETWEEN 0 AND 1),
  perfil_id UUID     NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  setor_id  UUID,
  PRIMARY KEY (chave, cabine, ordem)
);
-- (reaplicável: quem criou a tabela antes da coluna)
ALTER TABLE public.natal_roda_cabines ADD COLUMN IF NOT EXISTS setor_id UUID;
CREATE INDEX IF NOT EXISTS natal_roda_cabines_perfil ON public.natal_roda_cabines (perfil_id);
ALTER TABLE public.natal_roda_cabines ENABLE ROW LEVEL SECURITY;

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
        FROM public.natal_trem_inscricoes i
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
          FROM public.natal_trem_inscricoes i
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

REVOKE ALL ON FUNCTION public.fn_natal_roda_cabines(BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_natal_roda_cabines(BIGINT) TO authenticated;

COMMENT ON TABLE public.natal_roda_voltas IS 'Virada 2026/2027: cada volta sorteada da roda-gigante (um sorteio só para o sistema inteiro). Ver a migration 20261130180000.';
COMMENT ON TABLE public.natal_roda_cabines IS 'Virada 2026/2027: quem foi em cada cabine (duas pessoas do mesmo setor do cadastro; setor_id = o setor no momento do sorteio). Ver a migration 20261130180000.';

COMMIT;
