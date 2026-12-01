/**
 * banco.ts — o card «O player vai voltar» falando com o banco (migration
 * 20261130163000). Sem a migration as chamadas falham com «função não existe»:
 * o card não aparece e a configuração explica.
 */
import { supabase } from '@/lib/supabase';
import { faltaMigration, mensagemDoErro, ErroDoBanco } from '@/components/VotacaoLideres/banco';
import { musicasDoBanco, type Musica } from './musicas';

export { faltaMigration, mensagemDoErro };

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  // Funções novas ainda não estão nos tipos gerados do Supabase.
  const cliente = supabase as unknown as {
    rpc: (n: string, a?: Record<string, unknown>) => PromiseLike<{ data: T; error: { message: string; code?: string } | null }>;
  };
  const { data, error } = await cliente.rpc(fn, args);
  if (error) throw new ErroDoBanco(error.message, error.code);
  return data as T;
}

export interface MinhaResposta { musicas: Musica[]; enviada_em: string; devolvida_em: string | null; motivo: string | null }
/** `null` = o card não é para mim, ou não está liberado. */
export interface MeuCard { liberado_em: string; resposta: MinhaResposta | null }

type Cru<T> = Omit<T, 'musicas'> & { musicas: unknown };

export async function lerMinha(): Promise<MeuCard | null> {
  const c = await rpc<{ liberado_em: string; resposta: Cru<MinhaResposta> | null } | null>('fn_player_musicas_minha');
  if (!c) return null;
  return { ...c, resposta: c.resposta ? { ...c.resposta, musicas: musicasDoBanco(c.resposta.musicas) } : null };
}

export const enviar = (musicas: readonly Musica[]) => rpc<void>('fn_player_musicas_enviar', { p_musicas: musicas });

export interface PessoaDoPainel {
  id: string; nome: string; cargo: string; setor: string | null;
  musicas: Musica[]; enviada_em: string | null; devolvida_em: string | null; motivo: string | null;
}
/** A resposta de teste de quem organiza: não conta entre as da liderança. */
export interface TesteDoPainel extends MinhaResposta { id: string }
export interface Painel { liberado_em: string | null; teste?: TesteDoPainel | null; pessoas: PessoaDoPainel[] }

export async function lerPainel(): Promise<Painel> {
  const p = await rpc<{ liberado_em: string | null; teste?: Cru<TesteDoPainel> | null; pessoas: Array<Cru<PessoaDoPainel>> }>('fn_player_musicas_painel');
  return { ...p, teste: p.teste ? { ...p.teste, musicas: musicasDoBanco(p.teste.musicas) } : null, pessoas: (p.pessoas ?? []).map(x => ({ ...x, musicas: musicasDoBanco(x.musicas) })) };
}
export const apagarTeste = () => rpc<void>('fn_player_musicas_apagar_teste');
export const liberar = (sim: boolean) => rpc<void>('fn_player_musicas_liberar', { p_liberar: sim });
export const devolver = (perfil: string, motivo: string) => rpc<void>('fn_player_musicas_devolver', { p_perfil: perfil, p_motivo: motivo });
