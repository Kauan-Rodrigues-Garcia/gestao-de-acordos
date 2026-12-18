-- ============================================================================
-- Encerramento do ano: o buraco negro e os créditos, para todo mundo junto
-- 18/12/2026 · pedido do Cleber
-- ============================================================================
--
-- O banco guarda só TRÊS HORAS numa linha única. Cada navegador faz a conta
-- (agora − hora) e mostra a mesma cena no mesmo ponto (src/components/
-- BuracoNegro/tempo.ts):
--
--   ativado_em    o buraco surge no alto da tela e fica parado
--   iniciado_em   a música começa; no drop o sistema é sugado; créditos
--   desligado_em  volta tudo ao normal
--
-- Quem comanda é o super_admin, pelo card em Configurações › Eventos e pelo
-- botão do canto da tela (`fn_buraco_negro_comandar`). Cada comando manda um
-- Broadcast `mudou` no tópico privado `buraco_negro:geral` com o estado
-- inteiro: ninguém relê o banco.
--
-- Ler (`fn_buraco_negro_ler`) é de todos, inclusive `anon`: a TV da parede
-- não tem login e também entra na festa (ela lê a cada ~10 s). Só devolve as
-- três horas, a hora do banco e se quem lê pode comandar.
--
-- Os créditos (`fn_buraco_negro_creditos`, só para quem está logado): quem
-- está ativo agora, com a foto ATUAL do perfil e os setores onde a pessoa é
-- clone (Treinamento, Marília Digital…). O navegador usa o atlas de rostos já
-- pronto para quem não trocou de foto e baixa só a foto de quem trocou. Quem
-- aparece e em que ordem é decidido no navegador (`creditos.ts`).
--
-- O vídeo dos créditos (~40 MB) é baixado em fila depois do «Ativar»: cada
-- navegador espera a vez do seu lote e, quando termina, avisa
-- (`fn_buraco_negro_video_pronto`, uma linha por pessoa em
-- `buraco_negro_video`). O card do super_admin mostra quantos dos que estão
-- online já baixaram (`fn_buraco_negro_video_placar`): quando chega em todos,
-- é só Iniciar.
--
-- Nenhuma linha de dado existente muda. Reexecutável.
-- ============================================================================

BEGIN;

SET LOCAL lock_timeout = '15s';

