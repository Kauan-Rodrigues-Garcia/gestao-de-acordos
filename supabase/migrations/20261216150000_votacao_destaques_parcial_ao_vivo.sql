-- ============================================================================
-- 20261216150000_votacao_destaques_parcial_ao_vivo.sql
--
-- Destaques do Ano: quem administra vê a PARCIAL com a votação aberta
-- (16/12/2026, pedido do Cleber para a gerente do Play 5 — painel «ao vivo»).
--
-- `fn_votacao_lideranca_apuracao` só mandava a contagem (quantos votos cada
-- pessoa tem em cada categoria) depois de encerrada. Nos destaques, agora
-- manda também com a votação aberta. Quem chama é quem administra
-- (`fn_vl_administra`, 20261216140000): o gerente do setor e a diretoria.
--
-- Continua sem dizer em quem cada um votou (isso é só
-- `fn_votacao_lideranca_registro`, do super_admin). Na liderança e na dos
-- gerentes nada muda: aberta, sem contagem.
--
-- O corpo é o de 20261216140000 com a condição nova. Nenhum dado muda.
-- Reaplicável. Reverter: reaplicar a função de 20261216140000.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '60s';

DO $$
BEGIN
  IF to_regprocedure('public.fn_vl_administra(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Aplique antes a 20261216140000_votacao_destaques_gerente_administra.sql.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.fn_votacao_lideranca_apuracao(p_id UUID)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_estado TEXT;
  v_tipo   TEXT;
BEGIN
  IF NOT (SELECT public.fn_vl_administra(p_id)) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só a diretoria ou o super_admin' USING ERRCODE = '42501';
  END IF;
  SELECT estado, tipo INTO v_estado, v_tipo FROM public.votacao_lideranca WHERE id = p_id;
  IF v_estado IS NULL THEN
    RAISE EXCEPTION 'Votação não encontrada.' USING ERRCODE = '22023';
  END IF;
  -- 20261216150000: nos destaques a parcial sai também com a votação aberta.
  RETURN public.fn_vl_montar(p_id, v_estado IN ('encerrada', 'liberada') OR (v_estado = 'aberta' AND v_tipo = 'destaques'), TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.fn_votacao_lideranca_apuracao(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_votacao_lideranca_apuracao(UUID) TO authenticated;

DO $prova$
BEGIN
  IF NOT has_function_privilege('authenticated', 'public.fn_votacao_lideranca_apuracao(uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.fn_votacao_lideranca_apuracao(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PROVA: permissão de fn_votacao_lideranca_apuracao errada.';
  END IF;
  IF position('fn_vl_administra' in pg_get_functiondef('public.fn_votacao_lideranca_apuracao(uuid)'::regprocedure)) = 0
     OR position('''destaques''' in pg_get_functiondef('public.fn_votacao_lideranca_apuracao(uuid)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'PROVA: fn_votacao_lideranca_apuracao sem a regra nova.';
  END IF;
END
$prova$;

INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES ('20261216150000', 'votacao_destaques_parcial_ao_vivo', ARRAY[]::TEXT[])
ON CONFLICT (version) DO NOTHING;

COMMIT;
