-- ============================================================================
-- Batalha Naval: o barco do tesouro e a batalha só na TV
-- 21/12/2026 · pedido do Cleber
-- ============================================================================
--
-- ## O barco do tesouro
--
-- Um barco especial, de um lugar só, que vale o prêmio maior. Quem acha ganha
-- `premio_especial` (sem roleta) e a vez acaba ali: assim uma bomba depois não
-- tira o prêmio. Achado, ele só volta num mar novo se a liderança pedir.
--
-- Continua valendo a regra do segredo: a tela sabe SE há tesouro neste mar, nunca
-- onde. O `acerto` que afunda é que conta que era ele.
--
-- ## Só na TV
--
-- `so_na_tv`: ninguém atira, mira nem marca bandeirinha pelo próprio gestão; o
-- gestão só avisa a pessoa quando chega a vez dela. Quem recusa é o banco. Com a
-- batalha fora da TV (`na_tv` desligado) a trava não vale, senão ninguém jogaria.
--
-- Todas as mudanças são novas colunas com valor padrão: a batalha que estiver
-- aberta segue como está.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';

ALTER TABLE public.batalha_partidas
  ADD COLUMN IF NOT EXISTS especial        BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS premio_especial TEXT CHECK (char_length(premio_especial) <= 80),
  ADD COLUMN IF NOT EXISTS so_na_tv        BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.batalha_segredo ADD COLUMN IF NOT EXISTS especial BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.batalha_vezes   ADD COLUMN IF NOT EXISTS especial BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.batalha_partidas.especial IS 'Esconder o barco do tesouro no próximo mar. Desliga sozinho quando alguém acha.';

/** Esconde a frota, o tesouro (se houver) e as bombas num mar novo. O resto é como na 20261217160000. */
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
      -- O tesouro é o último barco de um lugar.
      FOR q IN 1..v_p.frota[t] + (CASE WHEN t = 1 AND v_p.especial THEN 1 ELSE 0 END) LOOP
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
        INSERT INTO public.batalha_segredo (partida_id, item, tipo, casas, especial) VALUES (p_partida, v_item, 'barco', v_casas, q > v_p.frota[t]);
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

/** A frota inteira deste mar já afundou? Conta o que foi escondido de verdade, com o tesouro. */
CREATE OR REPLACE FUNCTION public.fn_batalha_mar_limpo(p_partida UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT (SELECT COUNT(*) FROM public.batalha_segredo s WHERE s.partida_id = b.id AND s.tipo = 'barco')
       = (SELECT COUNT(*) FROM public.batalha_tiros t WHERE t.partida_id = b.id AND t.mar = b.mar AND t.resultado = 'afundou')
    FROM public.batalha_partidas b WHERE b.id = p_partida;
$function$;

/** Fecha a vez. O tesouro dá o prêmio maior, direto; o resto segue o modo da batalha. */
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
  v_maior   TEXT;
  v_ids     UUID[];
  v_qual    INTEGER;
  v_premio  TEXT;
  v_nivel   SMALLINT;
BEGIN
  SELECT * INTO v_v FROM public.batalha_vezes WHERE id = p_vez;
  SELECT premio_modo, premio_especial INTO v_modo, v_maior FROM public.batalha_partidas WHERE id = v_v.partida_id;
  IF v_v.especial THEN
    v_premio := v_maior;
  ELSIF v_modo = 'sorteio' AND v_v.acertos > 0 THEN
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
 * Tudo o que se pode ver. `tesouro`: há (ou havia) um barco do tesouro neste mar;
 * onde ele está só aparece em `afundados`, depois de achado.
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
      'som_na_tv', b.som_na_tv, 'na_tv', b.na_tv, 'so_na_tv', b.so_na_tv,
      'tv', (SELECT tp.nome FROM public.tv_paineis tp WHERE tp.id = b.painel_id), 'premio_especial', b.premio_especial,
      'tesouro', EXISTS (SELECT 1 FROM public.batalha_segredo s WHERE s.partida_id = b.id AND s.especial),
      'pausada', b.pausada, 'mar', b.mar, 'mar_em', b.mar_em, 'estado', b.estado, 'criada_em', b.criada_em,
      'mar_limpo', public.fn_batalha_mar_limpo(b.id),
      'participantes', (SELECT COUNT(*) FROM public.batalha_participantes x WHERE x.partida_id = b.id)),
    'tiros', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('n', t.n, 'casa', t.casa, 'r', t.resultado, 'vez', t.vez_id, 'em', t.em) ORDER BY t.n)
        FROM public.batalha_tiros t WHERE t.partida_id = b.id AND t.mar = b.mar), '[]'::JSONB),
    'afundados', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('n', t.n, 'casas', s.casas, 'especial', s.especial) ORDER BY t.n)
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
                                  'nivel', v.premio_nivel, 'especial', v.especial, 'em', v.terminada_em, 'chamada', v.chamada_em) AS x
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

