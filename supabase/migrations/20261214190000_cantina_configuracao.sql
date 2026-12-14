-- ============================================================================
-- 20261214190000_cantina_configuracao.sql
--
-- Cantina, fase 3 (pedido do Cleber, 14/12/2026): a própria cantina configura
-- tudo pelo gestão, sem ninguém do TI no meio, e a aba de pedir só aparece para
-- a operação quando o Cleber LIBERAR.
--
-- Depende de 20261022153000_cantina.sql (fases 1 e 2), já aplicada.
--
-- ## O que este arquivo faz
--
--   1. Trava de liberação: `fn_cantina_liberada()` devolve FALSE. Enquanto for
--      falso, só o super_admin consegue fazer pedido (para testar) — gatilho
--      BEFORE INSERT em `cantina_pedidos`. O front tem o espelho em
--      `lib/cantinaLiberacao.ts` (CANTINA_LIBERADA). Liberar = os DOIS lados
--      viram TRUE juntos, como no Banco de Horas (20261118200000).
--   2. Configuração pela tela (`cantina_painel`):
--        fn_cantina_config_ler        tudo, inclusive itens desativados
--        fn_cantina_config_salvar     funcionamento e aviso (só as chaves enviadas)
--        fn_cantina_item_salvar       cria ou altera um item
--        fn_cantina_item_excluir      tira o item do cardápio de vez
--        fn_cantina_itens_ordenar     a ordem do cardápio
--   3. Balde `cantina` (público, só imagem, 5 MB) para as fotos dos itens.
--      Quem tem `cantina_painel` envia, troca e apaga. `foto_url` guarda o
--      CAMINHO dentro do balde, não a URL inteira: trocar o endereço do
--      servidor (como na virada de 14/12) não quebra foto nenhuma.
--
-- Pedido antigo não muda: o item do pedido é retrato (nome e preço), e excluir
-- um item só solta o vínculo (`item_id` vira NULL, ON DELETE SET NULL).
--
-- Reexecutável. Nenhuma linha existente muda.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '120s';

-- ============================================================================
-- 1. Trava de liberação
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fn_cantina_liberada()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$ SELECT FALSE $function$;

COMMENT ON FUNCTION public.fn_cantina_liberada() IS
  'Interruptor da cantina para a operacao. FALSE = so o super_admin pede (teste). '
  'Liberar junto com CANTINA_LIBERADA em src/lib/cantinaLiberacao.ts. Ver 20261214190000.';

REVOKE ALL ON FUNCTION public.fn_cantina_liberada() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_cantina_liberada() TO authenticated;

CREATE OR REPLACE FUNCTION public.fn_cantina_trava_liberacao()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.fn_cantina_liberada() AND NOT COALESCE((SELECT public.fn_user_is_super_admin()), FALSE) THEN
    RAISE EXCEPTION 'A cantina ainda não foi liberada para pedidos.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_cantina_trava_liberacao() FROM PUBLIC, anon, authenticated;

-- Fora do prefixo `trg_cantina_`: a verificação de 20261022153000 conta esses.
DROP TRIGGER IF EXISTS cantina_pedidos_trava_liberacao ON public.cantina_pedidos;
CREATE TRIGGER cantina_pedidos_trava_liberacao
  BEFORE INSERT ON public.cantina_pedidos
  FOR EACH ROW EXECUTE FUNCTION public.fn_cantina_trava_liberacao();

-- ============================================================================
-- 2. Configuração pela tela
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fn_cantina_exigir_painel()
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT (SELECT public.fn_user_tem('cantina_painel')) THEN
    RAISE EXCEPTION 'Sem acesso à configuração da cantina.' USING ERRCODE = '42501';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_cantina_exigir_painel() FROM PUBLIC, anon, authenticated;

-- Um item como a tela de configuração lê (com ativo, ordem e quantos pedidos).
CREATE OR REPLACE FUNCTION public.fn_cantina_item_json(p_item public.cantina_itens)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'id', p_item.id, 'codigo', p_item.codigo, 'nome', p_item.nome, 'descricao', p_item.descricao,
    'ingredientes', to_jsonb(p_item.ingredientes), 'preco', p_item.preco, 'foto_url', p_item.foto_url,
    'categoria', p_item.categoria, 'opcoes', to_jsonb(p_item.opcoes),
    'pedido_de',  to_char(p_item.pedido_de,  'HH24:MI'),
    'pedido_ate', to_char(p_item.pedido_ate, 'HH24:MI'),
    'ordem', p_item.ordem, 'ativo', p_item.ativo,
    'vezes_pedido', (SELECT COUNT(*) FROM public.cantina_pedido_itens pi WHERE pi.item_id = p_item.id));
