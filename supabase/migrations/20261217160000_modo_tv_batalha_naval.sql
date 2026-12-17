-- ============================================================================
-- Modo TV: a Batalha Naval da Central de jogos
-- 17/12/2026 · pedido do Cleber (férias coletivas: fica um grupo misturado)
-- ============================================================================
--
-- O líder abre a batalha num painel de TV e escolhe quem participa, de
-- QUALQUER setor das empresas de cobrança. Quem recebe acima do combinado ganha uma
-- chance: o líder põe na fila, e um por vez atira, do próprio computador ou
-- pelo mouse da TV.
--
-- ## O segredo
--
-- A posição dos barcos e das bombas só existe em `batalha_segredo`. Essa
-- tabela tem RLS ligada, nenhuma policy e nenhum grant; NENHUMA função devolve
-- o conteúdo dela, nem para o líder, nem para o super admin. O navegador só
-- recebe o resultado de um tiro que já foi dado, e o desenho de um barco só
-- depois que ele afundou inteiro. O sorteio é o gerador forte do Postgres
-- (`gen_random_uuid`), feito aqui dentro. «Embaralhar» sorteia tudo de novo.
--
-- ## Exceção de alcance (Cleber, 17/12/2026)
--
-- No resto do Modo TV ninguém mistura setor. Aqui pode, de propósito. Quem
-- cria é quem já alcança o painel (`fn_tv_alvo_no_meu_alcance`).
--
-- ## Leve
--
-- Nada roda sozinho. Cada acontecimento manda 2 avisos curtos (`batalha:<id>`,
-- privado, e `tv-painel:<painel>`, o que a TV já ouve) e quem está olhando relê.
-- O convite vai pelo canal pessoal `chat:<pessoa>`.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';

-- ── 1. Tabelas ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.batalha_partidas (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  painel_id      UUID NOT NULL REFERENCES public.tv_paineis(id) ON DELETE CASCADE,
  criada_por     UUID REFERENCES public.perfis(id) ON DELETE SET NULL,
  nome           TEXT NOT NULL DEFAULT 'Batalha Naval' CHECK (char_length(btrim(nome)) BETWEEN 1 AND 40),
  linhas         SMALLINT NOT NULL CHECK (linhas BETWEEN 6 AND 12),
  colunas        SMALLINT NOT NULL CHECK (colunas BETWEEN 8 AND 20),
  -- Quantos barcos de 1, 2, 3 e 4 lugares.
  frota          SMALLINT[] NOT NULL CHECK (array_length(frota, 1) = 4),
  bombas         SMALLINT NOT NULL DEFAULT 0 CHECK (bombas BETWEEN 0 AND 30),
  -- 'vez': a bomba só encerra a jogada. 'acertos': também apaga os acertos dela.
  bomba_efeito   TEXT NOT NULL DEFAULT 'vez' CHECK (bomba_efeito IN ('vez', 'acertos')),
  -- 'um': um tiro por chance. 'ate_afundar': segue atirando enquanto acerta, e
  -- para quando afunda um barco. 'enquanto_acertar': só para quando erra.
  regra_tiro     TEXT NOT NULL DEFAULT 'ate_afundar' CHECK (regra_tiro IN ('um', 'ate_afundar', 'enquanto_acertar')),
  premio_modo    TEXT NOT NULL DEFAULT 'manual' CHECK (premio_modo IN ('manual', 'sorteio')),
  -- A regra da chance. Quem dá a chance é o líder; isto informa e recomenda.
  valor_minimo   NUMERIC(12,2) CHECK (valor_minimo IS NULL OR valor_minimo > 0),
  valor_modo     TEXT NOT NULL DEFAULT 'acumulado' CHECK (valor_modo IN ('acumulado', 'pagamento')),
  valor_desde    DATE NOT NULL DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::DATE,
  som_na_tv      BOOLEAN NOT NULL DEFAULT TRUE,
  -- Desligado, a TV volta ao rodízio e a batalha segue nos computadores.
  na_tv          BOOLEAN NOT NULL DEFAULT TRUE,
  pausada        BOOLEAN NOT NULL DEFAULT FALSE,
  -- O número do mar: cada «embaralhar» soma 1 e tudo do anterior fica para trás.
  mar            INTEGER NOT NULL DEFAULT 1,
  mar_em         TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  estado         TEXT NOT NULL DEFAULT 'aberta' CHECK (estado IN ('aberta', 'encerrada')),
  criada_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  encerrada_em   TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_batalha_aberta_por_painel
  ON public.batalha_partidas (painel_id) WHERE estado = 'aberta';

CREATE TABLE IF NOT EXISTS public.batalha_participantes (
  partida_id  UUID NOT NULL REFERENCES public.batalha_partidas(id) ON DELETE CASCADE,
  perfil_id   UUID NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  entrou_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (partida_id, perfil_id)
);
CREATE INDEX IF NOT EXISTS idx_batalha_participantes_perfil ON public.batalha_participantes (perfil_id);

-- O SEGREDO. Nada aqui sai do banco antes da hora.
CREATE TABLE IF NOT EXISTS public.batalha_segredo (
  partida_id  UUID NOT NULL REFERENCES public.batalha_partidas(id) ON DELETE CASCADE,
  item        SMALLINT NOT NULL,
  tipo        TEXT NOT NULL CHECK (tipo IN ('barco', 'bomba')),
  -- Casas 0..n-1, da esquerda para a direita, de cima para baixo.
  casas       SMALLINT[] NOT NULL,
  PRIMARY KEY (partida_id, item)
);

-- Cada linha é UMA chance de UMA pessoa.
CREATE TABLE IF NOT EXISTS public.batalha_vezes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partida_id    UUID NOT NULL REFERENCES public.batalha_partidas(id) ON DELETE CASCADE,
  perfil_id     UUID NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  motivo        TEXT CHECK (char_length(motivo) <= 80),
  -- A chance veio da recomendação por recebimento: desconta do que ela ainda tem direito.
  por_valor     BOOLEAN NOT NULL DEFAULT FALSE,
  ordem         BIGINT NOT NULL,
  estado        TEXT NOT NULL DEFAULT 'esperando' CHECK (estado IN ('esperando', 'jogando', 'feita', 'removida')),
  tiros         SMALLINT NOT NULL DEFAULT 0,
  acertos       SMALLINT NOT NULL DEFAULT 0,
  fim           TEXT CHECK (fim IN ('agua', 'acerto', 'afundou', 'bomba', 'lider')),
  -- O prêmio sorteado, ou o que o líder anotou.
  premio        TEXT CHECK (char_length(premio) <= 80),
  premio_nivel  SMALLINT,
  posta_por     UUID REFERENCES public.perfis(id) ON DELETE SET NULL,
  criada_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  chamada_em    TIMESTAMPTZ,
  terminada_em  TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_batalha_uma_vez_jogando
  ON public.batalha_vezes (partida_id) WHERE estado = 'jogando';
CREATE INDEX IF NOT EXISTS idx_batalha_vezes_partida ON public.batalha_vezes (partida_id, estado, ordem);

CREATE TABLE IF NOT EXISTS public.batalha_tiros (
  partida_id  UUID NOT NULL REFERENCES public.batalha_partidas(id) ON DELETE CASCADE,
  mar         INTEGER NOT NULL,
  n           SMALLINT NOT NULL,
  casa        SMALLINT NOT NULL,
  resultado   TEXT NOT NULL CHECK (resultado IN ('agua', 'acerto', 'afundou', 'bomba')),
  -- Qual barco foi atingido. Também é segredo até ele afundar.
  item        SMALLINT,
  vez_id      UUID REFERENCES public.batalha_vezes(id) ON DELETE SET NULL,
  perfil_id   UUID REFERENCES public.perfis(id) ON DELETE SET NULL,
  em          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (partida_id, mar, n),
  UNIQUE (partida_id, mar, casa)
);

CREATE TABLE IF NOT EXISTS public.batalha_bandeiras (
  partida_id  UUID NOT NULL REFERENCES public.batalha_partidas(id) ON DELETE CASCADE,
  mar         INTEGER NOT NULL,
  perfil_id   UUID NOT NULL REFERENCES public.perfis(id) ON DELETE CASCADE,
  casa        SMALLINT NOT NULL,
  em          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (partida_id, mar, perfil_id, casa)
);

CREATE TABLE IF NOT EXISTS public.batalha_premios (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partida_id  UUID NOT NULL REFERENCES public.batalha_partidas(id) ON DELETE CASCADE,
  -- Quantos acertos na mesma chance abrem este prêmio (4 = quatro ou mais).
  nivel       SMALLINT NOT NULL CHECK (nivel BETWEEN 1 AND 4),
  nome        TEXT NOT NULL CHECK (char_length(btrim(nome)) BETWEEN 1 AND 60),
  -- Nulo = não acaba.
  restam      SMALLINT CHECK (restam IS NULL OR restam >= 0)
);
CREATE INDEX IF NOT EXISTS idx_batalha_premios_partida ON public.batalha_premios (partida_id, nivel);

ALTER TABLE public.batalha_partidas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batalha_participantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batalha_segredo       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batalha_vezes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batalha_tiros         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batalha_bandeiras     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batalha_premios       ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.batalha_partidas, public.batalha_participantes, public.batalha_segredo, public.batalha_vezes,
              public.batalha_tiros, public.batalha_bandeiras, public.batalha_premios FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.batalha_segredo IS
  'Posição dos barcos e bombas da Batalha Naval. NENHUMA função pode devolver isto. Sem policy e sem grant, de propósito.';
COMMENT ON TABLE public.batalha_partidas IS
  'Batalha Naval do Modo TV (20261217160000). Sem policy: tudo por fn_batalha_*.';

-- ── 2. Peças internas ────────────────────────────────────────────────────────

/** Um inteiro de 0 a n-1, do gerador forte. Guarde numa variável, nunca dentro de WHERE. */
CREATE OR REPLACE FUNCTION public.fn_batalha_sorteio(p_n INTEGER)
RETURNS INTEGER
LANGUAGE sql
VOLATILE
SET search_path TO public, pg_temp
AS $function$
  SELECT (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))::bit(48)::bigint % GREATEST(p_n, 1))::INTEGER;
