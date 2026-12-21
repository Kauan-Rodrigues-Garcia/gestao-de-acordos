/**
 * servico.ts — a Batalha Naval conversando com o banco (migrations 20261217160000 e 20261221120000).
 *
 * Quem decide o que cada um pode, onde estão os barcos e o que cada tiro
 * acertou é o banco. Daqui só saem pedidos.
 *
 * No `npm run dev` as mesmas chamadas vão para um Postgres no próprio
 * computador (`bancoLocal.ts`), sem tocar na produção.
 */
import { supabase } from '@/lib/supabase';
import { assinarTabela } from '@/lib/realtime';
import { ESCUTAS_CANAL_PESSOAL, topicoPessoal } from '@/lib/canalPessoal';
import { LOCAL, transporteLocal } from './bancoLocal';
import { acertarRelogio } from './relogio';
import type { TiroNoAr } from './roteiro';
import type {
  CandidatoBatalha, ConfigBatalha, ControleBatalha, EstadoBatalha, Recomendado, RespostaTiro,
} from './tipos';

export type AvisoBatalha = { tipo: 'tiro'; tiro: TiroNoAr | null } | { tipo: 'fila' | 'partida' | 'mar' | 'bandeira' | 'convite' } | { tipo: 'mira'; casa: number };

export interface Transporte {
  rpc: <T>(nome: string, args: Record<string, unknown>) => Promise<T>;
  /** Ouve um tópico. `aoVoltar`: a conexão caiu e voltou, releia. Devolve o cancelar. */
  ouvir: (topico: string, aoAviso: (a: Record<string, unknown>) => void, aoVoltar: () => void) => () => void;
}

const transporteReal: Transporte = {
  async rpc<T>(nome: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await (supabase.rpc as unknown as (
      f: string, a: Record<string, unknown>,
    ) => Promise<{ data: T; error: { message: string } | null }>)(nome, args);
    if (error) throw new Error(error.message || 'Erro ao falar com o banco.');
    return data;
  },
  ouvir: (topico, aoAviso, aoVoltar) => assinarTabela(
    { topico, escutas: topico.startsWith('chat:') ? ESCUTAS_CANAL_PESSOAL : [{ sinal: 'batalha' }] },
    { onSinal: (payload, sinal) => { if (sinal === 'batalha') aoAviso((payload ?? {}) as Record<string, unknown>); }, onReconectado: aoVoltar },
  ),
};

const transporte = LOCAL ? transporteLocal : transporteReal;

const rpc = <T>(nome: string, args: Record<string, unknown> = {}) => transporte.rpc<T>(nome, args);

/** Toda resposta com a hora do banco acerta o relógio daqui (`relogio.ts`). */
async function comHora<T>(nome: string, args: Record<string, unknown>, hora: (r: T) => string | undefined): Promise<T> {
  const saida = performance.now(), r = await rpc<T>(nome, args);
  acertarRelogio(hora(r), saida, performance.now());
  return r;
}
const comEstado = <E extends EstadoBatalha | null>(nome: string, args: Record<string, unknown>) => comHora<E>(nome, args, r => r?.agora);
const comTiro = (nome: string, args: Record<string, unknown>) => comHora<RespostaTiro>(nome, args, r => r.estado?.agora);

/** Algumas perguntas curtas seguidas: a mais rápida dá a hora com poucos milésimos de erro. */
export async function afinarRelogio(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await comHora<string>('fn_batalha_hora', {}, h => h);
    await new Promise(r => { setTimeout(r, 200); });
  }
}

export function lerAviso(p: Record<string, unknown>): AvisoBatalha | null {
  if (p.tipo === 'mira') return Number.isInteger(p.casa) ? { tipo: 'mira', casa: p.casa as number } : null;
  if (p.tipo === 'tiro') {
    const { mar, n, casa, em } = p;
    const inteiro = Number.isInteger(mar) && Number.isInteger(n) && Number.isInteger(casa) && typeof em === 'string' && !Number.isNaN(Date.parse(em));
    return { tipo: 'tiro', tiro: inteiro ? { mar, n, casa, em } as TiroNoAr : null };
  }
  return ['fila', 'partida', 'mar', 'bandeira', 'convite'].includes(p.tipo as string) ? { tipo: p.tipo } as AvisoBatalha : null;
}

export const ouvirPartida = (id: string, aoAviso: (a: AvisoBatalha) => void, aoVoltar: () => void) =>
  transporte.ouvir(`batalha:${id}`, p => { const a = lerAviso(p); if (a) aoAviso(a); }, aoVoltar);