/** O tiro. Achou o tesouro: ganha o prêmio maior e a vez acaba, qualquer que seja a regra. */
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
     SET tiros = tiros + 1, especial = COALESCE(v_s.especial, FALSE),
         acertos = CASE WHEN v_r IN ('acerto', 'afundou') THEN acertos + 1
                        WHEN v_r = 'bomba' AND v_b.bomba_efeito = 'acertos' THEN 0
                        ELSE acertos END
   WHERE id = p_vez;

  IF v_s.especial THEN
    UPDATE public.batalha_partidas SET especial = FALSE WHERE id = p_partida;
  END IF;

  v_fim := v_r IN ('agua', 'bomba')
        OR COALESCE(v_s.especial, FALSE)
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
  v_tesouro BOOLEAN := COALESCE((p_config->>'especial')::BOOLEAN, FALSE);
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
  v_casas := v_frota[1] + v_frota[2] * 2 + v_frota[3] * 3 + v_frota[4] * 4 + v_tesouro::INTEGER;
  v_total := (p_config->>'linhas')::INTEGER * (p_config->>'colunas')::INTEGER;
  IF v_casas = 0 THEN RAISE EXCEPTION 'Coloque pelo menos um barco.'; END IF;
  IF v_casas > v_total * 0.28 OR v_casas + v_bombas > v_total * 0.5 THEN
    RAISE EXCEPTION 'É barco demais para esse mar. Diminua a frota ou aumente o tabuleiro.';
  END IF;

  INSERT INTO public.batalha_partidas (empresa_id, painel_id, criada_por, nome, linhas, colunas, frota, bombas, bomba_efeito,
                                       regra_tiro, premio_modo, valor_minimo, valor_modo, valor_desde, som_na_tv,
                                       especial, premio_especial, so_na_tv)
  VALUES (v_tp.empresa_id, p_painel, auth.uid(), COALESCE(NULLIF(btrim(p_config->>'nome'), ''), 'Batalha Naval'),
          (p_config->>'linhas')::SMALLINT, (p_config->>'colunas')::SMALLINT, v_frota, v_bombas,
          COALESCE(p_config->>'bomba_efeito', 'vez'), COALESCE(p_config->>'regra_tiro', 'ate_afundar'),
          COALESCE(p_config->>'premio_modo', 'manual'), (p_config->>'valor_minimo')::NUMERIC,
          COALESCE(p_config->>'valor_modo', 'acumulado'),
          COALESCE((p_config->>'valor_desde')::DATE, (now() AT TIME ZONE 'America/Sao_Paulo')::DATE),
          COALESCE((p_config->>'som_na_tv')::BOOLEAN, TRUE),
          v_tesouro, CASE WHEN v_tesouro THEN NULLIF(left(btrim(p_config->>'premio_especial'), 80), '') END,
          COALESCE((p_config->>'so_na_tv')::BOOLEAN, FALSE))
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