$function$;

/**
 * Esconde a frota e as bombas num mar novo. Barco não encosta em barco, nem na
 * diagonal. Cada posição possível tem a mesma chance. Se a sorte travar (sobrou
 * barco sem lugar), recomeça do zero.
 */
CREATE OR REPLACE FUNCTION public.fn_batalha_esconder(p_partida UUID)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_p       public.batalha_partidas%ROWTYPE;
  v_total   INTEGER;
  v_livre   BOOLEAN[];   -- dá para pôr barco?
  v_barco   BOOLEAN[];   -- já tem alguma coisa?
  v_opcoes  INTEGER[];   -- casa * 2 + (1 = em pé)
  v_casas   SMALLINT[];
  v_item    INTEGER;
  v_ok      BOOLEAN;
  v_cabe    BOOLEAN;
  v_op      INTEGER;
  v_casa    INTEGER;
  v_passo   INTEGER;
  v_l       INTEGER;
  v_c       INTEGER;
BEGIN
  SELECT * INTO v_p FROM public.batalha_partidas WHERE id = p_partida;
  v_total := v_p.linhas * v_p.colunas;

  FOR tentativa IN 1..80 LOOP
    DELETE FROM public.batalha_segredo WHERE partida_id = p_partida;
    v_livre := array_fill(TRUE, ARRAY[v_total]);
    v_barco := array_fill(FALSE, ARRAY[v_total]);
    v_item := 0;
    v_ok := TRUE;

    -- Do maior para o menor: o de 4 é o mais difícil de encaixar.
    FOR t IN REVERSE 4..1 LOOP
      FOR q IN 1..v_p.frota[t] LOOP
        v_opcoes := '{}';
        FOR em_pe IN 0..(CASE WHEN t = 1 THEN 0 ELSE 1 END) LOOP
          v_passo := CASE WHEN em_pe = 1 THEN v_p.colunas ELSE 1 END;
          FOR l IN 0..(v_p.linhas - CASE WHEN em_pe = 1 THEN t ELSE 1 END) LOOP
            FOR c IN 0..(v_p.colunas - CASE WHEN em_pe = 1 THEN 1 ELSE t END) LOOP
              v_casa := l * v_p.colunas + c;
              v_cabe := TRUE;
              FOR k IN 0..t - 1 LOOP
                IF NOT v_livre[v_casa + k * v_passo + 1] THEN v_cabe := FALSE; EXIT; END IF;
              END LOOP;
              IF v_cabe THEN v_opcoes := v_opcoes || (v_casa * 2 + em_pe); END IF;
            END LOOP;
          END LOOP;
        END LOOP;

        IF cardinality(v_opcoes) = 0 THEN v_ok := FALSE; EXIT; END IF;
        v_op := public.fn_batalha_sorteio(cardinality(v_opcoes)) + 1;
        v_op := v_opcoes[v_op];
        v_casa := v_op / 2;
        v_passo := CASE WHEN v_op % 2 = 1 THEN v_p.colunas ELSE 1 END;
        v_casas := '{}';
        FOR k IN 0..t - 1 LOOP
          v_casas := v_casas || (v_casa + k * v_passo)::SMALLINT;
          v_barco[v_casa + k * v_passo + 1] := TRUE;
          v_l := (v_casa + k * v_passo) / v_p.colunas;
          v_c := (v_casa + k * v_passo) % v_p.colunas;
          FOR dl IN -1..1 LOOP
            FOR dc IN -1..1 LOOP
              IF v_l + dl BETWEEN 0 AND v_p.linhas - 1 AND v_c + dc BETWEEN 0 AND v_p.colunas - 1 THEN
                v_livre[(v_l + dl) * v_p.colunas + v_c + dc + 1] := FALSE;
              END IF;
            END LOOP;
          END LOOP;
        END LOOP;
        v_item := v_item + 1;
        INSERT INTO public.batalha_segredo (partida_id, item, tipo, casas) VALUES (p_partida, v_item, 'barco', v_casas);
      END LOOP;
      EXIT WHEN NOT v_ok;
    END LOOP;

    IF v_ok THEN
      FOR q IN 1..v_p.bombas LOOP
        SELECT array_agg(i - 1 ORDER BY i) INTO v_opcoes FROM generate_series(1, v_total) i WHERE NOT v_barco[i];
        v_op := public.fn_batalha_sorteio(cardinality(v_opcoes)) + 1;
        v_casa := v_opcoes[v_op];
        v_barco[v_casa + 1] := TRUE;
        v_item := v_item + 1;
        INSERT INTO public.batalha_segredo (partida_id, item, tipo, casas)
        VALUES (p_partida, v_item, 'bomba', ARRAY[v_casa]::SMALLINT[]);
      END LOOP;
      RETURN;
    END IF;
  END LOOP;
  RAISE EXCEPTION 'Não coube tudo no mar. Diminua os barcos ou aumente o tabuleiro.';