$function$;

REVOKE ALL ON FUNCTION public.fn_cantina_item_json(public.cantina_itens) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_cantina_config_ler()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_cfg public.cantina_config;
BEGIN
  PERFORM public.fn_cantina_exigir_painel();

  SELECT * INTO v_cfg FROM public.cantina_config WHERE id;

  RETURN jsonb_build_object(
    'agora', public.fn_cantina_agora(),
    'liberada', public.fn_cantina_liberada(),
    'config', jsonb_build_object(
      'aberta',           COALESCE(v_cfg.aberta, FALSE),
      'aviso_titulo',     v_cfg.aviso_titulo,
      'aviso_texto',      v_cfg.aviso_texto,
      'preparo_min',      COALESCE(v_cfg.preparo_min, 15),
      'cancelamento_min', COALESCE(v_cfg.cancelamento_min, 15),
      'faixa_min',        COALESCE(v_cfg.faixa_min, 15),
      'abre_as',          to_char(COALESCE(v_cfg.abre_as, '07:00'::TIME), 'HH24:MI'),
      'fecha_as',         to_char(COALESCE(v_cfg.fecha_as, '17:00'::TIME), 'HH24:MI'),
      'atualizado_em',    v_cfg.atualizado_em),
    'itens', COALESCE((
      SELECT jsonb_agg(public.fn_cantina_item_json(i) ORDER BY i.ordem, i.codigo)
        FROM public.cantina_itens i), '[]'::JSONB));
END;
$function$;

-- Salva o funcionamento. Só muda o que vier no JSON: o botão «recebendo
-- pedidos» do painel manda só `aberta`, a tela de configuração manda tudo.
CREATE OR REPLACE FUNCTION public.fn_cantina_config_salvar(p JSONB)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_cfg public.cantina_config;
BEGIN
  PERFORM public.fn_cantina_exigir_painel();

  IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Configuração inválida.';
  END IF;

  INSERT INTO public.cantina_config (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;
  SELECT * INTO v_cfg FROM public.cantina_config WHERE id FOR UPDATE;

  BEGIN
    IF p ? 'aberta'           THEN v_cfg.aberta           := (p ->> 'aberta')::BOOLEAN; END IF;
    IF p ? 'aviso_titulo'     THEN v_cfg.aviso_titulo     := NULLIF(btrim(p ->> 'aviso_titulo'), ''); END IF;
    IF p ? 'aviso_texto'      THEN v_cfg.aviso_texto      := NULLIF(btrim(p ->> 'aviso_texto'), ''); END IF;
    IF p ? 'preparo_min'      THEN v_cfg.preparo_min      := (p ->> 'preparo_min')::SMALLINT; END IF;
    IF p ? 'cancelamento_min' THEN v_cfg.cancelamento_min := (p ->> 'cancelamento_min')::SMALLINT; END IF;
    IF p ? 'faixa_min'        THEN v_cfg.faixa_min        := (p ->> 'faixa_min')::SMALLINT; END IF;
    IF p ? 'abre_as'          THEN v_cfg.abre_as          := (p ->> 'abre_as')::TIME; END IF;
    IF p ? 'fecha_as'         THEN v_cfg.fecha_as         := (p ->> 'fecha_as')::TIME; END IF;
  EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format
             OR datetime_field_overflow OR numeric_value_out_of_range THEN
    RAISE EXCEPTION 'Algum valor da configuração está em formato inválido.';
  END;

  IF v_cfg.abre_as >= v_cfg.fecha_as THEN
    RAISE EXCEPTION 'O horário de abrir precisa ser antes do de fechar.';
  END IF;
  IF v_cfg.preparo_min NOT BETWEEN 0 AND 240 OR v_cfg.cancelamento_min NOT BETWEEN 0 AND 240 THEN
    RAISE EXCEPTION 'Preparo e cancelamento vão de 0 a 240 minutos.';
  END IF;
  IF v_cfg.faixa_min NOT IN (5, 10, 15, 20, 30, 60) THEN
    RAISE EXCEPTION 'As faixas de retirada podem ser de 5, 10, 15, 20, 30 ou 60 minutos.';
  END IF;
  IF char_length(COALESCE(v_cfg.aviso_titulo, '')) > 80 OR char_length(COALESCE(v_cfg.aviso_texto, '')) > 400 THEN
    RAISE EXCEPTION 'O aviso passou do tamanho (título 80, texto 400 letras).';
  END IF;

  UPDATE public.cantina_config
     SET aberta = v_cfg.aberta, aviso_titulo = v_cfg.aviso_titulo, aviso_texto = v_cfg.aviso_texto,
         preparo_min = v_cfg.preparo_min, cancelamento_min = v_cfg.cancelamento_min,
         faixa_min = v_cfg.faixa_min, abre_as = v_cfg.abre_as, fecha_as = v_cfg.fecha_as,
         atualizado_em = NOW()
   WHERE id;

  RETURN public.fn_cantina_config_ler() -> 'config';
END;
$function$;

-- Limpa uma lista de textos: sem vazios, sem repetidos, na ordem dada.
CREATE OR REPLACE FUNCTION public.fn_cantina_lista_limpa(p JSONB, p_max_itens INTEGER, p_max_letras INTEGER)
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  -- Repetido sem olhar maiúscula: «Chocolate» e «chocolate» são o mesmo
  -- sabor, e fica a grafia que veio primeiro.
  SELECT COALESCE(array_agg(v ORDER BY primeira), '{}')
    FROM (
      SELECT (array_agg(left(btrim(e), p_max_letras) ORDER BY n))[1] AS v, MIN(n) AS primeira
        FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p) = 'array' THEN p ELSE '[]'::JSONB END)
             WITH ORDINALITY AS t(e, n)
       WHERE btrim(e) <> ''
       GROUP BY lower(left(btrim(e), p_max_letras))
       ORDER BY MIN(n)
       LIMIT p_max_itens) x;
