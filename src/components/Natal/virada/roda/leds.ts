/**
 * Os LEDs da roda-gigante (01/12/2026, Cleber: «umas LEDzinhas… tem umas rodas
 * gigantes que têm uns LEDs que ficam fazendo desenhos»). Inspirado nas rodas
 * de LED de verdade (a do Pacific Park, em Santa Mônica, e a do Navy Pier, em
 * Chicago): os raios são fileiras de LEDs que fazem PROGRAMAS — pulso que sai
 * do centro, estrela piscando, catavento girando, arco-íris.
 *
 * Desempenho: cada desenho é uma CAMADA (um `<svg>` parado com os LEDs que
 * acendem juntos), e a camada só anima a opacidade — a placa de vídeo faz.
 * Os programas são a «trilha» de cada camada: os intervalos em que ela fica
 * acesa num ciclo de `CICLO_S` segundos. As trilhas viram `@keyframes`
 * gerados aqui (`cssDosLeds`), todas com a mesma duração, então andam juntas.
 */

/** Raios da roda (fileiras de LED) e LEDs por raio. */
export const RAIOS_LED = 16;
/** Onde ficam os LEDs ao longo do raio (fração do raio da roda), do centro para fora. */
export const ANEIS = [0.3, 0.44, 0.58, 0.72, 0.86] as const;
/** O ciclo dos programas. */
export const CICLO_S = 24;
/** A subida e a descida de cada acender (s). */
const RAMPA = 0.07;

export interface Led { x: number; y: number; cor: string }
export interface Camada { id: string; leds: Led[]; trilha: [number, number][] }

const CORES_DOS_ANEIS = ['#FFC21A', '#FF7A1A', '#FF3D8B', '#9B5CFF', '#16B4FF'];
/* Cores fortes: a roda não tem fundo, e o LED precisa aparecer no branco e no preto. */
const COR_A = '#FF3D8B';
const COR_B = '#16B4FF';
const COR_CATAVENTO = '#FFB300';

/** O LED do raio `j`, anel `k`, numa roda de raio `r` com centro `c`. */
export function posicao(j: number, k: number, r: number, c: number) {
  const a = (j / RAIOS_LED) * Math.PI * 2;
  const d = ANEIS[k] * r;
  return { x: c + Math.sin(a) * d, y: c - Math.cos(a) * d };
}

const arcoIris = (j: number) => `hsl(${Math.round((j / RAIOS_LED) * 360)} 92% 56%)`;

/** Junta intervalos que se encostam ou se cruzam. */
export function juntar(iv: [number, number][]): [number, number][] {
  const s = [...iv].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [a, b] of s) {
    const u = out[out.length - 1];
    if (u && a <= u[1] + RAMPA * 2) u[1] = Math.max(u[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** As camadas e os programas. */
export function camadasDosLeds(r: number, c: number): Camada[] {
  const todos = (cor: (j: number, k: number) => string, filtro: (j: number, k: number) => boolean) => {
    const leds: Led[] = [];
    for (let j = 0; j < RAIOS_LED; j++) for (let k = 0; k < ANEIS.length; k++) if (filtro(j, k)) leds.push({ ...posicao(j, k, r, c), cor: cor(j, k) });
    return leds;
  };
  const camadas: Camada[] = [];

  // 1) Pulso do centro (0–6 s): os anéis acendem de dentro para fora, três vezes.
  ANEIS.forEach((_, k) => {
    const trilha: [number, number][] = [];
    for (let p = 0; p < 3; p++) trilha.push([p * 2 + k * 0.26, p * 2 + k * 0.26 + 0.55]);
    // e no fim do arco-íris, o pulso volta para dentro, uma vez (fecha o ciclo)
    trilha.push([22.6 + (ANEIS.length - 1 - k) * 0.22, 22.6 + (ANEIS.length - 1 - k) * 0.22 + 0.4]);
    camadas.push({ id: `anel${k}`, leds: todos(() => CORES_DOS_ANEIS[k], (_j, kk) => kk === k), trilha: juntar(trilha) });
  });

  // 2) Estrela (6–12 s): raios pares e ímpares se revezam, cada vez mais rápido.
  const pares: [number, number][] = [], impares: [number, number][] = [];
  let t = 6, passo = 0.5, vez = 0;
  while (t < 11.9) {
    (vez % 2 ? impares : pares).push([t, t + passo * 0.8]);
    t += passo; vez++;
    passo = Math.max(0.18, passo * 0.93);
  }
  camadas.push({ id: 'pares', leds: todos(() => COR_A, j => j % 2 === 0), trilha: juntar(pares) });
  camadas.push({ id: 'impares', leds: todos(() => COR_B, j => j % 2 === 1), trilha: juntar(impares) });

  // 3) Catavento (12–18 s): os braços em espiral giram (4 grupos em sequência).
  for (let s = 0; s < 4; s++) {
    const trilha: [number, number][] = [];
    for (let m = 0; m < 10; m++) trilha.push([12 + m * 0.6 + s * 0.15, 12 + m * 0.6 + s * 0.15 + 0.2]);
    camadas.push({ id: `cata${s}`, leds: todos(() => COR_CATAVENTO, (j, k) => (j + k) % 4 === s), trilha });
  }

  // 4) Arco-íris (18–22,6 s): todos os raios acesos, cada um numa cor.
  camadas.push({ id: 'arco', leds: todos(j => arcoIris(j), () => true), trilha: [[18.1, 22.5]] });

  return camadas;
}

const pct = (s: number) => `${((Math.min(CICLO_S, Math.max(0, s)) / CICLO_S) * 100).toFixed(3)}%`;

/** Os `@keyframes` de uma trilha: apagado, sobe, aceso, desce. */
export function quadrosDaTrilha(nome: string, trilha: [number, number][]): string {
  const q: string[] = ['0% { opacity: 0; }'];
  for (const [a, b] of trilha) {
    q.push(`${pct(a)} { opacity: 0; }`, `${pct(a + RAMPA)} { opacity: 1; }`, `${pct(b)} { opacity: 1; }`, `${pct(b + RAMPA)} { opacity: 0; }`);
  }
  q.push('100% { opacity: 0; }');
  return `@keyframes ${nome} { ${q.join(' ')} }`;
}

/** O CSS de todas as camadas (classe `vr-led-<id>`). */
export function cssDosLeds(camadas: Camada[]): string {
  return camadas.map(c => `${quadrosDaTrilha(`vr-led-${c.id}`, c.trilha)}\n.vr-led-${c.id} { animation-name: vr-led-${c.id}; }`).join('\n');
}