END;
$function$;

/** Quem comanda: quem criou, ou quem alcança o painel no Modo TV. */
CREATE OR REPLACE FUNCTION public.fn_batalha_controla(p_partida UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT COALESCE((
    SELECT (b.criada_por = auth.uid() AND EXISTS (SELECT 1 FROM public.perfis p WHERE p.id = auth.uid() AND p.ativo))
           OR public.fn_tv_alvo_no_meu_alcance(tp.setor_id, tp.equipe_id)
      FROM public.batalha_partidas b
      JOIN public.tv_paineis tp ON tp.id = b.painel_id
     WHERE b.id = p_partida
  ), FALSE);
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_exigir(p_partida UUID)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  IF NOT public.fn_batalha_controla(p_partida) THEN
    RAISE EXCEPTION 'Sem acesso a esta batalha.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.batalha_partidas WHERE id = p_partida AND estado = 'aberta') THEN
    RAISE EXCEPTION 'Esta batalha já foi encerrada.';
  END IF;
END;
$function$;

/** Todo mundo que pode ser chamado: ativo e trabalhando, de qualquer setor da cobrança (Comercial e RH, não). */
CREATE OR REPLACE FUNCTION public.fn_batalha_pode_jogar(p_perfil UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.perfis p
                  JOIN public.empresas e ON e.id = p.empresa_id AND e.produto = 'cobranca'
                  WHERE p.id = p_perfil AND p.ativo AND NOT COALESCE(p.robo, FALSE) AND NOT COALESCE(p.arquivado, FALSE)
                    AND COALESCE(p.situacao, '') NOT IN ('ferias', 'afastado', 'desligado'));
$function$;

/** Avisa a batalha e a TV. O aviso nunca leva o que está escondido; aviso perdido se paga na releitura. */
CREATE OR REPLACE FUNCTION public.fn_batalha_avisar(p_partida UUID, p_payload JSONB)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_painel UUID;
BEGIN
  SELECT painel_id INTO v_painel FROM public.batalha_partidas WHERE id = p_partida;
  BEGIN
    PERFORM realtime.send(p_payload || jsonb_build_object('partida', p_partida), 'batalha', 'batalha:' || p_partida::TEXT, TRUE);
    IF v_painel IS NOT NULL THEN
      PERFORM realtime.send(p_payload || jsonb_build_object('partida', p_partida), 'batalha', 'tv-painel:' || v_painel::TEXT, FALSE);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
END;
$function$;

/** Põe pessoas na batalha e manda o convite pelo canal pessoal. Devolve quantas entraram. */
CREATE OR REPLACE FUNCTION public.fn_batalha_por_pessoas(p_partida UUID, p_pessoas UUID[])
RETURNS INTEGER
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_novos UUID[];
  v_p     UUID;
BEGIN
  WITH novos AS (
    INSERT INTO public.batalha_participantes (partida_id, perfil_id)
    SELECT DISTINCT p_partida, x.id FROM unnest(COALESCE(p_pessoas, '{}')) AS x(id)
     WHERE public.fn_batalha_pode_jogar(x.id)
    ON CONFLICT DO NOTHING
    RETURNING perfil_id)
  SELECT array_agg(perfil_id) INTO v_novos FROM novos;
  FOREACH v_p IN ARRAY COALESCE(v_novos, '{}') LOOP
    BEGIN
      PERFORM realtime.send(jsonb_build_object('tipo', 'convite', 'partida', p_partida), 'batalha', 'chat:' || v_p::TEXT, TRUE);
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END LOOP;
  RETURN COALESCE(cardinality(v_novos), 0);
END;
$function$;

/** A frota inteira deste mar já afundou? */
CREATE OR REPLACE FUNCTION public.fn_batalha_mar_limpo(p_partida UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT (SELECT SUM(q) FROM unnest(b.frota) q)
       = (SELECT COUNT(*) FROM public.batalha_tiros t WHERE t.partida_id = b.id AND t.mar = b.mar AND t.resultado = 'afundou')
    FROM public.batalha_partidas b WHERE b.id = p_partida;
$function$;

/** Ninguém jogando? Chama o primeiro da fila. Com o mar limpo, espera o próximo mar. */
CREATE OR REPLACE FUNCTION public.fn_batalha_chamar(p_partida UUID)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.batalha_vezes WHERE partida_id = p_partida AND estado = 'jogando')
     OR public.fn_batalha_mar_limpo(p_partida) THEN
    RETURN;
  END IF;
  UPDATE public.batalha_vezes SET estado = 'jogando', chamada_em = clock_timestamp()
   WHERE id = (SELECT id FROM public.batalha_vezes
                WHERE partida_id = p_partida AND estado = 'esperando' ORDER BY ordem LIMIT 1);
END;
$function$;

/** Fecha a vez. No modo sorteio, o prêmio sai aqui: o banco escolhe, a tela só anima. */
CREATE OR REPLACE FUNCTION public.fn_batalha_fechar_vez(p_vez UUID, p_fim TEXT)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_v       public.batalha_vezes%ROWTYPE;
  v_modo    TEXT;
  v_ids     UUID[];
  v_qual    INTEGER;
  v_premio  TEXT;
  v_nivel   SMALLINT;
BEGIN
  SELECT * INTO v_v FROM public.batalha_vezes WHERE id = p_vez;
  SELECT premio_modo INTO v_modo FROM public.batalha_partidas WHERE id = v_v.partida_id;
  IF v_modo = 'sorteio' AND v_v.acertos > 0 THEN
    -- O melhor nível que os acertos abrem e que ainda tem prêmio.
    SELECT MAX(nivel) INTO v_nivel FROM public.batalha_premios
     WHERE partida_id = v_v.partida_id AND COALESCE(restam, 1) > 0 AND nivel <= LEAST(v_v.acertos, 4);
    SELECT array_agg(id ORDER BY id) INTO v_ids FROM public.batalha_premios
     WHERE partida_id = v_v.partida_id AND COALESCE(restam, 1) > 0 AND nivel = v_nivel;
    IF COALESCE(cardinality(v_ids), 0) > 0 THEN
      v_qual := public.fn_batalha_sorteio(cardinality(v_ids)) + 1;
      UPDATE public.batalha_premios SET restam = restam - 1 WHERE id = v_ids[v_qual]
      RETURNING nome INTO v_premio;
    END IF;
  END IF;
  UPDATE public.batalha_vezes
     SET estado = 'feita', fim = p_fim, terminada_em = clock_timestamp(),
         premio = v_premio, premio_nivel = v_nivel
   WHERE id = p_vez;
END;
$function$;

/**
 * Tudo o que se pode ver. Barco só sai daqui depois de afundado; o tiro de
 * `acerto` não diz de que tamanho é o barco nem se é o mesmo do acerto ao lado.
 */
CREATE OR REPLACE FUNCTION public.fn_batalha_estado(p_partida UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT jsonb_build_object(
    'partida', jsonb_build_object(
      'id', b.id, 'painel_id', b.painel_id, 'nome', b.nome, 'linhas', b.linhas, 'colunas', b.colunas, 'frota', b.frota,
      'bombas', b.bombas, 'bomba_efeito', b.bomba_efeito, 'regra_tiro', b.regra_tiro, 'premio_modo', b.premio_modo,
      'valor_minimo', b.valor_minimo, 'valor_modo', b.valor_modo, 'valor_desde', b.valor_desde,
      'som_na_tv', b.som_na_tv, 'na_tv', b.na_tv, 'pausada', b.pausada, 'mar', b.mar, 'mar_em', b.mar_em, 'estado', b.estado, 'criada_em', b.criada_em,
      'mar_limpo', public.fn_batalha_mar_limpo(b.id),
      'participantes', (SELECT COUNT(*) FROM public.batalha_participantes x WHERE x.partida_id = b.id)),
    'tiros', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('n', t.n, 'casa', t.casa, 'r', t.resultado, 'vez', t.vez_id, 'em', t.em) ORDER BY t.n)
        FROM public.batalha_tiros t WHERE t.partida_id = b.id AND t.mar = b.mar), '[]'::JSONB),
    'afundados', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('n', t.n, 'casas', s.casas) ORDER BY t.n)
        FROM public.batalha_tiros t
        JOIN public.batalha_segredo s ON s.partida_id = t.partida_id AND s.item = t.item AND s.tipo = 'barco'
       WHERE t.partida_id = b.id AND t.mar = b.mar AND t.resultado = 'afundou'), '[]'::JSONB),
    'vez', (
      SELECT jsonb_build_object('id', v.id, 'perfil_id', v.perfil_id, 'nome', p.nome, 'foto', p.foto_url,
                                'motivo', v.motivo, 'tiros', v.tiros, 'acertos', v.acertos, 'em', v.chamada_em)
        FROM public.batalha_vezes v JOIN public.perfis p ON p.id = v.perfil_id
       WHERE v.partida_id = b.id AND v.estado = 'jogando'),
    'fila', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', v.id, 'perfil_id', v.perfil_id, 'nome', p.nome, 'foto', p.foto_url, 'motivo', v.motivo) ORDER BY v.ordem)
        FROM public.batalha_vezes v JOIN public.perfis p ON p.id = v.perfil_id
       WHERE v.partida_id = b.id AND v.estado = 'esperando'), '[]'::JSONB),
    'feitas', COALESCE((
      SELECT jsonb_agg(u.x ORDER BY u.em DESC) FROM (
        SELECT v.terminada_em AS em,
               jsonb_build_object('id', v.id, 'perfil_id', v.perfil_id, 'nome', p.nome, 'foto', p.foto_url, 'motivo', v.motivo,
                                  'tiros', v.tiros, 'acertos', v.acertos, 'fim', v.fim, 'premio', v.premio,
                                  'nivel', v.premio_nivel, 'em', v.terminada_em, 'chamada', v.chamada_em) AS x
          FROM public.batalha_vezes v JOIN public.perfis p ON p.id = v.perfil_id
         WHERE v.partida_id = b.id AND v.estado = 'feita'
         ORDER BY v.terminada_em DESC LIMIT 12) u), '[]'::JSONB),
    'bandeiras', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('casa', g.casa, 'pessoas', g.pessoas) ORDER BY g.casa) FROM (
        SELECT f.casa, jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'foto', p.foto_url) ORDER BY f.em) AS pessoas
          FROM public.batalha_bandeiras f JOIN public.perfis p ON p.id = f.perfil_id
         WHERE f.partida_id = b.id AND f.mar = b.mar
           AND NOT EXISTS (SELECT 1 FROM public.batalha_tiros t WHERE t.partida_id = b.id AND t.mar = b.mar AND t.casa = f.casa)
         GROUP BY f.casa) g), '[]'::JSONB),
    'premios', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('nivel', r.nivel, 'nome', r.nome, 'restam', r.restam) ORDER BY r.nivel, r.nome)
        FROM public.batalha_premios r WHERE r.partida_id = b.id), '[]'::JSONB),
    'agora', clock_timestamp())
    FROM public.batalha_partidas b
   WHERE b.id = p_partida;
