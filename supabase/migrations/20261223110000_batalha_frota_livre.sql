-- ============================================================================
-- Batalha Naval: quantos barcos a liderança quiser
-- 23/12/2026 · pedido da liderança, pelo Cleber
-- ============================================================================
--
-- A frota podia ocupar no máximo 28% do mar, e barco nunca encostava em barco.
-- Com isso a chance de acertar ficava perto de 23% e os prêmios não saíam. Agora
-- o único limite é caber no tabuleiro (barcos + bombas <= quadradinhos).
--
-- Até 28% do mar nada muda: continua com água em volta de cada barco. Acima
-- disso os barcos podem encostar.
--
-- Só troca o corpo de duas funções (mesma assinatura, mesmos grants). Nenhuma
-- linha de tabela muda, e a batalha que estiver aberta segue como está.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';

/** Esconde a frota, o tesouro (se houver) e as bombas num mar novo. */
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
  v_folga   INTEGER;     -- quantas casas de água em volta de cada barco
  v_tentativas INTEGER;
BEGIN
  SELECT * INTO v_p FROM public.batalha_partidas WHERE id = p_partida;
  v_total := v_p.linhas * v_p.colunas;
  -- Mar com água sobrando: barco não encosta em barco. Mar cheio: pode encostar, senão não cabe.
  v_folga := CASE WHEN v_p.frota[1] + v_p.frota[2] * 2 + v_p.frota[3] * 3 + v_p.frota[4] * 4 + v_p.especial::INTEGER <= v_total * 0.28 THEN 1 ELSE 0 END;
  v_tentativas := CASE WHEN v_folga = 1 THEN 80 ELSE 12 END;

  FOR tentativa IN 1..v_tentativas LOOP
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
              -- Mar cheio e a sorte já travou 4 vezes: barcos deitados, um atrás do outro, em linhas sorteadas.
              v_cabe := v_folga = 1 OR tentativa <= 4 OR (em_pe = 0 AND (c = 0 OR NOT v_livre[v_casa]));
              FOR k IN 0..t - 1 LOOP
                EXIT WHEN NOT v_cabe;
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
          FOR dl IN -v_folga..v_folga LOOP
            FOR dc IN -v_folga..v_folga LOOP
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
  RAISE EXCEPTION 'Não coube tudo no mar. Troque um barco grande por barquinhos, ou aumente o tabuleiro.';
END;
$function$;

/** Abre a batalha. O limite da frota é caber no tabuleiro. */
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
  IF cardinality(v_frota) IS DISTINCT FROM 4 OR 0 > ANY (v_frota) OR 240 < ANY (v_frota) THEN
    RAISE EXCEPTION 'Frota inválida.';
  END IF;
  v_casas := v_frota[1] + v_frota[2] * 2 + v_frota[3] * 3 + v_frota[4] * 4 + v_tesouro::INTEGER;
  v_total := (p_config->>'linhas')::INTEGER * (p_config->>'colunas')::INTEGER;
  IF v_casas = 0 THEN RAISE EXCEPTION 'Coloque pelo menos um barco.'; END IF;
  IF v_casas + v_bombas > v_total THEN
    RAISE EXCEPTION 'Não cabe: tem mais barco e bomba do que quadradinho. Diminua a frota ou aumente o tabuleiro.';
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

COMMIT;
