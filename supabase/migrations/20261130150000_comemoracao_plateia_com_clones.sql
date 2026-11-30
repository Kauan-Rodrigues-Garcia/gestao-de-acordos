-- ════════════════════════════════════════════════════════════════════════════
-- Comemorações: clone é plateia do setor onde é clone (30/11/2026)
-- ════════════════════════════════════════════════════════════════════════════
--
-- O PROBLEMA
--   A policy `comemoracoes_select` deixava o operador ler a festa só se o setor
--   do CADASTRO dele estivesse em `setores_alvo`. O setor alternativo (Marília
--   Digital) é feito de clones: em 30/11 tinha 1 pessoa de cadastro (o líder) e
--   26 clones (cadastro em Play 5, Play Mix Marília, Play Night). Festa mandada
--   para o Digital — equipe dele, ou operador com o setor do clone escolhido —
--   chegava a 1 pessoa. Já eram 12 festas assim.
--
--   O overlay (`pages/Comemoracoes/escopo.ts`) tinha o mesmo furo e foi
--   corrigido no front; esta migration é a metade do banco. Sem ela o front
--   até aceitaria mostrar, mas a linha nem chega ao clone.
--
-- A REGRA (Cleber, 30/11/2026)
--   Plateia de um setor = quem tem cadastro nele + quem é clone numa equipe
--   dele. É a mesma ideia de `fn_setor_das_permissoes` (20261113230000): quem
--   é clone num alternativo faz parte dele enquanto estiver lá.
--
-- O QUE NÃO MUDA
--   - `setores_alvo` continua sendo gravado do mesmo jeito (triggers intactas).
--   - Líder+ continua lendo tudo (`fn_comemoracao_pode_criar`).
--   - Meta de setor continua indo para a empresa inteira.
--
-- DESEMPENHO
--   `fn_meus_setores_plateia()` não depende da linha: entra como InitPlan e
--   roda UMA vez por consulta (`(SELECT ...)`). SECURITY DEFINER porque lê
--   `perfis` e `equipe_operadores_clones` — sem isso pagaria a RLS delas.
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.fn_meus_setores_plateia()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(DISTINCT x.setor_id), '{}'::uuid[])
    FROM (
      SELECT p.setor_id
        FROM public.perfis p
       WHERE p.id = auth.uid()
      UNION
      SELECT e.setor_id
        FROM public.equipe_operadores_clones c
        JOIN public.equipes e ON e.id = c.equipe_id
       WHERE c.operador_id = auth.uid()
    ) x
   WHERE x.setor_id IS NOT NULL;
$$;

COMMENT ON FUNCTION public.fn_meus_setores_plateia() IS
  'Setores de quem está logado para a plateia das comemorações: o do cadastro '
  'mais os das equipes em que é clone (setor alternativo). 20261130150000.';

REVOKE ALL ON FUNCTION public.fn_meus_setores_plateia() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_meus_setores_plateia() TO authenticated;

-- Texto partindo do que está NO BANCO (pg_policies, 30/11/2026), trocando só o
-- último termo: `(SELECT p.setor_id ...) = ANY (setores_alvo)` vira
-- `setores_alvo && (SELECT fn_meus_setores_plateia())`.
ALTER POLICY comemoracoes_select ON public.comemoracoes
  USING (
    (
      (SELECT public.fn_user_is_super_admin())
      OR (SELECT public.fn_user_acesso_multiempresa())
      OR empresa_id = (SELECT public.fn_user_empresa_id())
    )
    AND (
      empresa_inteira
      OR criado_por = (SELECT auth.uid())
      OR (SELECT public.fn_comemoracao_pode_criar())
      OR setores_alvo && (SELECT public.fn_meus_setores_plateia())
    )
  );
