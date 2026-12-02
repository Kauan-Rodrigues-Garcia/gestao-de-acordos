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

// ── A carga e a onda de choque ───────────────────────────────────────────────
/*
 * Cleber, 02/12/2026: «se ficar segurando o sol parado muito tempo, ele vai
 * juntando energia, ficando branco e soltando brilho, e solta uma onda de
 * choque que faz a escuridão sumir; e o sol volta para o lugar».
 */

/** Segurando com o mouse quase parado (menos que isso de folga) conta como parado. */
export const FOLGA_PARADO_PX = 10;
/** Parado há tanto tempo, começa a carregar. */
export const ESPERA_CARGA_MS = 350;
/** De vazio a cheio, segurando parado. */
export const CARGA_S = 2.4;
/** Mexeu ou largou: a carga escapa nesse ritmo (por segundo). */
export const DESCARGA_POR_S = 1.6;

/** A carga (0 a 1) depois de um quadro. `paradoMs`: há quanto tempo está segurando parado (`null`: não está). */
export function cargaDepois(carga: number, paradoMs: number | null, dt: number): number {
  const c = paradoMs !== null && paradoMs >= ESPERA_CARGA_MS ? carga + dt / CARGA_S : carga - dt * DESCARGA_POR_S;
  return Math.max(0, Math.min(1, c));
}

// ── As sombras que seguem o sol ──────────────────────────────────────────────

/** Até essa distância do sol os cards fazem sombra (mais longe, a noite já engoliu). */
export const ALCANCE_DA_SOMBRA = 900;

export interface SombraDoCartao { x: number; y: number; desfoque: number; opacidade: number }

/**
 * A sombra de um card (centro `cx, cy`) com o sol em `sx, sy`: cai para o lado
 * oposto ao sol, mais comprida e mais fraca quanto mais longe. `null`: longe
 * demais (sem sombra).
 */
export function sombraDoCartao(cx: number, cy: number, sx: number, sy: number): SombraDoCartao | null {
  const dx = cx - sx, dy = cy - sy;
  const d = Math.hypot(dx, dy);
  if (d >= ALCANCE_DA_SOMBRA) return null;
  const ux = d > 0.5 ? dx / d : 0, uy = d > 0.5 ? dy / d : 1;
  const L = Math.max(6, Math.min(34, d * 0.06));
  return {
    x: ux * L,
    y: uy * L,
    desfoque: 10 + L * 0.7,
    opacidade: 0.55 * (1 - d / ALCANCE_DA_SOMBRA),
  };
}

export interface SombraNaAreia { desvio: number; estica: number; opacidade: number }

/**
 * A sombra de um objeto da praia (pé em `x`, chão em `chao`, na tela) com o
 * sol em `sx, sy`: corre para o lado oposto ao sol e estica quanto mais baixo
 * e de lado ele está. Sol abaixo da areia: a sombra quase some.
 */
export function sombraNaAreia(x: number, chao: number, sx: number, sy: number): SombraNaAreia {
  const dx = x - sx;
  const alto = chao - sy;
  if (alto <= 0) return { desvio: 0, estica: 1, opacidade: 0.25 };
  const k = dx / Math.max(40, alto);
  return {
    desvio: Math.max(-22, Math.min(22, k * 10)),
    estica: 1 + Math.min(1.4, Math.abs(k) * 0.6),
    opacidade: 1,
  };
}