$function$;

/** O tiro. Quem chama já provou quem é (a pessoa da vez, ou a TV pareada). */
CREATE OR REPLACE FUNCTION public.fn_batalha_atirar_interno(p_partida UUID, p_vez UUID, p_casa INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_b     public.batalha_partidas%ROWTYPE;
  v_v     public.batalha_vezes%ROWTYPE;
  v_s     public.batalha_segredo%ROWTYPE;
  v_r     TEXT;
  v_fim   BOOLEAN;
  v_n     INTEGER;
  v_ja    INTEGER;
  v_em    TIMESTAMPTZ;
BEGIN
  -- Um tiro por vez na partida: clique duplo, ou TV e computador juntos, não dão dois tiros.
  SELECT * INTO v_b FROM public.batalha_partidas WHERE id = p_partida FOR UPDATE;
  SELECT * INTO v_v FROM public.batalha_vezes WHERE id = p_vez AND partida_id = p_partida AND estado = 'jogando';
  IF v_b.id IS NULL OR v_b.estado <> 'aberta' THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'A batalha foi encerrada.');
  ELSIF v_v.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Não é a sua vez.');
  ELSIF v_b.pausada THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'A liderança pausou a batalha.');
  ELSIF p_casa IS NULL OR p_casa < 0 OR p_casa >= v_b.linhas * v_b.colunas THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Esse quadradinho não existe.');
  ELSIF EXISTS (SELECT 1 FROM public.batalha_tiros WHERE partida_id = p_partida AND mar = v_b.mar AND casa = p_casa) THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Esse quadradinho já foi. Escolha outro.');
  END IF;

  SELECT * INTO v_s FROM public.batalha_segredo WHERE partida_id = p_partida AND p_casa = ANY (casas);
  SELECT COUNT(*) INTO v_ja FROM public.batalha_tiros WHERE partida_id = p_partida AND mar = v_b.mar AND item = v_s.item;
  v_r := CASE
    WHEN v_s.item IS NULL THEN 'agua'
    WHEN v_s.tipo = 'bomba' THEN 'bomba'
    WHEN v_ja + 1 = cardinality(v_s.casas) THEN 'afundou'
    ELSE 'acerto' END;

  -- A hora do tiro marca a cena em todas as telas (`roteiro.ts`).
  v_em := clock_timestamp();
  SELECT COALESCE(MAX(n), 0) + 1 INTO v_n FROM public.batalha_tiros WHERE partida_id = p_partida AND mar = v_b.mar;
  INSERT INTO public.batalha_tiros (partida_id, mar, n, casa, resultado, item, vez_id, perfil_id, em)
  VALUES (p_partida, v_b.mar, v_n, p_casa, v_r, v_s.item, p_vez, v_v.perfil_id, v_em);

  UPDATE public.batalha_vezes
     SET tiros = tiros + 1,
         acertos = CASE WHEN v_r IN ('acerto', 'afundou') THEN acertos + 1
                        WHEN v_r = 'bomba' AND v_b.bomba_efeito = 'acertos' THEN 0
                        ELSE acertos END
   WHERE id = p_vez;

  v_fim := v_r IN ('agua', 'bomba')
        OR v_b.regra_tiro = 'um'
        OR (v_b.regra_tiro = 'ate_afundar' AND v_r = 'afundou')
        OR (v_r = 'afundou' AND public.fn_batalha_mar_limpo(p_partida));
  IF v_fim THEN
    PERFORM public.fn_batalha_fechar_vez(p_vez, v_r);
    PERFORM public.fn_batalha_chamar(p_partida);
  END IF;

  -- O aviso leva a casa do tiro que JÁ foi dado (nunca o que tem nela): as telas soltam o foguete juntas.
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'tiro', 'mar', v_b.mar, 'n', v_n, 'casa', p_casa, 'em', v_em));
  RETURN jsonb_build_object('ok', true, 'resultado', v_r, 'fim', v_fim, 'estado', public.fn_batalha_estado(p_partida));
