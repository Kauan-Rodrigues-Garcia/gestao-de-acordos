/**
 * A virada do ano (Cleber, 30/11/2026): o tema de Natal ganha uma segunda
 * fase em dezembro. Não é um tema novo nem uma liberação nova: quem já abriu o
 * presente do Natal continua com o tema, e as peças trocam de roupa —
 *
 *   - o trenzinho sai, e no alto do Analítico entra a roda-gigante da virada
 *     (`roda/`), com duas pessoas (de qualquer setor, desde 11/12) em cada cabine;
 *   - o chalé de Acordos vira a ceia: todo mundo reunido, presentes abertos,
 *     e a TV contando o tempo para 2027 (`chale/Ceia.tsx`);
 *   - o Dashboard ganha o céu da virada: confete no lugar da neve, fogos de
 *     vez em quando e a contagem regressiva (`CeuDaVirada.tsx`).
 *
 * A operação trabalha até 21/12; quem não sai de férias continua vendo o tema
 * até o fim do ano.
 *
 * Quando: a partir de 1º/12/2026 (meia-noite de Brasília). Antes disso, e
 * para conferir, `?virada=1` liga neste navegador e `?virada=0` desliga (fica
 * guardado até o próximo `?virada=`).
 */
import { useSyncExternalStore } from 'react';

/** 01/12/2026 00:00 em Brasília (03:00 UTC). */
export const INICIO_DA_VIRADA = Date.UTC(2026, 11, 1, 3, 0, 0);
/** 01/01/2027 00:00 em Brasília: a meia-noite da virada. */
export const MEIA_NOITE_2027 = Date.UTC(2027, 0, 1, 3, 0, 0);

const CHAVE = 'natal:virada';

type Escolha = 'sim' | 'nao' | null;

function lerEscolha(): Escolha {
  try {
    const url = new URLSearchParams(window.location.search).get('virada');
    if (url === '1' || url === '0') {
      const v: Escolha = url === '1' ? 'sim' : 'nao';
      localStorage.setItem(CHAVE, v);
      return v;
    }
    const v = localStorage.getItem(CHAVE);
    return v === 'sim' || v === 'nao' ? v : null;
  } catch { return null; }
}

/** A fase pura: a escolha do navegador manda; sem ela, a data. */
export function ehVirada(agoraMs: number, escolha: Escolha): boolean {
  if (escolha) return escolha === 'sim';
  return agoraMs >= INICIO_DA_VIRADA;
}

let escolha: Escolha = typeof window !== 'undefined' ? lerEscolha() : null;
let virada = ehVirada(Date.now(), escolha);
const ouvintes = new Set<() => void>();
let relogio = 0;

function conferir() {
  const agora = ehVirada(Date.now(), escolha);
  if (agora === virada) return;
  virada = agora;
  for (const f of ouvintes) f();
}

function assinar(f: () => void) {
  ouvintes.add(f);
  // A meia-noite do dia 1º chega com a página aberta: confere de minuto em minuto.
  if (ouvintes.size === 1) relogio = window.setInterval(conferir, 60_000);
  return () => {
    ouvintes.delete(f);
    if (ouvintes.size === 0) window.clearInterval(relogio);
  };
}

/** Estamos na virada? (`false` no Natal de novembro.) */
export function useVirada(): boolean {
  return useSyncExternalStore(assinar, () => virada, () => false);
}

/** Fora do React. */
export const viradaAgora = () => virada;

/** Só para teste: troca a escolha deste navegador. */
export function escolherVirada(v: Escolha) {
  escolha = v;
  try { if (v) localStorage.setItem(CHAVE, v); else localStorage.removeItem(CHAVE); } catch { /* modo privado */ }
  conferir();
}