-- Assinatura nova: sai a antiga, senão o PostgREST fica entre duas. Quem chamar com
-- os argumentos de antes (tela ainda não atualizada) cai nos valores padrão.
DROP FUNCTION IF EXISTS public.fn_batalha_embaralhar(UUID);
/** Mar novo. `p_especial` nulo: fica como estava (tesouro achado não volta sozinho). */
CREATE OR REPLACE FUNCTION public.fn_batalha_embaralhar(p_partida UUID, p_especial BOOLEAN DEFAULT NULL, p_premio_especial TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  PERFORM public.fn_batalha_exigir(p_partida);
  PERFORM 1 FROM public.batalha_partidas WHERE id = p_partida FOR UPDATE;
  UPDATE public.batalha_partidas
     SET mar = mar + 1, mar_em = clock_timestamp(), especial = COALESCE(p_especial, especial),
         premio_especial = CASE WHEN p_especial THEN NULLIF(left(btrim(p_premio_especial), 80), '') ELSE premio_especial END
   WHERE id = p_partida;
  PERFORM public.fn_batalha_esconder(p_partida);
  PERFORM public.fn_batalha_chamar(p_partida);
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'mar'));
END;
$function$;

DROP FUNCTION IF EXISTS public.fn_batalha_ajustar(UUID, BOOLEAN, BOOLEAN, BOOLEAN);
/** Pausar, tirar/pôr na TV, som, jogar só na TV. O que vier nulo fica como está. */
CREATE OR REPLACE FUNCTION public.fn_batalha_ajustar(p_partida UUID, p_pausada BOOLEAN, p_na_tv BOOLEAN, p_som BOOLEAN, p_so_na_tv BOOLEAN DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  PERFORM public.fn_batalha_exigir(p_partida);
  UPDATE public.batalha_partidas
     SET pausada = COALESCE(p_pausada, pausada), na_tv = COALESCE(p_na_tv, na_tv), som_na_tv = COALESCE(p_som, som_na_tv),
         so_na_tv = COALESCE(p_so_na_tv, so_na_tv)
   WHERE id = p_partida;
  PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'partida'));
END;
$function$;

/** Nesta batalha só se joga na TV? */
CREATE OR REPLACE FUNCTION public.fn_batalha_so_na_tv(p_partida UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  SELECT COALESCE((SELECT b.so_na_tv AND b.na_tv FROM public.batalha_partidas b WHERE b.id = p_partida), FALSE);
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_atirar(p_partida UUID, p_vez UUID, p_casa INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  IF public.fn_batalha_so_na_tv(p_partida) THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Nesta batalha se joga na TV.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.batalha_vezes
                  WHERE id = p_vez AND partida_id = p_partida AND perfil_id = auth.uid() AND estado = 'jogando') THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Não é a sua vez.');
  END IF;
  RETURN public.fn_batalha_atirar_interno(p_partida, p_vez, p_casa);
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_batalha_mirar(p_partida UUID, p_casa INTEGER)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
BEGIN
  IF NOT public.fn_batalha_so_na_tv(p_partida) AND EXISTS (SELECT 1 FROM public.batalha_vezes WHERE partida_id = p_partida AND perfil_id = auth.uid() AND estado = 'jogando') THEN
    PERFORM public.fn_batalha_avisar(p_partida, jsonb_build_object('tipo', 'mira', 'casa', p_casa));
  END IF;
END;
$function$;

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
  IF public.fn_batalha_so_na_tv(p_partida) THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'Nesta batalha se joga na TV.');
  END IF;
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

-- Função recriada nasce aberta para todo mundo neste banco: fecha de novo.
REVOKE ALL ON FUNCTION public.fn_batalha_embaralhar(UUID, BOOLEAN, TEXT), public.fn_batalha_ajustar(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN),
  public.fn_batalha_so_na_tv(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_batalha_embaralhar(UUID, BOOLEAN, TEXT), public.fn_batalha_ajustar(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) TO authenticated;

COMMIT;
