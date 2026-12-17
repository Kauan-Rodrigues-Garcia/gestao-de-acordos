/**
 * pincel.ts — o traço da Batalha Naval.
 *
 * O mesmo jeito da abertura da retrospectiva do Cob Cofen (15/12/2026): forma
 * chapada, contorno grosso em tinta roxa-escura, luz quente por cima. Tudo em
 * vetor no canvas: nítido em qualquer TV e sem nenhuma imagem para baixar.
 */
export type G = CanvasRenderingContext2D;

export const TINTA = '#1a1430';
export const TAU = Math.PI * 2;

export const entre = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mistura = (a: number, b: number, p: number) => a + (b - a) * p;
export const trecho = (t: number, a: number, b: number) => entre((t - a) / (b - a));
export const sai = (p: number) => 1 - Math.pow(1 - p, 3);
export const suave = (p: number) => p * p * (3 - 2 * p);
/** Passa do ponto e volta: o «pulo» das coisas que chegam. */
export const mola = (p: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};

/** Sorteio de ENFEITE (posição de estrela, janela acesa): a mesma semente dá sempre o mesmo desenho. */
export function dado(semente: number): () => number {
  let s = semente | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pinta(g: G, cor: string | CanvasGradient | null, linha = 3, traco = TINTA): void {
  if (cor) { g.fillStyle = cor; g.fill(); }
  if (linha) {
    g.lineWidth = linha; g.strokeStyle = traco; g.lineJoin = 'round'; g.lineCap = 'round';
    g.stroke();
  }
}

export function caixa(g: G, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

export function bola(g: G, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
}

export function poligono(g: G, pontos: readonly (readonly [number, number])[]): void {
  g.beginPath();
  pontos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

export function brilho(g: G, x: number, y: number, r: number, rgb: string, a: number): void {
  if (a <= 0) return;
  const d = g.createRadialGradient(x, y, 0, x, y, r);
  d.addColorStop(0, `rgba(${rgb},${a})`);
  d.addColorStop(0.45, `rgba(${rgb},${a * 0.35})`);
  d.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = d;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** Estrela de `n` pontas (n grande e `dentro` perto de 1 = balão de gibi). */
export function estrela(g: G, x: number, y: number, fora: number, dentro: number, n: number, giro = -Math.PI / 2, torto?: () => number): void {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = (i % 2 ? dentro : fora) * (torto ? 0.82 + torto() * 0.36 : 1);
    const a = giro + (i * Math.PI) / n;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
}

export function degrade(g: G, y0: number, y1: number, cores: readonly [number, string][]): CanvasGradient {
  const d = g.createLinearGradient(0, y0, 0, y1);
  for (const [p, c] of cores) d.addColorStop(p, c);
  return d;
}

/** Pisca-pisca: as cores do fio de Natal, em rgb para o brilho. */
export const LAMPADAS = ['255,77,94', '255,214,77', '77,206,255', '120,255,110', '255,150,60'];