END;
$function$;

REVOKE ALL ON FUNCTION
  public.fn_batalha_sorteio(INTEGER), public.fn_batalha_esconder(UUID), public.fn_batalha_controla(UUID),
  public.fn_batalha_exigir(UUID), public.fn_batalha_pode_jogar(UUID), public.fn_batalha_avisar(UUID, JSONB),
  public.fn_batalha_por_pessoas(UUID, UUID[]), public.fn_batalha_mar_limpo(UUID), public.fn_batalha_chamar(UUID),
  public.fn_batalha_fechar_vez(UUID, TEXT), public.fn_batalha_estado(UUID),
  public.fn_batalha_atirar_interno(UUID, UUID, INTEGER)
  FROM PUBLIC, anon, authenticated;

-- ── 3. O comando (líder) ─────────────────────────────────────────────────────

/** Todo mundo do sistema para escolher. Só para quem alcança este painel. */
CREATE OR REPLACE FUNCTION public.fn_batalha_candidatos(p_painel UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tv_paineis tp WHERE tp.id = p_painel
                    AND public.fn_tv_alvo_no_meu_alcance(tp.setor_id, tp.equipe_id))
     AND NOT EXISTS (SELECT 1 FROM public.batalha_partidas b WHERE b.painel_id = p_painel AND b.estado = 'aberta'
                        AND public.fn_batalha_controla(b.id)) THEN
    RAISE EXCEPTION 'Sem acesso a este painel.' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'id', p.id, 'nome', p.nome, 'foto', p.foto_url, 'cargo', p.perfil,
             'equipe', e.nome,
             -- Cadastro + clones: sem isso, o setor alternativo apareceria vazio.
             'setores', (SELECT COALESCE(jsonb_agg(DISTINCT st.nome), '[]'::JSONB) FROM public.setores st
                          WHERE st.id = p.setor_id OR st.id = e.setor_id
                             OR st.id IN (SELECT ce.setor_id FROM public.equipe_operadores_clones cl
                                            JOIN public.equipes ce ON ce.id = cl.equipe_id
                                           WHERE cl.operador_id = p.id)))
             ORDER BY p.nome)
      FROM public.perfis p
      LEFT JOIN public.equipes e ON e.id = p.equipe_id
     WHERE p.ativo AND public.fn_batalha_pode_jogar(p.id)), '[]'::JSONB);
END;
$function$;

/** O que o comando vê a mais: quem participa. Continua sem posição nenhuma. */
CREATE OR REPLACE FUNCTION public.fn_batalha_controle(p_partida UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  IF NOT public.fn_batalha_controla(p_partida) THEN
    RAISE EXCEPTION 'Sem acesso a esta batalha.' USING ERRCODE = '42501';
  END IF;
  RETURN public.fn_batalha_estado(p_partida) || jsonb_build_object(
    'pessoas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'foto', p.foto_url, 'setor', s.nome,
               'chances', (SELECT COUNT(*) FROM public.batalha_vezes v
                            WHERE v.partida_id = p_partida AND v.perfil_id = p.id AND v.estado <> 'removida')) ORDER BY p.nome)
        FROM public.batalha_participantes x
        JOIN public.perfis p ON p.id = x.perfil_id
        LEFT JOIN public.setores s ON s.id = p.setor_id
       WHERE x.partida_id = p_partida), '[]'::JSONB));
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_do_painel(p_painel UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_id UUID;
BEGIN
  SELECT id INTO v_id FROM public.batalha_partidas WHERE painel_id = p_painel AND estado = 'aberta';
  IF v_id IS NOT NULL THEN RETURN public.fn_batalha_controle(v_id); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tv_paineis tp WHERE tp.id = p_painel
                    AND public.fn_tv_alvo_no_meu_alcance(tp.setor_id, tp.equipe_id)) THEN
    RAISE EXCEPTION 'Sem acesso a este painel.' USING ERRCODE = '42501';
  END IF;
  RETURN NULL;
END;
$function$;

/**
 * Quem já bateu o valor e ainda não ganhou todas as chances a que tem direito.
 * É só recomendação: quem põe na fila é o líder. A fonte é o Analítico
 * (`analitico_recebimentos`), por dia de pagamento, em valor bruto.
 */
CREATE OR REPLACE FUNCTION public.fn_batalha_recomendados(p_partida UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_b public.batalha_partidas%ROWTYPE;
BEGIN
  IF NOT public.fn_batalha_controla(p_partida) THEN
    RAISE EXCEPTION 'Sem acesso a esta batalha.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_b FROM public.batalha_partidas WHERE id = p_partida;
  IF v_b.valor_minimo IS NULL THEN RETURN '[]'::JSONB; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object('id', y.id, 'nome', y.nome, 'foto', y.foto_url, 'recebido', y.recebido,
                                        'maior', y.maior, 'direito', y.direito, 'dadas', y.dadas)
                     ORDER BY y.recebido DESC)
      FROM (
        SELECT p.id, p.nome, p.foto_url, r.recebido, r.maior,
               CASE WHEN v_b.valor_modo = 'acumulado' THEN floor(r.recebido / v_b.valor_minimo)::INTEGER ELSE r.acima::INTEGER END AS direito,
               (SELECT COUNT(*)::INTEGER FROM public.batalha_vezes v
                 WHERE v.partida_id = p_partida AND v.perfil_id = p.id AND v.por_valor AND v.estado <> 'removida') AS dadas
          FROM public.batalha_participantes x
          JOIN public.perfis p ON p.id = x.perfil_id
          JOIN LATERAL (
            SELECT SUM(a.valor_recebido) AS recebido, MAX(a.valor_recebido) AS maior,
                   COUNT(*) FILTER (WHERE a.valor_recebido >= v_b.valor_minimo) AS acima
              FROM public.analitico_recebimentos a
             WHERE a.operador_id = p.id AND a.data_pagamento >= v_b.valor_desde) r ON TRUE
         WHERE x.partida_id = p_partida AND r.recebido IS NOT NULL) y
     WHERE y.direito > y.dadas), '[]'::JSONB);
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_criar(p_painel UUID, p_config JSONB, p_participantes UUID[])
RETURNS UUID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_tp     public.tv_paineis%ROWTYPE;
  v_id     UUID;
  v_frota  SMALLINT[];
  v_casas  INTEGER;
  v_total  INTEGER;
  v_bombas INTEGER := COALESCE((p_config->>'bombas')::INTEGER, 0);
  v_item   JSONB;