CREATE TABLE IF NOT EXISTS public.buraco_negro (
  id             SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ativado_em     TIMESTAMPTZ,
  iniciado_em    TIMESTAMPTZ,
  desligado_em   TIMESTAMPTZ,
  mexido_por     UUID,
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.buraco_negro (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

COMMENT ON TABLE public.buraco_negro IS
  'Uma linha = o encerramento do ano (buraco negro + créditos): quando ativou, iniciou e desligou. '
  'Escrita só por fn_buraco_negro_comandar (super_admin). Ver 20261218170000.';

-- Sem policy: ninguém lê nem escreve direto. Tudo pelas funções abaixo.
ALTER TABLE public.buraco_negro ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.buraco_negro FROM anon, authenticated;
GRANT ALL ON public.buraco_negro TO service_role;

-- ── O estado (o que vai no aviso) ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_buraco_negro_estado()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'ativado_em',   b.ativado_em,
    'iniciado_em',  b.iniciado_em,
    'desligado_em', b.desligado_em,
    'agora',        now())
  FROM public.buraco_negro b
  WHERE b.id = 1;
$function$;

REVOKE ALL ON FUNCTION public.fn_buraco_negro_estado() FROM PUBLIC, anon, authenticated;

-- ── Ler: o estado, a hora do banco e se pode comandar ───────────────────────
CREATE OR REPLACE FUNCTION public.fn_buraco_negro_ler()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT public.fn_buraco_negro_estado() || jsonb_build_object(
    'controla', auth.uid() IS NOT NULL AND COALESCE((SELECT public.fn_user_is_super_admin()), false));
$function$;

REVOKE ALL ON FUNCTION public.fn_buraco_negro_ler() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_buraco_negro_ler() TO anon, authenticated;

-- ── Comandar: ativar, iniciar, desligar (só super_admin) ────────────────────
--   ativar    o buraco surge (se já está ligado, nada muda)
--   iniciar   a música começa (se ainda não ativou, surge junto); iniciar de
--             novo não recomeça: clique duplo não volta a música
--   desligar  volta tudo ao normal
CREATE OR REPLACE FUNCTION public.fn_buraco_negro_comandar(p_acao text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_b       public.buraco_negro;
  v_ligado  boolean;
  v_estado  jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE((SELECT public.fn_user_is_super_admin()), false) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin comanda o buraco negro' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_b FROM public.buraco_negro WHERE id = 1 FOR UPDATE;
  v_ligado := v_b.ativado_em IS NOT NULL AND v_b.desligado_em IS NULL;

  IF p_acao = 'ativar' THEN
    IF NOT v_ligado THEN
      UPDATE public.buraco_negro
         SET ativado_em = now(), iniciado_em = NULL, desligado_em = NULL,
             mexido_por = auth.uid(), atualizado_em = now()
       WHERE id = 1;
    END IF;
  ELSIF p_acao = 'iniciar' THEN
    IF NOT (v_ligado AND v_b.iniciado_em IS NOT NULL) THEN
      UPDATE public.buraco_negro
         SET ativado_em = CASE WHEN v_ligado THEN ativado_em ELSE now() END,
             iniciado_em = now(), desligado_em = NULL,
             mexido_por = auth.uid(), atualizado_em = now()
       WHERE id = 1;
    END IF;
  ELSIF p_acao = 'desligar' THEN
    IF v_ligado THEN
      UPDATE public.buraco_negro
         SET desligado_em = now(), mexido_por = auth.uid(), atualizado_em = now()
       WHERE id = 1;
    END IF;
  ELSE
    RAISE EXCEPTION 'ACAO_INVALIDA: use ativar, iniciar ou desligar' USING ERRCODE = '22023';
  END IF;

  v_estado := public.fn_buraco_negro_estado();
  PERFORM realtime.send(v_estado, 'mudou', 'buraco_negro:geral', true);
  RETURN v_estado || jsonb_build_object('controla', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_buraco_negro_comandar(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_buraco_negro_comandar(text) TO authenticated;

-- ── Os créditos: quem está ativo agora, foto atual e setores de clone ─────────
CREATE OR REPLACE FUNCTION public.fn_buraco_negro_creditos()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'nome',    p.nome,
           'empresa', e.nome,
           'setor',   s.nome,
           'perfil',  p.perfil,
           'foto',    p.foto_url,
           'clones',  COALESCE((
             SELECT jsonb_agg(DISTINCT s2.nome)
               FROM public.equipe_operadores_clones c
               JOIN public.equipes q   ON q.id = c.equipe_id
               JOIN public.setores s2  ON s2.id = q.setor_id
              WHERE c.operador_id = p.id
                AND s2.excluido_em IS NULL
                AND s2.id IS DISTINCT FROM p.setor_id), '[]'::jsonb)
         ) ORDER BY p.nome, p.id), '[]'::jsonb)
    FROM public.perfis p
    JOIN public.empresas e ON e.id = p.empresa_id
    LEFT JOIN public.setores s ON s.id = p.setor_id
   WHERE p.ativo
     AND NOT p.arquivado
     AND p.situacao <> 'desligado'
     AND NOT COALESCE(p.robo, false);
$function$;

REVOKE ALL ON FUNCTION public.fn_buraco_negro_creditos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_buraco_negro_creditos() TO authenticated;

-- ── O vídeo dos créditos: quem já baixou ────────────────────────────────────
-- Uma linha por pessoa, marcada com o `ativado_em` da vez: ativar de novo
-- (outro dia, outro ensaio) zera a contagem sem apagar nada.
CREATE TABLE IF NOT EXISTS public.buraco_negro_video (
  user_id     UUID        PRIMARY KEY REFERENCES public.perfis (id) ON DELETE CASCADE,
  ativado_em  TIMESTAMPTZ NOT NULL,
  pronto_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.buraco_negro_video IS
  'Quem já baixou o vídeo dos créditos do buraco negro (por ativação). Só as funções '
  'fn_buraco_negro_video_* leem e escrevem. Ver 20261218170000.';

ALTER TABLE public.buraco_negro_video ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.buraco_negro_video FROM anon, authenticated;
GRANT ALL ON public.buraco_negro_video TO service_role;

-- «Baixei»: vale para a ativação que está no ar; fora dela, não grava nada.
CREATE OR REPLACE FUNCTION public.fn_buraco_negro_video_pronto()
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  INSERT INTO public.buraco_negro_video AS v (user_id, ativado_em, pronto_em)
  SELECT auth.uid(), b.ativado_em, now()
    FROM public.buraco_negro b
   WHERE b.id = 1
     AND auth.uid() IS NOT NULL
     AND b.ativado_em IS NOT NULL
     AND b.desligado_em IS NULL
  ON CONFLICT (user_id) DO UPDATE
     SET ativado_em = excluded.ativado_em, pronto_em = excluded.pronto_em
   WHERE v.ativado_em IS DISTINCT FROM excluded.ativado_em;
$function$;

REVOKE ALL ON FUNCTION public.fn_buraco_negro_video_pronto() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_buraco_negro_video_pronto() TO authenticated;

-- O placar (só super_admin): online agora (a batida de presença, 150 s) e,
-- desses, quantos já baixaram nesta ativação.
CREATE OR REPLACE FUNCTION public.fn_buraco_negro_video_placar()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_ativado timestamptz;
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE((SELECT public.fn_user_is_super_admin()), false) THEN
    RAISE EXCEPTION 'NAO_AUTORIZADO: só o super_admin vê o placar' USING ERRCODE = '42501';
  END IF;
  SELECT b.ativado_em INTO v_ativado FROM public.buraco_negro b WHERE b.id = 1 AND b.desligado_em IS NULL;
  RETURN (
    SELECT jsonb_build_object(
      'online',  count(*),
      'prontos', count(*) FILTER (WHERE v.ativado_em = v_ativado))
      FROM public.presenca_online o
      LEFT JOIN public.buraco_negro_video v ON v.user_id = o.user_id
     WHERE o.visto_em > now() - interval '150 seconds');
END;
$function$;

REVOKE ALL ON FUNCTION public.fn_buraco_negro_video_placar() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_buraco_negro_video_placar() TO authenticated;

-- ── Quem ouve o aviso: todo mundo logado ────────────────────────────────────
DROP POLICY IF EXISTS buraco_negro_receber ON realtime.messages;
CREATE POLICY buraco_negro_receber ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    extension = 'broadcast'
    AND (SELECT realtime.topic()) = 'buraco_negro:geral'
  );

COMMIT;

-- ── Para desfazer ───────────────────────────────────────────────────────────
-- DROP POLICY IF EXISTS buraco_negro_receber ON realtime.messages;
-- DROP FUNCTION IF EXISTS public.fn_buraco_negro_video_placar(), public.fn_buraco_negro_video_pronto();
-- DROP TABLE IF EXISTS public.buraco_negro_video;
-- DROP FUNCTION IF EXISTS public.fn_buraco_negro_creditos(), public.fn_buraco_negro_comandar(text), public.fn_buraco_negro_ler(),
--   public.fn_buraco_negro_estado();
-- DROP TABLE IF EXISTS public.buraco_negro;
