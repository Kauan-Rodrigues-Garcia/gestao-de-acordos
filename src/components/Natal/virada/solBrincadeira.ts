/**
 * As contas da brincadeira do sol (`SolDaSaudacao.tsx`), puras para os testes:
 * o giro de arrastar em círculo, o mergulho no mar (o pôr do sol) e o
 * descanso com as zoeiras.
 */
import type { MarNaTela } from './praiaCanal';

// ── Giro no arrasto ──────────────────────────────────────────────────────────

/** A diferença entre dois ângulos, no menor caminho (−π a π). */
export function desvioAngular(antes: number, agora: number): number {
  let d = agora - antes;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

/** Quanto o globo acelera (rad/s) por radiano que o arrasto vira. */
export const TURBO_POR_VOLTA = 2.4;
/** O teto do giro extra, e quanto dele sobra a cada segundo. */
export const TURBO_MAX = 26;
export const TURBO_FREIO = 0.45;

/**
 * O giro extra depois de um quadro: o mouse virando (em círculo) soma, e o
 * resto vai freando. `virou` é o quanto a direção do movimento girou (rad).
 */
export function turboDepois(turbo: number, virou: number, dt: number): number {
  const t = turbo * Math.pow(TURBO_FREIO, dt) + virou * TURBO_POR_VOLTA;
  return Math.max(-TURBO_MAX, Math.min(TURBO_MAX, t));
}

// ── O pôr do sol no mar ──────────────────────────────────────────────────────

export const AFUNDA_MS = 1900;
export const SUBMERSO_MS = 1500;
export const NASCE_MS = 1300;

export type FaseDoMergulho = { fase: 'afundando' | 'submerso' | 'nascendo'; k: number } | { fase: 'fim' };

/** Em que parte do mergulho estamos, `t` ms depois de tocar a água. */
export function mergulhoEm(t: number): FaseDoMergulho {
  if (t < AFUNDA_MS) return { fase: 'afundando', k: t / AFUNDA_MS };
  if (t < AFUNDA_MS + SUBMERSO_MS) return { fase: 'submerso', k: (t - AFUNDA_MS) / SUBMERSO_MS };
  if (t < AFUNDA_MS + SUBMERSO_MS + NASCE_MS) return { fase: 'nascendo', k: (t - AFUNDA_MS - SUBMERSO_MS) / NASCE_MS };
  return { fase: 'fim' };
}

/** O sol solto (centro `x, y`, raio `r`) está encostando na água, devagar o bastante para mergulhar? */
export function tocouNoMar(x: number, y: number, r: number, velocidade: number, mar: MarNaTela | null): boolean {
  if (!mar) return false;
  if (velocidade > 700) return false;
  if (x < mar.esq + 8 || x > mar.dir) return false;
  // da borda de baixo do sol encostando na água até ele já meio dentro dela
  return y + r >= mar.linha - 6 && y <= mar.linha + r;
}

// ── O descanso e as zoeiras ──────────────────────────────────────────────────

/** Depois de brincar, o sol descansa esse tanto (sem relógio: só as zoeiras dão a dica). */
export const PAUSA_MS = 5 * 60_000;

export const descansando = (agora: number, brincouEm: number | null) => brincouEm !== null && agora - brincouEm < PAUSA_MS;

export const ZOEIRAS_DO_SOL = [
  'O sol também precisa de férias! ☀️',
  'Protetor solar e meta batida, hein! 🧴📈',
  'Shhh… o sol tá tomando uma água de coco. 🥥',
  'O sol foi dar um mergulho. Volta daqui a pouquinho! 🌊',
  'Acabou o recreio! Bora pros acordos! 💼',
  'Ei! O chefe tá olhando… disfarça! 👀',
  'Sol cansado. Tenta de novo mais tarde! 😎',
  'Primeiro bate a meta, depois pega um bronze! 🏖️',
  'Esse sol não é bola de praia, viu? 🏐❌',
  'Tá muito quente pra brincar agora… 🥵',
] as const;

/** Uma zoeira sorteada, sem repetir a última (`anterior`). `sorte` em [0, 1). */
export function sortearZoeira(anterior: number, sorte: number): number {
  let i = Math.floor(sorte * ZOEIRAS_DO_SOL.length);
  if (i === anterior) i = (i + 1) % ZOEIRAS_DO_SOL.length;
  return i;
}
