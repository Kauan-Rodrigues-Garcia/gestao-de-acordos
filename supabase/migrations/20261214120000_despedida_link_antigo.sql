-- Despedida do link antigo (virada para o servidor da empresa, dez/2026).
--
-- Aplicada no banco antigo (Cloud) ANTES do dump da virada: assim o banco novo
-- nasce com as mesmas tabelas e funções.
--
--   * despedida_config: uma linha só. O link antigo lê o estado a cada minuto
--     (desligada → mudando → ativa). Quem muda é a virada, pelo SQL Editor.
--   * despedida_curtidas: as curtidas do comunicado. Gravadas no banco NOVO
--     (o antigo fica só leitura na virada), uma por aparelho.
--
-- Nenhuma das duas tabelas é lida direto: sem policy, sem grant. Só as funções
-- (SECURITY DEFINER) enxergam. As funções são públicas (anon): a tela de login
-- também se despede, e a curtida não depende de sessão.

CREATE TABLE IF NOT EXISTS public.despedida_config (
  id            smallint    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  estado        text        NOT NULL DEFAULT 'desligada' CHECK (estado IN ('desligada', 'mudando', 'ativa')),
  novo_link     text        NOT NULL DEFAULT 'https://gestaodeacordos.bookplay.com.br' CHECK (novo_link LIKE 'https://%'),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.despedida_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.despedida_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.despedida_config FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.despedida_curtidas (
  post        text        NOT NULL CHECK (post IN ('parceria-2026-12')),
  dispositivo uuid        NOT NULL,
  criado_em   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post, dispositivo)
);
ALTER TABLE public.despedida_curtidas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.despedida_curtidas FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_despedida_estado()
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT json_build_object('estado', c.estado, 'novo_link', c.novo_link)
    FROM public.despedida_config c
   WHERE c.id = 1
$$;

CREATE OR REPLACE FUNCTION public.fn_despedida_curtidas(p_post text, p_dispositivo uuid)
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT json_build_object(
           'total', count(*),
           'eu', coalesce(bool_or(c.dispositivo = p_dispositivo), false))
    FROM public.despedida_curtidas c
   WHERE c.post = p_post
$$;

CREATE OR REPLACE FUNCTION public.fn_despedida_curtir(p_post text, p_dispositivo uuid, p_curtir boolean)
RETURNS json
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_dispositivo IS NULL THEN
    RAISE EXCEPTION 'aparelho não informado';
  END IF;
  IF p_curtir THEN
    INSERT INTO public.despedida_curtidas (post, dispositivo)
    VALUES (p_post, p_dispositivo)
    ON CONFLICT (post, dispositivo) DO NOTHING;
  ELSE
    DELETE FROM public.despedida_curtidas
     WHERE post = p_post AND dispositivo = p_dispositivo;
  END IF;
  RETURN public.fn_despedida_curtidas(p_post, p_dispositivo);
END
$$;

REVOKE ALL ON FUNCTION public.fn_despedida_estado() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_despedida_curtidas(text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_despedida_curtir(text, uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_despedida_estado() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_despedida_curtidas(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_despedida_curtir(text, uuid, boolean) TO anon, authenticated;