BEGIN
  SELECT * INTO v_tp FROM public.tv_paineis WHERE id = p_painel;
  IF v_tp.id IS NULL OR NOT public.fn_tv_alvo_no_meu_alcance(v_tp.setor_id, v_tp.equipe_id) THEN
    RAISE EXCEPTION 'Sem acesso a este painel.' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(cardinality(p_participantes), 0) = 0 THEN RAISE EXCEPTION 'Escolha quem vai participar.'; END IF;
  IF cardinality(p_participantes) > 300 THEN RAISE EXCEPTION 'Até 300 participantes por batalha.'; END IF;
  IF EXISTS (SELECT 1 FROM public.batalha_partidas WHERE painel_id = p_painel AND estado = 'aberta') THEN
    RAISE EXCEPTION 'Já tem uma batalha aberta nesta TV. Encerre antes de abrir outra.';
  END IF;

  SELECT array_agg(v::SMALLINT ORDER BY i) INTO v_frota FROM jsonb_array_elements_text(p_config->'frota') WITH ORDINALITY AS f(v, i);
  IF cardinality(v_frota) IS DISTINCT FROM 4 OR 0 > ANY (v_frota) OR 30 < ANY (v_frota) THEN
    RAISE EXCEPTION 'Frota inválida.';
  END IF;
  v_casas := v_frota[1] + v_frota[2] * 2 + v_frota[3] * 3 + v_frota[4] * 4;
  v_total := (p_config->>'linhas')::INTEGER * (p_config->>'colunas')::INTEGER;
  IF v_casas = 0 THEN RAISE EXCEPTION 'Coloque pelo menos um barco.'; END IF;
  IF v_casas > v_total * 0.28 OR v_casas + v_bombas > v_total * 0.5 THEN
    RAISE EXCEPTION 'É barco demais para esse mar. Diminua a frota ou aumente o tabuleiro.';
  END IF;

  INSERT INTO public.batalha_partidas (empresa_id, painel_id, criada_por, nome, linhas, colunas, frota, bombas, bomba_efeito,
                                       regra_tiro, premio_modo, valor_minimo, valor_modo, valor_desde, som_na_tv)
  VALUES (v_tp.empresa_id, p_painel, auth.uid(), COALESCE(NULLIF(btrim(p_config->>'nome'), ''), 'Batalha Naval'),
          (p_config->>'linhas')::SMALLINT, (p_config->>'colunas')::SMALLINT, v_frota, v_bombas,
          COALESCE(p_config->>'bomba_efeito', 'vez'), COALESCE(p_config->>'regra_tiro', 'ate_afundar'),
          COALESCE(p_config->>'premio_modo', 'manual'), (p_config->>'valor_minimo')::NUMERIC,
          COALESCE(p_config->>'valor_modo', 'acumulado'),
          COALESCE((p_config->>'valor_desde')::DATE, (now() AT TIME ZONE 'America/Sao_Paulo')::DATE),
          COALESCE((p_config->>'som_na_tv')::BOOLEAN, TRUE))
  RETURNING id INTO v_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_config->'premios', '[]'::JSONB)) LOOP
    IF NULLIF(btrim(v_item->>'nome'), '') IS NOT NULL THEN
      INSERT INTO public.batalha_premios (partida_id, nivel, nome, restam)
      VALUES (v_id, (v_item->>'nivel')::SMALLINT, btrim(v_item->>'nome'), (v_item->>'quantidade')::SMALLINT);
    END IF;
  END LOOP;
  IF p_config->>'premio_modo' = 'sorteio' AND NOT EXISTS (SELECT 1 FROM public.batalha_premios WHERE partida_id = v_id) THEN
    RAISE EXCEPTION 'No sorteio, cadastre pelo menos um prêmio.';
  END IF;

  IF public.fn_batalha_por_pessoas(v_id, p_participantes) = 0 THEN
    RAISE EXCEPTION 'Nenhuma das pessoas escolhidas pode participar.';
  END IF;
  PERFORM public.fn_batalha_esconder(v_id);
  PERFORM public.fn_batalha_avisar(v_id, jsonb_build_object('tipo', 'partida'));
  RETURN v_id;
END;
$function$;

/** Embaralha: mar novo, tudo escondido de novo em lugares sorteados. Fila e histórico ficam. */
CREATE OR REPLACE FUNCTION public.fn_batalha_embaralhar(p_partida UUID)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  PERFORM public.fn_batalha_exigir(p_partida);
  PERFORM 1 FROM public.batalha_partidas WHERE id = p_partida FOR UPDATE;
  UPDATE public.batalha_partidas SET mar = mar + 1, mar_em = clock_timestamp() WHERE id = p_partida;
  PERFORM public.fn_batalha_esconder(p_partida);
  PERFORM public.fn_batalha_chamar(p_partida);
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'mar'));
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_incluir(p_partida UUID, p_pessoas UUID[])
RETURNS INTEGER
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_n INTEGER;
BEGIN
  PERFORM public.fn_batalha_exigir(p_partida);
  IF (SELECT COUNT(*) FROM public.batalha_participantes WHERE partida_id = p_partida) + COALESCE(cardinality(p_pessoas), 0) > 300 THEN
    RAISE EXCEPTION 'Até 300 participantes por batalha.';
  END IF;
  v_n := public.fn_batalha_por_pessoas(p_partida, p_pessoas);
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'partida'));
  RETURN v_n;
END;
$function$;

/** Tira da batalha quem não vai mais participar (e as chances que ainda esperavam). */
CREATE OR REPLACE FUNCTION public.fn_batalha_tirar(p_partida UUID, p_pessoa UUID)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  PERFORM public.fn_batalha_exigir(p_partida);
  PERFORM 1 FROM public.batalha_partidas WHERE id = p_partida FOR UPDATE;
  UPDATE public.batalha_vezes SET estado = 'removida', terminada_em = now()
   WHERE partida_id = p_partida AND perfil_id = p_pessoa AND estado IN ('esperando', 'jogando');
  DELETE FROM public.batalha_bandeiras WHERE partida_id = p_partida AND perfil_id = p_pessoa;
  DELETE FROM public.batalha_participantes WHERE partida_id = p_partida AND perfil_id = p_pessoa;
  PERFORM public.fn_batalha_chamar(p_partida);
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'partida'));
END;
$function$;

/** Dá chances: cada uma entra no fim da fila, na ordem escolhida. */
CREATE OR REPLACE FUNCTION public.fn_batalha_dar_chance(p_partida UUID, p_pessoas UUID[], p_motivo TEXT, p_por_valor BOOLEAN DEFAULT FALSE)
RETURNS INTEGER
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_base BIGINT;
  v_n    INTEGER;
BEGIN
  PERFORM public.fn_batalha_exigir(p_partida);
  PERFORM 1 FROM public.batalha_partidas WHERE id = p_partida FOR UPDATE;
  IF COALESCE(cardinality(p_pessoas), 0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Escolha de 1 a 100 pessoas por vez.';
  END IF;
  SELECT COALESCE(MAX(ordem), 0) INTO v_base FROM public.batalha_vezes WHERE partida_id = p_partida;
  INSERT INTO public.batalha_vezes (partida_id, perfil_id, motivo, por_valor, ordem, posta_por)
  SELECT p_partida, x.id, NULLIF(left(btrim(p_motivo), 80), ''), COALESCE(p_por_valor, FALSE), v_base + x.i * 10, auth.uid()
    FROM unnest(p_pessoas) WITH ORDINALITY AS x(id, i)
    JOIN public.batalha_participantes bp ON bp.partida_id = p_partida AND bp.perfil_id = x.id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n = 0 THEN RAISE EXCEPTION 'Essa pessoa não está na batalha.'; END IF;
  PERFORM public.fn_batalha_chamar(p_partida);
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'fila'));
  RETURN v_n;
