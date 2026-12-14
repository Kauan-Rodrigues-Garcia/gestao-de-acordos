/**
 * Despedida do link antigo — conversa com os dois bancos.
 *
 * O ESTADO (desligada / mudando / ativa) mora no banco antigo, o mesmo do link
 * antigo: lê-se com a função `fn_despedida_estado`, que o anon também chama (a
 * tela de login também se despede). Leitura continua funcionando com o banco
 * antigo em só leitura.
 *
 * As CURTIDAS moram no banco novo: na virada o antigo fica só leitura e não
 * gravaria nada. Contam por aparelho (`idDoAparelho`), logado ou não.
 *
 * Nenhuma tabela é lida direto: só as funções (migration 20261214120000).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { ANON_DO_BANCO_NOVO } from './bancoNovo';
import { LINK_NOVO_PADRAO, normalizarEstado, type EstadoDespedida } from './regras';

export interface ConfigDespedida {
  estado: EstadoDespedida;
  novoLink: string;
}

export interface Curtidas {
  total: number;
  eu: boolean;
}

export async function lerConfig(): Promise<ConfigDespedida> {
  const { data, error } = await supabase.rpc('fn_despedida_estado' as never);
  // Sem a função (ainda não aplicada) ou fora do ar: segue o sistema normal.
  if (error || !data) return { estado: 'desligada', novoLink: LINK_NOVO_PADRAO };
  const d = data as { estado?: unknown; novo_link?: unknown };
  return {
    estado: normalizarEstado(d.estado),
    novoLink: typeof d.novo_link === 'string' && d.novo_link.startsWith('https://') ? d.novo_link : LINK_NOVO_PADRAO,
  };
}

let _novo: SupabaseClient | null = null;
function bancoNovo(): SupabaseClient {
  _novo ??= createClient(LINK_NOVO_PADRAO, ANON_DO_BANCO_NOVO, {
    // Só chama função pública: nada de sessão, e uma chave própria para não
    // esbarrar na sessão do banco antigo guardada no navegador.
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'despedida-banco-novo' },
  });
  return _novo;
}

function lerCurtidas(data: unknown): Curtidas {
  const d = (data ?? {}) as { total?: unknown; eu?: unknown };
  return { total: Number(d.total) || 0, eu: d.eu === true };
}

export async function contarCurtidas(post: string, aparelho: string): Promise<Curtidas | null> {
  const { data, error } = await bancoNovo().rpc('fn_despedida_curtidas', { p_post: post, p_dispositivo: aparelho });
  return error ? null : lerCurtidas(data);
}

export async function curtir(post: string, aparelho: string, valor: boolean): Promise<Curtidas | null> {
  const { data, error } = await bancoNovo().rpc('fn_despedida_curtir', { p_post: post, p_dispositivo: aparelho, p_curtir: valor });
  return error ? null : lerCurtidas(data);
}
