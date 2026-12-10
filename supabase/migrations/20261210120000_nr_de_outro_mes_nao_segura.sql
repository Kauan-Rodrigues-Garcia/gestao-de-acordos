-- ============================================================================
-- 20261210120000_nr_de_outro_mes_nao_segura.sql
--
-- Acordo de outra pessoa só segura o NR se ela tem parcela NESTE mês ou à
-- frente. Vale na gravação, na tela de cadastro e no Analítico.
-- ============================================================================
--
-- ## Por que (10/12/2026, Receptivo A Vencer)
--
-- O A Vencer liga para cliente que já fez acordo com a Play 1, Play 2, Play 3…
-- em meses anteriores. Em dezembro, uma linha do Analítico deles aparecia
-- como Divergente por causa de um acordo da Play 1 de OUTUBRO, «não pago»,
-- que nem segurava mais o NR no cadastro. «Resolver» o Divergente passaria
-- aquele acordo morto para o A Vencer.
--
-- Ligar Direto/Extra também não serve: a operadora de outros meses não tem
-- mais vínculo com o cliente, e o par gravaria uma informação errada.
--
-- Decisão do usuário (10/12/2026), para TODOS os setores:
--   • segura o NR quem tem acordo DIRETO, não «não pago», com vencimento no
--     mês atual ou à frente — ou pago dentro do mês atual;
--   • sem isso, quem atende agora entra como DIRETO de um acordo novo: sem
--     Extra, sem Divergente, sem pedido de autorização;
--   • o acordo antigo fica como está, no mês dele.
--
-- Revoga a régua de 11/11/2026 (`20261111170000`), que deixava o plano em
-- andamento segurar o NR mesmo sem parcela lançada no mês. Agora o dono que
-- não lançou a parcela do mês não segura; se outra pessoa tabular antes, ele
-- cai no fluxo normal de conflito ao lançar.
--
-- O mês é o de HOJE (São Paulo), também no Analítico: a pergunta é «quem pode
-- tabular este código agora», e o acordo nasce agora.
--
-- ## O que muda
--
--   1. `fn_nr_titular_no_mes(empresa, nr, campo, operador)` — nova, a régua.
--   2. `fn_nr_dono_conflitante` — o banco, ao gravar.
--   3. `fn_nr_registro_vigente` — a tela, antes de gravar.
--   4. `fn_analitico_acordos_do_codigo` — o Divergente do Analítico.
--
-- `fn_acordo_encerrado_mes_anterior` fica no banco, sem uso: tirá-la não ganha
-- nada e quebraria quem tiver uma cópia antiga apontando para ela.
--
-- Só funções. Não escreve em nenhuma linha. Reaplicável.
--
-- Corpo de 2 e 3: o desta pasta em 20261111170000. Corpo de 4: o de
-- 20260928111922 (nenhuma migration depois redefine). Só a condição de quem
-- segura muda.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '60s';

