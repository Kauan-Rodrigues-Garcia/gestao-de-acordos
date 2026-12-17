/**
 * mesa.ts — o tabuleiro: a moldura de madeira, a água e o que já aconteceu em
 * cada casa. Parado: só é redesenhado quando uma casa muda. Fogo, mira e
 * explosões são da camada viva (`motor.ts`).
 */
import { centro, lugarDoBarco, type Geometria } from '../regras';
import type { Afundado, Tiro } from '../tipos';
import { desenharBarco, desenharMina } from './navios';
import { bola, brilho, caixa, dado, degrade, estrela, LAMPADAS, mistura, pinta, TAU, TINTA, type G } from './pincel';

const MOLDURA = 44;

function madeira(g: G, x: number, y: number, w: number, h: number, deitada: boolean, semente: number): void {
  caixa(g, x, y, w, h, 12);
  pinta(g, deitada ? degrade(g, y, y + h, [[0, '#d99a5c'], [0.5, '#bf7d43'], [1, '#95582c']]) : '#b97840', 5);
  g.save(); caixa(g, x, y, w, h, 12); g.clip();
  const r = dado(semente);
  g.strokeStyle = 'rgba(92,48,20,.4)'; g.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) {
    const k = (i + 0.6) / 5.2, v = r() * 6;
    g.beginPath();
    if (deitada) { g.moveTo(x, y + h * k); for (let a = 0; a < w + 60; a += 60) g.lineTo(x + a, y + h * k + Math.sin(a * 0.013 + v) * 2.6); }
    else { g.moveTo(x + w * k, y); for (let a = 0; a < h + 60; a += 60) g.lineTo(x + w * k + Math.sin(a * 0.013 + v) * 2.6, y + a); }
    g.stroke();
  }
  g.fillStyle = 'rgba(255,240,210,.35)';
  if (deitada) g.fillRect(x, y + 3, w, 4); else g.fillRect(x + 3, y, 4, h);
  g.restore();
}

function agua(g: G, m: Geometria): void {
  g.save();
  g.shadowColor = 'rgba(4,10,40,.55)'; g.shadowBlur = 34; g.shadowOffsetY = 16;
  caixa(g, m.x - MOLDURA, m.y - MOLDURA, m.largura + MOLDURA * 2, m.altura + MOLDURA * 2, 20);
  g.fillStyle = '#0d2f66'; g.fill();
  g.restore();
  g.fillStyle = degrade(g, m.y, m.y + m.altura, [[0, '#1fa3cf'], [0.5, '#1483bd'], [1, '#0f62a3']]);
  g.fillRect(m.x - 4, m.y - 4, m.largura + 8, m.altura + 8);
  const r = dado(m.linhas * 100 + m.colunas), folga = Math.max(2, m.casa * 0.035), raio = m.casa * 0.16;
  for (let l = 0; l < m.linhas; l++) for (let c = 0; c < m.colunas; c++) {
    const x = m.x + c * m.casa + folga, y = m.y + l * m.casa + folga, w = m.casa - folga * 2;
    caixa(g, x, y, w, w, raio);
    g.fillStyle = (l + c) % 2 ? 'rgba(140,232,255,.2)' : 'rgba(140,232,255,.31)';
    g.fill();
    // A luz em cima e a sombra embaixo: a casa parece um botão de água.
    g.save(); caixa(g, x, y, w, w, raio); g.clip();
    g.fillStyle = 'rgba(235,252,255,.36)'; caixa(g, x, y - w * 0.9, w, w, raio); g.fill();
    g.fillStyle = 'rgba(6,40,92,.22)'; caixa(g, x, y + w * 0.91, w, w, raio); g.fill();
    g.restore();
    if (r() > 0.62) {
      const ox = x + w * (0.3 + r() * 0.4), oy = y + w * (0.35 + r() * 0.35), s = m.casa * 0.14;
      g.beginPath(); g.moveTo(ox - s, oy); g.quadraticCurveTo(ox - s / 2, oy - s * 0.6, ox, oy); g.quadraticCurveTo(ox + s / 2, oy + s * 0.45, ox + s, oy);
      pinta(g, null, 2.4, 'rgba(235,252,255,.5)');
    }
  }
}

