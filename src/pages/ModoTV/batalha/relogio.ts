/**
 * relogio.ts — a hora do banco, igual em todas as telas.
 *
 * O relógio de cada PC está adiantado ou atrasado, às vezes minutos. Como cada
 * cena tem hora marcada (`roteiro.ts`), todo mundo precisa ler a mesma hora: a
 * do banco. Toda resposta traz a hora dela; o meio do caminho entre a pergunta e
 * a resposta diz quanto falta para o relógio daqui. Erro máximo: metade da ida e
 * volta, então vale a resposta mais rápida.
 *
 * A base é `performance.now()`: acertar o relógio do Windows no meio do jogo não
 * mexe em nada.
 */

export interface Acerto { desvio: number; volta: number; em: number }

/** Depois de um tempo os cristais se afastam: a medida velha vai valendo menos. */
const PERDE_POR_MS = 0.0001;

/** Qual medida vale: a que já tinha, ou a que acabou de chegar? (pura, para o teste) */
export function escolher(atual: Acerto | null, nova: Acerto): Acerto {
  if (!atual) return nova;
  const incerteza = atual.volta + (nova.em - atual.em) * PERDE_POR_MS;
  // As duas não podem estar certas ao mesmo tempo: o PC dormiu. A nova manda.
  const impossivel = Math.abs(nova.desvio - atual.desvio) > (incerteza + nova.volta) / 2 + 40;
  return nova.volta <= incerteza || impossivel ? nova : atual;
}

let acerto: Acerto | null = null;

/** `saida` e `chegada` em `performance.now()`. */
export function acertarRelogio(horaDoBanco: string | undefined, saida: number, chegada: number): void {
  const banco = Date.parse(horaDoBanco ?? '');
  if (Number.isFinite(banco)) acerto = escolher(acerto, { desvio: banco - (saida + chegada) / 2, volta: chegada - saida, em: chegada });
}

/** A hora do banco, em ms. Antes da primeira resposta, a deste PC. */
export const horaDoBanco = () => performance.now() + (acerto ? acerto.desvio : Date.now() - performance.now());

/** Quando, no `performance.now()` daqui, o banco marca esta hora. */
export const aquiQuando = (hora: number) => performance.now() + hora - horaDoBanco();

/** Dorme até o banco marcar esta hora. */
export const ate = (hora: number) => new Promise<void>(r => { setTimeout(r, Math.max(0, hora - horaDoBanco())); });
