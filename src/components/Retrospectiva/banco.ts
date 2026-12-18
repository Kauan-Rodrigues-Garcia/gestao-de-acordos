/**
 * banco.ts — a Retrospectiva 2026 falando com o banco (migration
 * 20261218150000). Sem a migration as chamadas falham com «função não existe»:
 * o aviso não aparece e a configuração explica.
 */
import { supabase } from '@/lib/supabase';
import { faltaMigration, mensagemDoErro, ErroDoBanco } from '@/components/VotacaoLideres/banco';

export { faltaMigration, mensagemDoErro };

/** O mesmo limite do banco (`rr_texto`). */
export const MAX_TEXTO = 1000;

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  // Funções novas ainda não estão nos tipos gerados do Supabase.
  const cliente = supabase as unknown as {
    rpc: (n: string, a?: Record<string, unknown>) => PromiseLike<{ data: T; error: { message: string; code?: string } | null }>;
  };
  const { data, error } = await cliente.rpc(fn, args);
  if (error) throw new ErroDoBanco(error.message, error.code);
  return data as T;
}

/** O vídeo, em pedaços no bucket «retrospectiva» (pasta = `versao`). */
export interface VideoDaRetro { versao: string; partes: number; bytes: number; parte_bytes: number }

/** Por que o vídeo não ficou guardado neste computador. */
export type ErroDaCarga = 'sem_espaco' | 'sem_guarda' | 'rede';

export interface RetroParaMim {
  ativo: true;
  para_mim: true;
  /** A hora do banco na leitura: acerta o relógio do computador no lançamento agendado. */
  agora: string;
  /** Nulo: só carregando. No futuro: agendado. */
  liberado_em: string | null;
  video: VideoDaRetro;
  carregar_desde: string;
  janela_min: number;
  vista: { vezes: number; ate_o_fim: boolean } | null;
  resposta: { texto: string; enviada_em: string } | null;
}
/** `ativo` falso: nada no ar, e o computador apaga o que tiver guardado. */
export type MinhaRetro = RetroParaMim | { ativo: boolean; para_mim: false };

export const lerMinha = () => rpc<MinhaRetro | null>('fn_retro_minha');
export const informarCarga = (versao: string, partes: number, erro: ErroDaCarga | null) =>
  rpc<void>('fn_retro_carga', { p_versao: versao, p_partes: partes, p_erro: erro });
export const marcarVista = (ateOFim: boolean) => rpc<void>('fn_retro_vi', { p_ate_o_fim: ateOFim });
export const responder = (texto: string) => rpc<void>('fn_retro_responder', { p_texto: texto.trim() });

// ── Quem organiza (super_admin) ─────────────────────────────────────────────

export interface PainelRetro {
  agora: string;
  liberado_em: string | null;
  video: (VideoDaRetro & { arquivo: string | null; duracao_s: number | null; enviado_em: string }) | null;
  carregar_desde: string | null;
  janela_min: number;
  /** Nulo = todo mundo. */
  setores_marcados: string[] | null;
  setores: Array<{ id: string; nome: string }>;
  publico: number; prontos: number; carregando: number; com_erro: number;
  abriram: number; ate_o_fim: number;
  faltam: Array<{ nome: string | null; setor: string | null; partes: number | null; erro: ErroDaCarga | null; em: string | null }>;
  respostas: Array<{ nome: string | null; setor: string | null; texto: string; em: string }>;
}
export const lerPainel = () => rpc<PainelRetro>('fn_retro_painel');
export const registrarVideo = (v: VideoDaRetro, arquivo: string, duracaoS: number | null) => rpc<void>('fn_retro_video', {
  p_versao: v.versao, p_arquivo: arquivo, p_partes: v.partes, p_bytes: v.bytes, p_parte_bytes: v.parte_bytes, p_duracao_s: duracaoS,
});
export const carregarNosPcs = (ligar: boolean, janelaMin: number, setores: readonly string[] | null) =>
  rpc<void>('fn_retro_carregar', { p_ligar: ligar, p_janela_min: janelaMin, p_setores: setores });
/** `quando` nulo = agora. */
export const liberar = (sim: boolean, quando: string | null = null) => rpc<void>('fn_retro_liberar', { p_liberar: sim, p_quando: quando });

/** «Ana Clara Souza» → «Ana». */
export function primeiroNome(nome: string | null | undefined): string {
  return (nome ?? '').trim().split(/\s+/)[0] ?? '';
}