END;
$function$;

/**
 * A fila na mão do líder. `primeiro`, `subir`, `descer`, `remover`: quem espera.
 * `adiar`: quem está na vez e ainda não atirou vai para o fim. `encerrar`: fecha
 * a vez de quem está jogando com o que ela já acertou.
 */
CREATE OR REPLACE FUNCTION public.fn_batalha_fila(p_vez UUID, p_acao TEXT)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_v       public.batalha_vezes%ROWTYPE;
  v_partida UUID;
  v_outra   UUID;
  v_ordem   BIGINT;
BEGIN
  SELECT partida_id INTO v_partida FROM public.batalha_vezes WHERE id = p_vez;
  IF v_partida IS NULL THEN RAISE EXCEPTION 'Essa chance não existe mais.'; END IF;
  PERFORM public.fn_batalha_exigir(v_partida);
  PERFORM 1 FROM public.batalha_partidas WHERE id = v_partida FOR UPDATE;
  SELECT * INTO v_v FROM public.batalha_vezes WHERE id = p_vez;

  IF p_acao IN ('adiar', 'encerrar') THEN
    IF v_v.estado <> 'jogando' THEN RAISE EXCEPTION 'Essa pessoa não está na vez.'; END IF;
    IF p_acao = 'encerrar' THEN
      PERFORM public.fn_batalha_fechar_vez(p_vez, 'lider');
    ELSE
      IF v_v.tiros > 0 THEN RAISE EXCEPTION 'Essa pessoa já atirou nesta vez. Encerre a vez em vez de adiar.'; END IF;
      UPDATE public.batalha_vezes SET estado = 'esperando', chamada_em = NULL,
             ordem = (SELECT MAX(ordem) + 10 FROM public.batalha_vezes WHERE partida_id = v_partida)
       WHERE id = p_vez;
    END IF;
    PERFORM public.fn_batalha_chamar(v_partida);
  ELSE
    IF v_v.estado <> 'esperando' THEN RAISE EXCEPTION 'Essa pessoa não está mais esperando.'; END IF;
    IF p_acao = 'remover' THEN
      UPDATE public.batalha_vezes SET estado = 'removida', terminada_em = now() WHERE id = p_vez;
    ELSIF p_acao = 'primeiro' THEN
      UPDATE public.batalha_vezes SET ordem = (SELECT MIN(ordem) - 10 FROM public.batalha_vezes
                                                WHERE partida_id = v_partida AND estado = 'esperando')
       WHERE id = p_vez;
    ELSIF p_acao = 'subir' THEN
      SELECT id, ordem INTO v_outra, v_ordem FROM public.batalha_vezes
       WHERE partida_id = v_partida AND estado = 'esperando' AND ordem < v_v.ordem ORDER BY ordem DESC LIMIT 1;
    ELSIF p_acao = 'descer' THEN
      SELECT id, ordem INTO v_outra, v_ordem FROM public.batalha_vezes
       WHERE partida_id = v_partida AND estado = 'esperando' AND ordem > v_v.ordem ORDER BY ordem LIMIT 1;
    ELSE
      RAISE EXCEPTION 'Ação inválida.';
    END IF;
    IF v_outra IS NOT NULL THEN
      UPDATE public.batalha_vezes SET ordem = CASE WHEN id = p_vez THEN v_ordem ELSE v_v.ordem END
       WHERE id IN (p_vez, v_outra);
    END IF;
  END IF;
  PERFORM public.fn_batalha_avisar(v_partida, jsonb_build_object('tipo', 'fila'));
END;
$function$;

/** Pausar, tirar/pôr na TV, som. O que vier nulo fica como está. */
CREATE OR REPLACE FUNCTION public.fn_batalha_ajustar(p_partida UUID, p_pausada BOOLEAN, p_na_tv BOOLEAN, p_som BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  PERFORM public.fn_batalha_exigir(p_partida);
  UPDATE public.batalha_partidas
     SET pausada = COALESCE(p_pausada, pausada), na_tv = COALESCE(p_na_tv, na_tv), som_na_tv = COALESCE(p_som, som_na_tv)
   WHERE id = p_partida;
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'partida'));
END;
$function$;

/** A pessoa escolheu o prêmio com a liderança: fica anotado na vez dela. */
CREATE OR REPLACE FUNCTION public.fn_batalha_anotar_premio(p_vez UUID, p_premio TEXT)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_v public.batalha_vezes%ROWTYPE;
BEGIN
  SELECT * INTO v_v FROM public.batalha_vezes WHERE id = p_vez;
  IF v_v.id IS NULL OR NOT public.fn_batalha_controla(v_v.partida_id) THEN
    RAISE EXCEPTION 'Sem acesso a esta batalha.' USING ERRCODE = '42501';
  END IF;
  IF v_v.estado <> 'feita' OR v_v.acertos = 0 THEN RAISE EXCEPTION 'Essa chance não tem prêmio.'; END IF;
  UPDATE public.batalha_vezes SET premio = NULLIF(left(btrim(p_premio), 80), '') WHERE id = p_vez;
  PERFORM public.fn_batalha_avisar(v_v.partida_id, jsonb_build_object('tipo', 'fila'));
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_encerrar(p_partida UUID)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  PERFORM public.fn_batalha_exigir(p_partida);
  UPDATE public.batalha_partidas SET estado = 'encerrada', encerrada_em = now() WHERE id = p_partida;
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'partida'));
END;
$function$;

-- ── 4. Quem participa ────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.fn_batalha_minhas()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT COALESCE(jsonb_agg(public.fn_batalha_estado(b.id) ORDER BY b.criada_em), '[]'::JSONB)
    FROM public.batalha_participantes x
    JOIN public.batalha_partidas b ON b.id = x.partida_id AND b.estado = 'aberta'
   WHERE x.perfil_id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_ver(p_partida UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT CASE WHEN EXISTS (SELECT 1 FROM public.batalha_participantes x WHERE x.partida_id = p_partida AND x.perfil_id = auth.uid())
                OR public.fn_batalha_controla(p_partida)
              THEN public.fn_batalha_estado(p_partida) END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_atirar(p_partida UUID, p_vez UUID, p_casa INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.batalha_vezes
                  WHERE id = p_vez AND partida_id = p_partida AND perfil_id = auth.uid() AND estado = 'jogando') THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Não é a sua vez.');
  END IF;
  RETURN public.fn_batalha_atirar_interno(p_partida, p_vez, p_casa);
END;
$function$;

/** A mira de quem está na vez: a TV e os outros veem para onde ela aponta. Não grava nada. */
CREATE OR REPLACE FUNCTION public.fn_batalha_mirar(p_partida UUID, p_casa INTEGER)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.batalha_vezes WHERE partida_id = p_partida AND perfil_id = auth.uid() AND estado = 'jogando') THEN
    PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'mira', 'casa', p_casa));
  END IF;
END;
$function$;

