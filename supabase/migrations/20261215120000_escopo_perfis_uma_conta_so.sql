-- ============================================================================
-- Escopo da tabela perfis: uma conta só, não 44 (15/12/2026)
-- ============================================================================
--
-- Medido em produção (EXPLAIN ANALYZE como líder e como operador, 15/12):
-- cada leitura da `perfis` levava 274–302 ms, e 210–238 ms disso era a
-- `fn_user_escopo_perfis()` — a regra de leitura (perfis_select) a chama uma
-- vez por consulta. A tabela em si levava ~2 ms.
--
-- O motivo: `fn_user_escopo_perfis` faz
--
--   MAX(fn_user_escopo(a.aba)) FROM fn_abas_escopo() a
--
-- e `fn_user_escopo(aba)`, desde 20260917140000, é
--
--   SELECT escopo FROM fn_user_escopos_por_aba() WHERE aba = p_aba
--
-- — e `fn_user_escopos_por_aba()` já calcula TODAS as abas de uma vez. Então
-- a conta inteira (44 abas × 5 chaves, mais o setor alternativo da pessoa)
-- era feita 44 vezes para responder uma pergunta só.
--
-- ## O que muda
--
-- `fn_user_escopo_perfis` passa a chamar `fn_user_escopos_por_aba()` uma vez
-- e tirar o maior escopo. A resposta é a MESMA, por construção:
--
--   antes:  MAX sobre as abas de COALESCE(escopo da aba, -1)
--   agora:  COALESCE(MAX sobre as abas do escopo, -1)
--
-- `fn_user_escopos_por_aba()` devolve uma linha para cada aba de
-- `fn_abas_escopo()` (as linhas saem das abas, não da pessoa), então não há
-- aba sem resposta e as duas formas dão o mesmo número. A parte do RH
-- (`ver_quadro_pessoal` vale 3, 20261113210000) fica igual.
--
-- Não muda: quem vê quem. Nenhuma regra de leitura é tocada; só o miolo
-- desta função.
--
-- Trava: se `fn_user_escopo` no banco não for a versão que delega para
-- `fn_user_escopos_por_aba`, a equivalência acima não vale e a migration
-- para sem mudar nada.
--
-- Reverter: reaplicar a definição de 20261113210000_rh_ve_as_operacoes.sql.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';

DO $trava$
BEGIN
  IF strpos(pg_get_functiondef('public.fn_user_escopo(text)'::regprocedure),
            'fn_user_escopos_por_aba') = 0 THEN
    RAISE EXCEPTION
      'fn_user_escopo não delega para fn_user_escopos_por_aba: a troca não é '
      'equivalente neste banco. Nada foi alterado.';
  END IF;
END
$trava$;

CREATE OR REPLACE FUNCTION public.fn_user_escopo_perfis()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT GREATEST(
    -- Todas as abas numa conta só (20261215120000). Antes: fn_user_escopo
    -- por aba, e cada uma refazia a conta de todas.
    COALESCE((SELECT MAX(e.escopo) FROM public.fn_user_escopos_por_aba() e), -1),
    -- O sistema do RH (Quadro de Pessoal) lê todas as pessoas das empresas que
    -- a pessoa alcança. 20261113210000.
    CASE WHEN public.fn_user_tem('ver_quadro_pessoal') THEN 3 ELSE -1 END
  );
$function$;

COMMENT ON FUNCTION public.fn_user_escopo_perfis() IS
  'Ate onde a pessoa alcanca em perfis: -1=so o proprio, 1=equipe, 2=setor, 3=empresa. O MAIOR escopo '
  'entre as abas do catalogo (fn_user_escopos_por_aba, uma chamada so: 20261215120000), e 3 para quem '
  'tem ver_quadro_pessoal (o RH, 20261113210000).';

COMMIT;