$function$;

REVOKE ALL ON FUNCTION public.fn_cantina_lista_limpa(JSONB, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;

-- Cria (sem `id`) ou altera (com `id`) um item. Devolve o item.
--   { id?, codigo?, nome, descricao?, ingredientes?: [], preco, foto_url?,
--     categoria, ativo?, pedido_de?, pedido_ate?, opcoes?: [] }
CREATE OR REPLACE FUNCTION public.fn_cantina_item_salvar(p JSONB)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_id      UUID;
  v_item    public.cantina_itens;
  v_nome    TEXT := btrim(COALESCE(p ->> 'nome', ''));
  v_desc    TEXT := NULLIF(btrim(COALESCE(p ->> 'descricao', '')), '');
  v_cat     TEXT := COALESCE(NULLIF(p ->> 'categoria', ''), 'outros');
  v_foto    TEXT := NULLIF(btrim(COALESCE(p ->> 'foto_url', '')), '');
  v_preco   NUMERIC;
  v_codigo  INTEGER;
  v_de      TIME;
  v_ate     TIME;
BEGIN
  PERFORM public.fn_cantina_exigir_painel();

  IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Item inválido.';
  END IF;

  IF char_length(v_nome) NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'O nome do item vai de 1 a 60 letras.';
  END IF;
  IF char_length(COALESCE(v_desc, '')) > 300 THEN
    RAISE EXCEPTION 'A descrição passou de 300 letras.';
  END IF;
  IF v_cat NOT IN ('lanches', 'bebidas', 'doces', 'salgados', 'refeicoes', 'outros') THEN
    RAISE EXCEPTION 'Categoria desconhecida.';
  END IF;
  IF char_length(COALESCE(v_foto, '')) > 500 THEN
    RAISE EXCEPTION 'Endereço da foto comprido demais.';
  END IF;

  BEGIN
    v_preco  := round((p ->> 'preco')::NUMERIC, 2);
    v_codigo := NULLIF(p ->> 'codigo', '')::INTEGER;
    v_de     := NULLIF(p ->> 'pedido_de', '')::TIME;
    v_ate    := NULLIF(p ->> 'pedido_ate', '')::TIME;
    v_id     := NULLIF(p ->> 'id', '')::UUID;
  EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format
             OR datetime_field_overflow OR numeric_value_out_of_range THEN
    RAISE EXCEPTION 'Algum valor do item está em formato inválido.';
  END;

  IF v_preco IS NULL OR v_preco < 0 OR v_preco > 9999 THEN
    RAISE EXCEPTION 'Preço inválido.';
  END IF;
  IF (v_de IS NULL) <> (v_ate IS NULL) THEN
    RAISE EXCEPTION 'Para limitar o horário do item, preencha o início e o fim.';
  END IF;
  IF v_de IS NOT NULL AND v_de >= v_ate THEN
    RAISE EXCEPTION 'O horário do item precisa começar antes de terminar.';
  END IF;
  IF v_codigo IS NOT NULL AND v_codigo <= 0 THEN
    RAISE EXCEPTION 'O número do item precisa ser maior que zero.';
  END IF;

  -- Mesmo número em dois itens confunde o balcão.
  IF v_codigo IS NOT NULL AND EXISTS (
       SELECT 1 FROM public.cantina_itens WHERE codigo = v_codigo AND id IS DISTINCT FROM v_id) THEN
    RAISE EXCEPTION 'Já existe um item com o número %.', v_codigo;
  END IF;

  IF v_id IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('cantina_itens_codigo'));
    IF v_codigo IS NULL THEN
      SELECT COALESCE(MAX(codigo), 0) + 1 INTO v_codigo FROM public.cantina_itens;
    END IF;
    INSERT INTO public.cantina_itens
      (codigo, nome, descricao, ingredientes, preco, foto_url, categoria, ordem, ativo,
       pedido_de, pedido_ate, opcoes)
    VALUES
      (v_codigo, v_nome, v_desc,
       public.fn_cantina_lista_limpa(p -> 'ingredientes', 30, 60),
       v_preco, v_foto, v_cat,
       COALESCE((SELECT MAX(ordem) FROM public.cantina_itens), 0) + 10,
       COALESCE((p ->> 'ativo')::BOOLEAN, TRUE),
       v_de, v_ate,
       public.fn_cantina_lista_limpa(p -> 'opcoes', 20, 40))
    RETURNING * INTO v_item;
  ELSE
    UPDATE public.cantina_itens
       SET codigo = COALESCE(v_codigo, codigo),
           nome = v_nome, descricao = v_desc,
           ingredientes = public.fn_cantina_lista_limpa(p -> 'ingredientes', 30, 60),
           preco = v_preco, foto_url = v_foto, categoria = v_cat,
           ativo = COALESCE((p ->> 'ativo')::BOOLEAN, ativo),
           pedido_de = v_de, pedido_ate = v_ate,
           opcoes = public.fn_cantina_lista_limpa(p -> 'opcoes', 20, 40),
           atualizado_em = NOW()
     WHERE id = v_id
    RETURNING * INTO v_item;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Item não encontrado. Atualize a página.';
    END IF;
  END IF;

  RETURN public.fn_cantina_item_json(v_item);
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_cantina_item_excluir(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.fn_cantina_exigir_painel();
  DELETE FROM public.cantina_itens WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item não encontrado. Atualize a página.';
  END IF;
END;
$function$;

-- A ordem do cardápio: os ids na ordem em que devem aparecer.
CREATE OR REPLACE FUNCTION public.fn_cantina_itens_ordenar(p_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.fn_cantina_exigir_painel();
  UPDATE public.cantina_itens i
     SET ordem = t.n * 10, atualizado_em = NOW()
    FROM unnest(p_ids) WITH ORDINALITY AS t(id, n)
   WHERE i.id = t.id AND i.ordem IS DISTINCT FROM t.n * 10;
END;
$function$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.fn_cantina_config_ler()',
    'public.fn_cantina_config_salvar(jsonb)',
    'public.fn_cantina_item_salvar(jsonb)',
    'public.fn_cantina_item_excluir(uuid)',
    'public.fn_cantina_itens_ordenar(uuid[])'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $$;

-- ============================================================================
-- 3. Fotos: balde público `cantina`
-- ============================================================================
-- Só onde existe o storage do Supabase (o teste local roda sem ele).

DO $storage$
BEGIN
  IF to_regclass('storage.buckets') IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('cantina', 'cantina', true, 5242880, ARRAY['image/png','image/jpeg','image/webp'])
  ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit,
                                 allowed_mime_types = EXCLUDED.allowed_mime_types;

  DROP POLICY IF EXISTS "cantina: painel envia" ON storage.objects;
  CREATE POLICY "cantina: painel envia" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'cantina' AND (SELECT public.fn_user_tem('cantina_painel')));

  DROP POLICY IF EXISTS "cantina: painel troca" ON storage.objects;
  CREATE POLICY "cantina: painel troca" ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'cantina' AND (SELECT public.fn_user_tem('cantina_painel')));

  DROP POLICY IF EXISTS "cantina: painel apaga" ON storage.objects;
  CREATE POLICY "cantina: painel apaga" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'cantina' AND (SELECT public.fn_user_tem('cantina_painel')));
END
$storage$;

INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES ('20261214190000', 'cantina_configuracao', ARRAY[]::TEXT[])
ON CONFLICT (version) DO NOTHING;

COMMIT;