/** Põe ou tira a minha bandeirinha. Até 3 por pessoa em cada mar. */
CREATE OR REPLACE FUNCTION public.fn_batalha_bandeira(p_partida UUID, p_casa INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_b public.batalha_partidas%ROWTYPE;
BEGIN
  -- Trava a MINHA linha: dois cliques juntos não passam do limite.
  PERFORM 1 FROM public.batalha_participantes WHERE partida_id = p_partida AND perfil_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'motivo', 'Você não está nesta batalha.'); END IF;
  SELECT * INTO v_b FROM public.batalha_partidas WHERE id = p_partida AND estado = 'aberta';
  IF v_b.id IS NULL OR p_casa IS NULL OR p_casa < 0 OR p_casa >= v_b.linhas * v_b.colunas THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Não deu para marcar aqui.');
  END IF;
  DELETE FROM public.batalha_bandeiras WHERE partida_id = p_partida AND mar = v_b.mar AND perfil_id = auth.uid() AND casa = p_casa;
  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM public.batalha_tiros WHERE partida_id = p_partida AND mar = v_b.mar AND casa = p_casa) THEN
      RETURN jsonb_build_object('ok', false, 'motivo', 'Esse quadradinho já foi.');
    END IF;
    IF (SELECT COUNT(*) FROM public.batalha_bandeiras f
         WHERE f.partida_id = p_partida AND f.mar = v_b.mar AND f.perfil_id = auth.uid()
           AND NOT EXISTS (SELECT 1 FROM public.batalha_tiros t WHERE t.partida_id = p_partida AND t.mar = v_b.mar AND t.casa = f.casa)) >= 3 THEN
      RETURN jsonb_build_object('ok', false, 'motivo', 'Você já usou as 3 bandeirinhas. Clique numa delas para tirar.');
    END IF;
    INSERT INTO public.batalha_bandeiras (partida_id, mar, perfil_id, casa) VALUES (p_partida, v_b.mar, auth.uid(), p_casa);
  END IF;
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'bandeira'));
  RETURN jsonb_build_object('ok', true);
END;
$function$;

/** A hora do banco, para as telas acertarem o relógio. */
CREATE OR REPLACE FUNCTION public.fn_batalha_hora()
RETURNS TIMESTAMPTZ
LANGUAGE sql
VOLATILE
SET search_path TO public, pg_temp
AS $function$ SELECT clock_timestamp(); $function$;

-- ── 5. A TV (sem login, pelo token) ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.fn_tv_batalha_partida(p_token TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT b.id
    FROM public.tv_conexoes c
    JOIN public.batalha_partidas b ON b.painel_id = c.painel_id AND b.estado = 'aberta' AND b.na_tv
   WHERE p_token ~ '^[0-9a-f]{64}$' AND c.segredo_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$function$;

CREATE OR REPLACE FUNCTION public.fn_tv_batalha(p_token TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT public.fn_batalha_estado(public.fn_tv_batalha_partida(p_token));
$function$;

/** O mouse da TV: atira por quem está na vez. A chave é o token desta TV pareada. */
CREATE OR REPLACE FUNCTION public.fn_tv_batalha_atirar(p_token TEXT, p_vez UUID, p_casa INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_id UUID;
BEGIN
  v_id := public.fn_tv_batalha_partida(p_token);
  IF v_id IS NULL THEN RETURN jsonb_build_object('ok', false, 'motivo', 'Esta TV não está na batalha.'); END IF;
  RETURN public.fn_batalha_atirar_interno(v_id, p_vez, p_casa);
END;
$function$;

-- ── 6. Grants ────────────────────────────────────────────────────────────────

REVOKE ALL ON FUNCTION
  public.fn_batalha_candidatos(UUID), public.fn_batalha_do_painel(UUID), public.fn_batalha_controle(UUID),
  public.fn_batalha_recomendados(UUID), public.fn_batalha_criar(UUID, JSONB, UUID[]), public.fn_batalha_embaralhar(UUID),
  public.fn_batalha_incluir(UUID, UUID[]), public.fn_batalha_tirar(UUID, UUID),
  public.fn_batalha_dar_chance(UUID, UUID[], TEXT, BOOLEAN), public.fn_batalha_fila(UUID, TEXT),
  public.fn_batalha_ajustar(UUID, BOOLEAN, BOOLEAN, BOOLEAN), public.fn_batalha_anotar_premio(UUID, TEXT),
  public.fn_batalha_encerrar(UUID), public.fn_batalha_minhas(), public.fn_batalha_ver(UUID),
  public.fn_batalha_atirar(UUID, UUID, INTEGER), public.fn_batalha_mirar(UUID, INTEGER),
  public.fn_batalha_bandeira(UUID, INTEGER), public.fn_tv_batalha_partida(TEXT), public.fn_tv_batalha(TEXT),
  public.fn_tv_batalha_atirar(TEXT, UUID, INTEGER), public.fn_batalha_hora()
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.fn_batalha_candidatos(UUID), public.fn_batalha_do_painel(UUID), public.fn_batalha_controle(UUID),
  public.fn_batalha_recomendados(UUID), public.fn_batalha_criar(UUID, JSONB, UUID[]), public.fn_batalha_embaralhar(UUID),
  public.fn_batalha_incluir(UUID, UUID[]), public.fn_batalha_tirar(UUID, UUID),
  public.fn_batalha_dar_chance(UUID, UUID[], TEXT, BOOLEAN), public.fn_batalha_fila(UUID, TEXT),
  public.fn_batalha_ajustar(UUID, BOOLEAN, BOOLEAN, BOOLEAN), public.fn_batalha_anotar_premio(UUID, TEXT),
  public.fn_batalha_encerrar(UUID), public.fn_batalha_minhas(), public.fn_batalha_ver(UUID),
  public.fn_batalha_atirar(UUID, UUID, INTEGER), public.fn_batalha_mirar(UUID, INTEGER),
  public.fn_batalha_bandeira(UUID, INTEGER)
  TO authenticated;

GRANT EXECUTE ON FUNCTION public.fn_batalha_hora(), public.fn_tv_batalha(TEXT), public.fn_tv_batalha_atirar(TEXT, UUID, INTEGER) TO anon, authenticated;

-- ── 7. Quem ouve o canal da batalha ──────────────────────────────────────────

/** `batalha:<partida>`: quem participa dela, ou quem comanda. Conferido uma vez, na entrada. */
CREATE OR REPLACE FUNCTION public.fn_batalha_posso_ouvir(p_topico TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_id UUID;
BEGIN
  IF p_topico IS NULL OR p_topico !~ '^batalha:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN FALSE;
  END IF;
  v_id := substr(p_topico, 9)::UUID;
  RETURN EXISTS (SELECT 1 FROM public.batalha_participantes x WHERE x.partida_id = v_id AND x.perfil_id = auth.uid())
      OR public.fn_batalha_controla(v_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_batalha_posso_ouvir(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_batalha_posso_ouvir(TEXT) TO authenticated;

DROP POLICY IF EXISTS batalha_sinal_receber ON realtime.messages;
CREATE POLICY batalha_sinal_receber ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    extension = 'broadcast'
    AND (SELECT realtime.topic()) LIKE 'batalha:%'
    AND (SELECT public.fn_batalha_posso_ouvir((SELECT realtime.topic())))
  );

COMMIT;