function rotulos(g: G, m: Geometria): void {
  const corpo = Math.min(30, m.casa * 0.42);
  g.font = `${corpo}px "Lilita One", "Baloo 2", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const escreve = (t: string, x: number, y: number) => {
    g.fillStyle = 'rgba(74,36,14,.75)'; g.fillText(t, x, y + 2.4);
    g.fillStyle = '#fff1cf'; g.fillText(t, x, y);
  };
  for (let c = 0; c < m.colunas; c++) escreve(String(c + 1), m.x + (c + 0.5) * m.casa, m.y - MOLDURA / 2 + 1);
  for (let l = 0; l < m.linhas; l++) escreve(String.fromCharCode(65 + l), m.x - MOLDURA / 2, m.y + (l + 0.5) * m.casa + 1);
}

function moldura(g: G, m: Geometria): void {
  const x = m.x - MOLDURA, y = m.y - MOLDURA, w = m.largura + MOLDURA * 2, h = m.altura + MOLDURA * 2;
  madeira(g, x, m.y - 12, MOLDURA, m.altura + 24, false, 3);
  madeira(g, m.x + m.largura, m.y - 12, MOLDURA, m.altura + 24, false, 5);
  madeira(g, x - 8, y, w + 16, MOLDURA, true, 7);
  madeira(g, x - 8, m.y + m.altura, w + 16, MOLDURA, true, 9);
  caixa(g, m.x - 2, m.y - 2, m.largura + 4, m.altura + 4, 8); pinta(g, null, 5);
  // Corda enrolada e parafuso em cada canto.
  for (const [cx, cy] of [[x + 14, y + MOLDURA / 2], [x + w - 14, y + MOLDURA / 2], [x + 14, y + h - MOLDURA / 2], [x + w - 14, y + h - MOLDURA / 2]]) {
    for (let i = -2; i <= 2; i++) { caixa(g, cx + i * 9 - 5, cy - MOLDURA / 2 - 5, 10, MOLDURA + 10, 5); pinta(g, i % 2 ? '#f5dfae' : '#e6c787', 3); }
  }
}

/** Altura do fio: acima da moldura, para as lâmpadas não taparem os números. */
const yDoFio = (m: Geometria) => m.y - MOLDURA - 32;

/** O fio de pisca-pisca por cima da moldura. O motor acende e apaga por cima. */
export function lampadasDaMoldura(m: Geometria): { x: number; y: number; cor: string }[] {
  const r: { x: number; y: number; cor: string }[] = [];
  const vaos = Math.max(5, Math.round(m.largura / 190)), y0 = yDoFio(m) + 4;
  for (let v = 0; v < vaos; v++) {
    const a = m.x + (m.largura / vaos) * v, b = a + m.largura / vaos;
    for (let i = 0; i < 4; i++) {
      const u = (i + 0.5) / 4;
      r.push({ x: mistura(a, b, u), y: y0 + 4 * u * (1 - u) * 18, cor: LAMPADAS[(v * 4 + i) % 5] });
    }
  }
  return r;
}

function fio(g: G, m: Geometria): void {
  const vaos = Math.max(5, Math.round(m.largura / 190)), y0 = yDoFio(m);
  for (let v = 0; v <= vaos; v++) { caixa(g, m.x + (m.largura / vaos) * v - 5, y0 - 5, 10, 40, 4); pinta(g, '#95582c', 3); }
  g.beginPath(); g.moveTo(m.x, y0);
  for (let v = 1; v <= vaos; v++) g.quadraticCurveTo(m.x + (m.largura / vaos) * (v - 0.5), y0 + 36, m.x + (m.largura / vaos) * v, y0);
  pinta(g, null, 3);
  for (const { x, y, cor } of lampadasDaMoldura(m)) {
    caixa(g, x - 4, y - 5, 8, 7, 2); pinta(g, '#2a2f40', 2);
    g.beginPath(); g.ellipse(x, y + 8, 6, 8.5, 0, 0, TAU); pinta(g, `rgb(${cor})`, 2.5);
  }
}

// ── O que já aconteceu em cada casa ──────────────────────────────────────────

function marcaAgua(g: G, x: number, y: number, c: number): void {
  caixa(g, x - c * 0.465, y - c * 0.465, c * 0.93, c * 0.93, c * 0.16);
  g.fillStyle = 'rgba(5,40,96,.5)'; g.fill();
  for (const [r, a] of [[0.33, 0.55], [0.2, 0.95]] as const) {
    g.beginPath(); g.ellipse(x, y, c * r, c * r * 0.82, 0, 0, TAU);
    pinta(g, null, c * 0.06, `rgba(226,248,255,${a})`);
  }
  bola(g, x, y, c * 0.065); g.fillStyle = '#e2f8ff'; g.fill();
}

function marcaAcerto(g: G, x: number, y: number, c: number, semente: number): void {
  caixa(g, x - c * 0.465, y - c * 0.465, c * 0.93, c * 0.93, c * 0.16);
  pinta(g, degrade(g, y - c / 2, y + c / 2, [[0, '#ff9a4a'], [1, '#d8392f']]), c * 0.05);
  // Tábuas quebradas: acertou madeira. Não diz para que lado o barco segue.
  const r = dado(semente * 13 + 5);
  for (let i = 0; i < 3; i++) {
    g.save(); g.translate(x + (r() - 0.5) * c * 0.36, y + c * 0.16 + (r() - 0.5) * c * 0.2); g.rotate(r() * Math.PI);
    caixa(g, -c * 0.25, -c * 0.06, c * 0.5, c * 0.12, 3); pinta(g, i % 2 ? '#c98750' : '#e0a566', c * 0.04);
    g.restore();
  }
}

function marcaBomba(g: G, x: number, y: number, c: number): void {
  caixa(g, x - c * 0.465, y - c * 0.465, c * 0.93, c * 0.93, c * 0.16);
  pinta(g, degrade(g, y - c / 2, y + c / 2, [[0, '#5d4b7d'], [1, '#2a1f48']]), c * 0.05);
  estrela(g, x, y, c * 0.42, c * 0.29, 9, 0.2); pinta(g, '#1a1430', 0);
  desenharMina(g, x, y, c * 0.2);
}

/** O tabuleiro vazio. Caro (sombra, um degradê por casa): o motor guarda pronto. */
export function desenharTabuleiro(g: G, m: Geometria): void {
  agua(g, m);
  moldura(g, m);
  rotulos(g, m);
  fio(g, m);
  g.strokeStyle = TINTA;
}

/** O que os tiros já mostraram, por cima do tabuleiro vazio. */
export function desenharMarcas(g: G, m: Geometria, tiros: readonly Tiro[], afundados: readonly Afundado[]): void {
  const naufragio = new Set(afundados.flatMap(a => a.casas));
  for (const t of tiros) {
    const { x, y } = centro(m, t.casa);
    if (naufragio.has(t.casa)) continue;
    if (t.r === 'agua') marcaAgua(g, x, y, m.casa);
    else if (t.r === 'bomba') marcaBomba(g, x, y, m.casa);
    else marcaAcerto(g, x, y, m.casa, t.casa);
  }
  for (const a of afundados) {
    const b = lugarDoBarco(m, a.casas), comp = a.casas.length * m.casa * 0.96, larg = m.casa * 0.96;
    g.save();
    caixa(g, b.x - (b.emPe ? larg : comp) / 2, b.y - (b.emPe ? comp : larg) / 2, b.emPe ? larg : comp, b.emPe ? comp : larg, m.casa * 0.22);
    pinta(g, degrade(g, b.y - comp / 2, b.y + comp / 2, [[0, '#ffd76a'], [1, '#f29a2e']]), m.casa * 0.06);
    brilho(g, b.x, b.y, comp * 0.5, '255,255,220', 0.5);
    g.restore();
    desenharBarco(g, b.tamanho, b.x, b.y, m.casa * 0.9, b.emPe);
  }
}