-- ── 1. A régua ──────────────────────────────────────────────────────────────
-- Um EXISTS por campo, com igualdade direta na coluna, para os índices
-- `idx_acordos_nr_cliente_ativo` e `idx_acordos_instituicao_ativo` servirem.
CREATE OR REPLACE FUNCTION public.fn_nr_titular_no_mes(
  p_empresa_id uuid, p_nr text, p_campo text, p_operador_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH m AS (
    SELECT date_trunc('month', (now() AT TIME ZONE 'America/Sao_Paulo'))::date AS inicio
  )
  SELECT CASE p_campo
    WHEN 'nr_cliente' THEN EXISTS (
      SELECT 1 FROM public.acordos a, m
       WHERE a.empresa_id  = p_empresa_id
         AND a.nr_cliente  = p_nr
         AND a.operador_id = p_operador_id
         AND a.status <> 'nao_pago'
         AND COALESCE(a.tipo_vinculo, 'direto') <> 'extra'
         AND (a.vencimento >= m.inicio
              OR (a.status = 'pago' AND a.data_pagamento >= m.inicio)))
    WHEN 'instituicao' THEN EXISTS (
      SELECT 1 FROM public.acordos a, m
       WHERE a.empresa_id  = p_empresa_id
         AND a.instituicao = p_nr
         AND btrim(COALESCE(a.nr_cliente, '')) = ''
         AND a.operador_id = p_operador_id
         AND a.status <> 'nao_pago'
         AND COALESCE(a.tipo_vinculo, 'direto') <> 'extra'
         AND (a.vencimento >= m.inicio
              OR (a.status = 'pago' AND a.data_pagamento >= m.inicio)))
    ELSE false
  END;
$function$;

REVOKE ALL ON FUNCTION public.fn_nr_titular_no_mes(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.fn_nr_titular_no_mes(uuid, text, text, uuid) IS
  'O operador segura o NR/Código: tem acordo DIRETO, não «não pago», com vencimento no mês atual (São Paulo) ou à frente, ou pago dentro do mês. Ver 20261210120000.';

-- ── 2. Quem segura o NR (o banco, na gravação) ──────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_nr_dono_conflitante(
  p_empresa_id uuid, p_nr text, p_campo text, p_operador_id uuid, p_grupo_id uuid DEFAULT NULL::uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT r.operador_nome
    FROM public.nr_registros r
    JOIN public.acordos a ON a.id = r.acordo_id
   WHERE r.empresa_id  = p_empresa_id
     AND r.nr_value    = p_nr
     AND r.campo       = p_campo
     AND r.operador_id IS DISTINCT FROM p_operador_id
     -- parcela do mesmo grupo não conflita: o pai já é dono do NR
     AND (p_grupo_id IS NULL OR a.acordo_grupo_id IS DISTINCT FROM p_grupo_id)
     -- sem parcela neste mês ou à frente, não segura (20261210120000)
     AND public.fn_nr_titular_no_mes(r.empresa_id, r.nr_value, r.campo, r.operador_id)
   LIMIT 1;
$function$;

-- ── 3. Quem segura o NR (a tela, antes de gravar) ───────────────────────────
CREATE OR REPLACE FUNCTION public.fn_nr_registro_vigente(
  p_empresa_id uuid, p_nr text, p_campo text, p_excluir_acordo_id uuid DEFAULT NULL)
RETURNS TABLE (id uuid, operador_id uuid, operador_nome text, acordo_id uuid)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT r.id, r.operador_id, r.operador_nome, r.acordo_id
    FROM public.nr_registros r
    LEFT JOIN public.acordos a ON a.id = r.acordo_id
   WHERE public.fn_can_access_empresa(p_empresa_id)
     AND r.empresa_id = p_empresa_id
     AND r.nr_value   = btrim(p_nr)
     AND r.campo      = p_campo
     AND (p_excluir_acordo_id IS NULL OR r.acordo_id IS DISTINCT FROM p_excluir_acordo_id)
     -- de outra pessoa sem parcela neste mês ou à frente: não segura (20261210120000)
     AND NOT (r.operador_id IS DISTINCT FROM auth.uid()
              AND a.id IS NOT NULL
              AND NOT public.fn_nr_titular_no_mes(r.empresa_id, r.nr_value, r.campo, r.operador_id))
   LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.fn_nr_registro_vigente(uuid, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_nr_registro_vigente(uuid, text, text, uuid) TO authenticated;

COMMENT ON FUNCTION public.fn_nr_registro_vigente(uuid, text, text, uuid) IS
  'Registro do NR que vale para quem consulta: o de outra pessoa só vale se ela tem parcela no mês atual ou à frente. Ver 20261210120000.';

-- ── 4. O Divergente do Analítico ────────────────────────────────────────────
-- O alvo (o DIRETO de outra pessoa que ocupa o código) só conta se ela ainda
-- segura o código. Sem alvo, a linha é «não tabulado» e quem recebeu tabula o
-- próprio acordo — não herda o de outro mês.
CREATE OR REPLACE FUNCTION public.fn_analitico_acordos_do_codigo(
  p_empresa_id  UUID,
  p_codigo      TEXT,
  p_operador_id UUID
)
RETURNS TABLE (meu_id UUID, alvo_id UUID, alvo_operador_id UUID, alvo_operador_nome TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_campo TEXT := public.fn_analitico_campo_tabulacao(p_empresa_id);
BEGIN
  IF v_campo IS NULL OR p_operador_id IS NULL OR btrim(COALESCE(p_codigo, '')) = '' THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, NULL::UUID, NULL::TEXT;
    RETURN;
  END IF;

  RETURN QUERY EXECUTE format($q$
    SELECT
      (SELECT a.id
         FROM public.acordos a
        WHERE a.empresa_id  = $1
          AND a.%1$I        = $2
          AND a.operador_id = $3
        ORDER BY (a.status <> 'nao_pago') DESC, a.criado_em DESC
        LIMIT 1),
      o.id, o.operador_id, o.nome
    FROM (SELECT 1) AS um
    LEFT JOIN LATERAL (
      SELECT a.id, a.operador_id, p.nome
        FROM public.acordos a
        LEFT JOIN public.perfis p ON p.id = a.operador_id
        LEFT JOIN public.nr_registros r
               ON r.empresa_id = a.empresa_id
              AND r.campo      = %2$L
              AND r.nr_value   = $2
              AND r.acordo_id  = a.id
       WHERE a.empresa_id  = $1
         AND a.%1$I        = $2
         AND a.operador_id IS DISTINCT FROM $3
         AND COALESCE(a.tipo_vinculo, 'direto') = 'direto'
         AND public.fn_nr_titular_no_mes($1, $2, %2$L, a.operador_id)
       ORDER BY (r.acordo_id IS NOT NULL) DESC,
                (a.status <> 'nao_pago') DESC,
                a.criado_em DESC
       LIMIT 1
    ) o ON true
  $q$, v_campo, v_campo)
  USING p_empresa_id, btrim(p_codigo), p_operador_id;
END
$function$;

REVOKE ALL ON FUNCTION public.fn_analitico_acordos_do_codigo(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;

COMMIT;

-- Conferência (rodar depois): as quatro funções com a régua nova.
--
-- SELECT p.proname,
--        pg_get_functiondef(p.oid) LIKE '%fn_nr_titular_no_mes%' AS usa_a_regua
--   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--  WHERE n.nspname = 'public'
--    AND p.proname IN ('fn_nr_titular_no_mes', 'fn_nr_dono_conflitante',
--                      'fn_nr_registro_vigente', 'fn_analitico_acordos_do_codigo');