/** Só no teste local: a TV de verdade ouve pelo canal dela, em `TvPalco`. */
export const ouvirTvLocal = (painelId: string, aoAviso: (p: Record<string, unknown>) => void) =>
  transporte.ouvir(`tv-painel:${painelId}`, aoAviso, () => {});
export const ouvirConvites = (perfilId: string, aoConvite: () => void) =>
  transporte.ouvir(topicoPessoal(perfilId), aoConvite, aoConvite);

/** A migration ainda não está no banco? */
export const faltaNoBanco = (e: unknown) =>
  /does not exist|schema cache|PGRST20[25]|42883|Could not find the function/i.test(e instanceof Error ? e.message : '');

// ── O comando ────────────────────────────────────────────────────────────────

export const batalhaDoPainel = (painelId: string) => comEstado<ControleBatalha | null>('fn_batalha_do_painel', { p_painel: painelId });
export const lerControle = (id: string) => comEstado<ControleBatalha>('fn_batalha_controle', { p_partida: id });
export const listarCandidatos = async (painelId: string) =>
  (await rpc<CandidatoBatalha[] | null>('fn_batalha_candidatos', { p_painel: painelId })) ?? [];
export const criarBatalha = (painelId: string, config: ConfigBatalha, participantes: string[]) =>
  rpc<string>('fn_batalha_criar', { p_painel: painelId, p_config: config, p_participantes: participantes });
export const recomendados = async (id: string) =>
  (await rpc<Recomendado[] | null>('fn_batalha_recomendados', { p_partida: id })) ?? [];
export const darChance = (id: string, pessoas: string[], motivo: string, porValor = false) =>
  rpc<number>('fn_batalha_dar_chance', { p_partida: id, p_pessoas: pessoas, p_motivo: motivo, p_por_valor: porValor });
export type AcaoNaFila = 'primeiro' | 'subir' | 'descer' | 'remover' | 'adiar' | 'encerrar';
export const mexerNaFila = (vezId: string, acao: AcaoNaFila) => rpc<void>('fn_batalha_fila', { p_vez: vezId, p_acao: acao });
export const ajustar = (id: string, d: { pausada?: boolean; naTv?: boolean; som?: boolean; soNaTv?: boolean }) =>
  rpc<void>('fn_batalha_ajustar', { p_partida: id, p_pausada: d.pausada ?? null, p_na_tv: d.naTv ?? null, p_som: d.som ?? null, p_so_na_tv: d.soNaTv ?? null });
/** `tesouro`: esconder o barco do tesouro no mar novo, e o que ele vale. */
export const embaralhar = (id: string, tesouro: boolean, premio: string) =>
  rpc<void>('fn_batalha_embaralhar', { p_partida: id, p_especial: tesouro, p_premio_especial: premio });
export const incluirPessoas = (id: string, pessoas: string[]) => rpc<number>('fn_batalha_incluir', { p_partida: id, p_pessoas: pessoas });
export const tirarPessoa = (id: string, pessoa: string) => rpc<void>('fn_batalha_tirar', { p_partida: id, p_pessoa: pessoa });
export const anotarPremio = (vezId: string, premio: string) => rpc<void>('fn_batalha_anotar_premio', { p_vez: vezId, p_premio: premio });
export const encerrarBatalha = (id: string) => rpc<void>('fn_batalha_encerrar', { p_partida: id });

// ── Quem participa ───────────────────────────────────────────────────────────

export const minhasBatalhas = async () => (await comHora<EstadoBatalha[] | null>('fn_batalha_minhas', {}, r => r?.[0]?.agora)) ?? [];
export const verBatalha = (id: string) => comEstado<EstadoBatalha | null>('fn_batalha_ver', { p_partida: id });
export const atirar = (id: string, vezId: string, casa: number) =>
  comTiro('fn_batalha_atirar', { p_partida: id, p_vez: vezId, p_casa: casa });
export const mirar = (id: string, casa: number) => rpc<void>('fn_batalha_mirar', { p_partida: id, p_casa: casa });
export const marcarBandeira = (id: string, casa: number) =>
  rpc<{ ok: boolean; motivo?: string }>('fn_batalha_bandeira', { p_partida: id, p_casa: casa });

// ── A TV ─────────────────────────────────────────────────────────────────────

export const batalhaDaTv = (token: string) => comEstado<EstadoBatalha | null>('fn_tv_batalha', { p_token: token });
export const atirarDaTv = (token: string, vezId: string, casa: number) =>
  comTiro('fn_tv_batalha_atirar', { p_token: token, p_vez: vezId, p_casa: casa });
