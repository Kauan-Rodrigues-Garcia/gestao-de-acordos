-- Limpeza: funções que nada mais chama (14/12/2026).
--
-- Levantamento no banco do Coolify (só catálogo) cruzado com o código (src, api,
-- server, supabase/functions, scripts), com os gatilhos reais (pg_trigger), com os
-- comandos do pg_cron, com as policies e com o corpo das funções que ainda estão
-- em uso. Nenhuma das funções abaixo aparece em nenhum desses lugares.
--
-- Saem só FUNÇÕES. Nenhuma tabela e nenhum dado: placares do Chefão/Chefona,
-- mural de outubro, respostas da pesquisa de experiência e a cantina ficam como
-- estão (decisão do usuário: «podem ser importantes para frente»). Para trazer um
-- evento de volta, basta reaplicar a migration que criou a função.
--
-- Por que tirar: as funções dos eventos são SECURITY DEFINER e liberadas para
-- qualquer usuário logado (ex.: fn_mural_lendas_zerar, fn_halloween_liberar) —
-- portas abertas de recursos que já acabaram.
--
-- Sem CASCADE e numa transação só: se algo ainda depender de uma delas, o DROP
-- falha e nada é apagado.

begin;

-- 1) Cópias de segurança que migrations antigas guardaram para poder desfazer (25)
drop function if exists public.fn_abas_escopo_antes_ias_20261002();
drop function if exists public.fn_permissoes_catalogo_antes_acordos_cofen_20261105();
drop function if exists public.fn_permissoes_catalogo_antes_banco_horas_20261118();
drop function if exists public.fn_permissoes_catalogo_antes_calendario_20261006();
drop function if exists public.fn_permissoes_catalogo_antes_campanha_20261002();
drop function if exists public.fn_permissoes_catalogo_antes_campanha_elite_20261016();
drop function if exists public.fn_permissoes_catalogo_antes_campanhas_whatsapp_20261007();
drop function if exists public.fn_permissoes_catalogo_antes_cantina_20261022();
drop function if exists public.fn_permissoes_catalogo_antes_carteira_20261003();
drop function if exists public.fn_permissoes_catalogo_antes_chips_fisicos_20260921();
drop function if exists public.fn_permissoes_catalogo_antes_desempenho_dia_20261013();
drop function if exists public.fn_permissoes_catalogo_antes_fechamento_so_super_admin_20261029();
drop function if exists public.fn_permissoes_catalogo_antes_ias_20261002();
drop function if exists public.fn_permissoes_catalogo_antes_importar_994_20261027();
drop function if exists public.fn_permissoes_catalogo_antes_jornada_20261104();
drop function if exists public.fn_permissoes_catalogo_antes_ouvidoria_cofen_20261106();
drop function if exists public.fn_permissoes_catalogo_antes_quadro_pessoal_20261113();
drop function if exists public.fn_permissoes_catalogo_antes_ranking_quitacao_20261006();
drop function if exists public.fn_permissoes_catalogo_antes_ranking_quitacao_setor_20261112();
drop function if exists public.fn_permissoes_catalogo_antes_remocao_20261004();
drop function if exists public.fn_permissoes_catalogo_antes_remocao_colchao_20261021();
drop function if exists public.fn_permissoes_catalogo_antes_remocao_modo_tv_20261013();
drop function if exists public.fn_permissoes_catalogo_antes_selo_20261031();
drop function if exists public.fn_permissoes_catalogo_antes_tornar_direto_20260930();
drop function if exists public.fn_permissoes_catalogo_antes_venda_na_meta_20260921();

-- 2) Eventos encerrados: Chefão, Chefona, Abóbora, Mural de outubro, Jumpscare,
--    liberação do Halloween e Pesquisa de experiência (44)
drop function if exists public.fn_abobora_finalizar(p_rodada bigint);
drop function if exists public.fn_abobora_ligar(p_ligar boolean);
drop function if exists public.fn_abobora_pegar(p_rodada bigint, p_headshot boolean, p_tiro text);
drop function if exists public.fn_abobora_soltar_agora();
drop function if exists public.fn_abobora_tema(p_tema text);
drop function if exists public.fn_chefao_acertar(p_rodada bigint, p_acertos integer, p_headshots integer, p_cliques integer, p_suspeita integer);
drop function if exists public.fn_chefao_atual();
drop function if exists public.fn_chefao_avisar(p_rodada bigint);
drop function if exists public.fn_chefao_curar(p_rodada bigint, p_fracao numeric);
drop function if exists public.fn_chefao_enviar(p_estado jsonb);
drop function if exists public.fn_chefao_estado(p_rodada bigint);
drop function if exists public.fn_chefao_placar(p_rodada bigint, p_usuario uuid);
drop function if exists public.fn_chefao_soltar(p_vida integer, p_minutos integer, p_espera_s integer, p_vida_por_pessoa integer);
drop function if exists public.fn_chefao_suspeitos(p_rodada bigint);
drop function if exists public.fn_chefona_acertar(p_rodada bigint, p_acertos integer, p_criticos integer, p_dano integer, p_cliques integer, p_suspeita integer);
drop function if exists public.fn_chefona_atual();
drop function if exists public.fn_chefona_avisar(p_rodada bigint);
drop function if exists public.fn_chefona_curar(p_rodada bigint, p_fracao numeric);
drop function if exists public.fn_chefona_enviar(p_estado jsonb);
drop function if exists public.fn_chefona_estado(p_rodada bigint);
drop function if exists public.fn_chefona_lobby_avisar(p_rodada bigint);
drop function if exists public.fn_chefona_lobby_entrar(p_rodada bigint);
drop function if exists public.fn_chefona_lobby_sair(p_rodada bigint);
drop function if exists public.fn_chefona_placar(p_rodada bigint, p_usuario uuid);
drop function if exists public.fn_chefona_proteger(p_rodada bigint);
drop function if exists public.fn_chefona_ritmo(p_t numeric, p_fracao numeric);
drop function if exists public.fn_chefona_soltar(p_vida integer, p_minutos integer, p_espera_s integer, p_vida_por_pessoa integer);
drop function if exists public.fn_chefona_suspeitos(p_rodada bigint);
drop function if exists public.fn_halloween_liberar();
drop function if exists public.fn_jumpscare_agendar(p_imagem_path text, p_dispara_em timestamp with time zone, p_duracao_ms integer);
drop function if exists public.fn_jumpscare_cancelar();
drop function if exists public.fn_jumpscare_ler();
drop function if exists public.fn_mural_lendas_clicar();
drop function if exists public.fn_mural_lendas_ler();
drop function if exists public.fn_mural_lendas_zerar();
drop function if exists public.fn_mural_outubro_cancelar();
drop function if exists public.fn_mural_outubro_ler();
drop function if exists public.fn_mural_outubro_liberar(p_liberado boolean);
drop function if exists public.fn_mural_outubro_soltar();
drop function if exists public.fn_pesquisa_experiencia_comentar(p_texto text);
drop function if exists public.fn_pesquisa_experiencia_estado();
drop function if exists public.fn_pesquisa_experiencia_ligar(p_ligada boolean);
drop function if exists public.fn_pesquisa_experiencia_publico();
drop function if exists public.fn_pesquisa_experiencia_votar(p_nota text);

commit;
