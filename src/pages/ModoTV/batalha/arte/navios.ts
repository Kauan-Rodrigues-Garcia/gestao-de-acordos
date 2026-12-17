/**
 * navios.ts — a frota, vista de cima.
 *
 * De cima porque o barco pode estar em pé ou deitado no tabuleiro: é o mesmo
 * desenho, só girado. Todos olham para a direita, centrados em (0,0), numa
 * casa de lado 100: quem chama escala.
 */
import { bola, brilho, caixa, dado, estrela, LAMPADAS, pinta, poligono, TAU, TINTA, type G } from './pincel';

export const NOMES_DOS_BARCOS = ['Patinho', 'Lancha', 'Rebocador', 'Cruzeiro'];

function casco(g: G, c: number, l: number, popa = 16): void {
  const x0 = -c / 2, x1 = c / 2, b = l / 2;
  g.beginPath();
  g.moveTo(x0 + popa, -b);
  g.lineTo(x1 - l * 0.95, -b);
  g.quadraticCurveTo(x1 - l * 0.2, -b * 0.92, x1, 0);
  g.quadraticCurveTo(x1 - l * 0.2, b * 0.92, x1 - l * 0.95, b);
  g.lineTo(x0 + popa, b);
  g.quadraticCurveTo(x0, b, x0, b - popa);
  g.lineTo(x0, -b + popa);
  g.quadraticCurveTo(x0, -b, x0 + popa, -b);
  g.closePath();
}

/** O pisca-pisca na borda. `t` em segundos faz piscar; parado, fica aceso. */
function luzes(g: G, pontos: [number, number][], t: number): void {
  pontos.forEach(([x, y], i) => {
    const cor = LAMPADAS[i % 5], a = 0.55 + 0.45 * Math.sin(t * 5 + i * 1.7);
    brilho(g, x, y, 13, cor, 0.65 * a);
    bola(g, x, y, 3.4);
    pinta(g, `rgba(${cor},${0.6 + 0.4 * a})`, 1.6);
  });
}

function borda(c: number, l: number, passo: number): [number, number][] {
  const r: [number, number][] = [];
  for (let x = -c / 2 + 22; x < c / 2 - l * 0.8; x += passo) r.push([x, -l / 2 + 4], [x, l / 2 - 4]);
  return r;
}

function boia(g: G, x: number, y: number, r: number): void {
  bola(g, x, y, r * 0.74);
  pinta(g, null, r * 0.62 + 4);
  bola(g, x, y, r * 0.74);
  pinta(g, null, r * 0.62, '#fff6e6');
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.arc(x, y, r * 0.74, (i * TAU) / 4 - 0.36, (i * TAU) / 4 + 0.36);
    g.lineWidth = r * 0.62; g.strokeStyle = '#e8414f'; g.lineCap = 'butt'; g.stroke();
  }
}

function patinho(g: G): void {
  // Uma casa só: o patinho de borracha com gorro, olhando para quem joga.
  g.beginPath(); g.moveTo(-38, 2); g.quadraticCurveTo(-46, -12, -36, -16); g.quadraticCurveTo(-26, -8, -16, -8);
  g.bezierCurveTo(10, -14, 36, -2, 36, 14); g.bezierCurveTo(34, 38, -28, 42, -36, 16); g.closePath();
  pinta(g, '#ffd23e', 4.5);
  g.beginPath(); g.moveTo(-16, 12); g.bezierCurveTo(-4, 0, 14, 4, 12, 16); g.bezierCurveTo(8, 28, -12, 26, -16, 12); g.closePath();
  pinta(g, '#f7b21e', 3.5);
  bola(g, 14, -14, 20); pinta(g, '#ffd23e', 4.5);
  g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(6, -20, 6, 4, -0.6, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(30, -18); g.quadraticCurveTo(47, -16, 46, -9); g.quadraticCurveTo(38, -4, 29, -7); g.closePath(); pinta(g, '#ff8a2b', 3.5);
  bola(g, 20, -18, 3.6); g.fillStyle = TINTA; g.fill();
  bola(g, 21.3, -19.2, 1.3); g.fillStyle = '#fff'; g.fill();
  g.beginPath(); g.moveTo(-4, -26); g.quadraticCurveTo(4, -48, -18, -44); g.quadraticCurveTo(4, -58, 30, -30); g.closePath(); pinta(g, '#e8414f', 3.5);
  g.save(); g.translate(13, -29); g.rotate(0.12); caixa(g, -20, -5, 40, 10, 5); pinta(g, '#fff6e6', 3); g.restore();
  bola(g, -18, -43, 5.5); pinta(g, '#fff6e6', 3);
}

function lancha(g: G, t: number): void {
  const c = 184, l = 66;
  for (const y of [-13, 13]) { caixa(g, -c / 2 - 10, y - 8, 20, 16, 4); pinta(g, '#3b3f5c', 3.5); }
  casco(g, c, l); pinta(g, '#e8414f', 5);
  g.save(); casco(g, c, l); g.clip();
  g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-c / 2, -l / 2, c, 11);
  g.fillStyle = 'rgba(26,20,48,.16)'; g.fillRect(-c / 2, l / 2 - 12, c, 12);
  g.restore();
  g.save(); g.translate(-9, 0); casco(g, c - 46, l - 24, 10); g.restore(); pinta(g, '#fff3d9', 3.5);
  poligono(g, [[42, -6], [66, -2.5], [66, 2.5], [42, 6]]); pinta(g, '#ffd23e', 2.5);
  g.beginPath(); g.moveTo(16, -22); g.quadraticCurveTo(40, 0, 16, 22); g.lineTo(3, 18); g.quadraticCurveTo(20, 0, 3, -18); g.closePath(); pinta(g, '#7fdcff', 3.5);
  g.beginPath(); g.moveTo(14, -14); g.quadraticCurveTo(24, -6, 25, -2); pinta(g, null, 3, 'rgba(255,255,255,.9)');
  for (const y of [-11, 11]) { caixa(g, -30, y - 9, 20, 18, 5); pinta(g, '#2f9be0', 3); caixa(g, -34, y - 9, 8, 18, 4); pinta(g, '#1d78b8', 3); }
  caixa(g, -62, -18, 18, 36, 5); pinta(g, '#2f9be0', 3);
  luzes(g, borda(c, l, 30), t);
}

function rebocador(g: G, t: number): void {
  const c = 284, l = 78;
  casco(g, c, l, 22); pinta(g, '#1f9d68', 5);
  g.save(); casco(g, c, l, 22); g.clip();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-c / 2, -l / 2, c, 12);
  g.fillStyle = 'rgba(26,20,48,.2)'; g.fillRect(-c / 2, l / 2 - 13, c, 13);
  g.restore();
  g.save(); g.translate(-9, 0); casco(g, c - 46, l - 26, 14); pinta(g, '#d79a5e', 3.5); casco(g, c - 46, l - 26, 14); g.clip();
  g.strokeStyle = 'rgba(110,62,28,.45)'; g.lineWidth = 2;
  for (let y = -22; y <= 22; y += 9) { g.beginPath(); g.moveTo(-c / 2, y); g.lineTo(c / 2, y); g.stroke(); }
  g.restore();
  // Cabine amarela, chaminé, caixas de presente e a boia.
  caixa(g, -34, -23, 70, 46, 8); pinta(g, '#ffd23e', 4);
  caixa(g, 18, -18, 13, 36, 4); pinta(g, '#7fdcff', 3);
  caixa(g, -26, -17, 34, 34, 6); pinta(g, '#f7b21e', 3);
  bola(g, -9, 0, 12); pinta(g, '#e8414f', 4); bola(g, -9, 0, 6); pinta(g, '#3b2436', 2.5);
  for (const [x, y, cor, fita] of [[-92, -10, '#e8414f', '#fff6e6'], [-74, 12, '#2f9be0', '#ffd23e'], [-104, 13, '#9a63d8', '#fff6e6']] as const) {
    caixa(g, x - 10, y - 9, 20, 18, 3); pinta(g, cor, 3);
    g.fillStyle = fita; g.fillRect(x - 2, y - 7.5, 4, 15); g.fillRect(x - 8.5, y - 2, 17, 4);
  }
  boia(g, 72, 0, 16);
  luzes(g, borda(c, l, 34), t);
}

function cruzeiro(g: G, t: number): void {
  const c = 386, l = 84;
  casco(g, c, l, 26); pinta(g, '#26407f', 5);
  g.save(); g.translate(-4, 0); casco(g, c - 16, l - 13, 22); g.restore(); pinta(g, '#fffaf0', 3);
  g.save(); g.translate(-12, 0); casco(g, c - 56, l - 32, 15); pinta(g, '#dca468', 3.5); casco(g, c - 56, l - 32, 15); g.clip();
  g.strokeStyle = 'rgba(110,62,28,.35)'; g.lineWidth = 2;
  for (let x = -c / 2; x < c / 2; x += 13) { g.beginPath(); g.moveTo(x, -40); g.lineTo(x, 40); g.stroke(); }
  g.restore();
  // Piscina, duas chaminés, a ponte de comando e a árvore no convés.
  caixa(g, -152, -17, 72, 34, 13); pinta(g, '#fffaf0', 3.5);
  caixa(g, -145, -11, 58, 22, 9); pinta(g, '#35c9e8', 3);
  g.beginPath(); g.moveTo(-134, -2); g.quadraticCurveTo(-126, -8, -118, -2); g.quadraticCurveTo(-110, 4, -102, -2); pinta(g, null, 3, 'rgba(255,255,255,.85)');
  caixa(g, -62, -22, 108, 44, 9); pinta(g, '#fffaf0', 4);
  for (const x of [-38, 0]) {
    bola(g, x, 0, 16); pinta(g, '#e8414f', 4); bola(g, x, 0, 11); pinta(g, '#fff6e6', 2.5); bola(g, x, 0, 6.5); pinta(g, '#3b2436', 2.5);
  }
  caixa(g, 26, -18, 15, 36, 5); pinta(g, '#7fdcff', 3);
  for (const [r, cor] of [[19, '#1d7c50'], [13, '#259160'], [7, '#36b87c']] as const) { estrela(g, 76, 0, r, r * 0.72, 9); pinta(g, cor, 2.5); }
  estrela(g, 76, 0, 6.5, 3, 5); pinta(g, '#ffd84d', 2);
  estrela(g, 124, 0, 11, 5, 5, 0); pinta(g, '#ffd23e', 3);
  luzes(g, borda(c, l, 32), t);
}

/**
 * O barquinho de quem acertou e ainda não afundou: SEMPRE o mesmo, deitado, numa
 * casa só. O barco de verdade ali contaria o tamanho e para que lado ele segue.
 */
function barquinho(g: G): void {
  casco(g, 84, 52, 13); pinta(g, '#dd9256', 4.5);
  g.save(); casco(g, 84, 52, 13); g.clip();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-42, -26, 84, 8);
  g.restore();
  g.save(); g.translate(-5, 0); casco(g, 62, 34, 8); pinta(g, '#a5693c', 3.5); g.restore();
  for (const x of [-22, -3]) { caixa(g, x - 5, -17, 10, 34, 3); pinta(g, '#f4cb96', 3); }
  bola(g, 16, 0, 5.5); pinta(g, '#e8414f', 3);
}

/** Uma folha à parte para chamuscar só o barco, sem manchar a água em volta. */
let folha: HTMLCanvasElement | null = null;

/** Cor apagada e fuligem por cima, só onde tem barco. `lado` = quanto cabe, em casas. */
function chamuscar(g: G, x: number, y: number, casa: number, lado: number, semente: number, desenhar: (f: G) => void): void {
  const k = g.getTransform().a || 1, px = Math.ceil(casa * lado * k);
  folha ??= document.createElement('canvas');
  folha.width = px; folha.height = px;
  const f = folha.getContext('2d')!;
  f.setTransform(k, 0, 0, k, px / 2, px / 2);
  desenhar(f);
  f.globalCompositeOperation = 'source-atop';
  f.fillStyle = 'rgba(72,58,70,.3)'; f.fillRect(-casa * lado, -casa * lado, casa * lado * 2, casa * lado * 2);
  const r = dado(semente * 31 + 7), manchas = Math.round(1 + lado * 2);
  for (let i = 0; i < manchas; i++) {
    const mx = (r() - 0.5) * casa * lado * 0.85, my = (r() - 0.5) * casa * lado * 0.85, raio = casa * (0.1 + r() * 0.14);
    const d = f.createRadialGradient(mx, my, 0, mx, my, raio);
    d.addColorStop(0, 'rgba(26,18,32,.62)'); d.addColorStop(0.6, 'rgba(26,18,32,.3)'); d.addColorStop(1, 'rgba(20,14,26,0)');
    f.fillStyle = d; f.fillRect(mx - raio, my - raio, raio * 2, raio * 2);
  }
  f.globalCompositeOperation = 'source-over';
  g.drawImage(folha, x - px / k / 2, y - px / k / 2, px / k, px / k);
}

export function desenharBarquinhoQueimado(g: G, x: number, y: number, casa: number, semente: number): void {
  chamuscar(g, x, y, casa, 1, semente, f => {
    f.scale(casa / 88, casa / 88); f.rotate(-0.16); barquinho(f);
    // O rombo na borda, com a beirada ainda quente.
    estrela(f, 12, 24, 11, 6, 7, 0.3); pinta(f, '#241a2c', 3, '#e0763a');
    f.beginPath(); f.moveTo(10, 8); f.lineTo(2, 1); f.lineTo(5, -6); f.lineTo(-4, -13); pinta(f, null, 2.6);
    f.rotate(0.16); f.scale(88 / casa, 88 / casa);
  });
}

/** O barco inteiro, depois de afundado: ele mesmo, um pouco queimado. */
export function desenharBarcoQueimado(g: G, tamanho: number, x: number, y: number, casa: number, emPe: boolean, semente: number): void {
  chamuscar(g, x, y, casa, tamanho + 0.2, semente, f => desenharBarco(f, tamanho, 0, 0, casa, emPe));
}

/** Um barco inteiro, centrado em (x, y). `casa` = lado da casa em pixels do palco. */
export function desenharBarco(g: G, tamanho: number, x: number, y: number, casa: number, emPe: boolean, t = 0): void {
  g.save();
  g.translate(x, y);
  // O patinho tem cara: nunca vira de lado.
  if (emPe && tamanho > 1) g.rotate(-Math.PI / 2);
  g.scale(casa / 100, casa / 100);
  [patinho, lancha, rebocador, cruzeiro][tamanho - 1]?.(g, t);
  g.restore();
}

/** A mina que estava escondida. */
export function desenharMina(g: G, x: number, y: number, r: number): void {
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + 0.2;
    g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.lineTo(x + Math.cos(a) * r * 1.32, y + Math.sin(a) * r * 1.32);
    pinta(g, null, r * 0.34);
    bola(g, x + Math.cos(a) * r * 1.32, y + Math.sin(a) * r * 1.32, r * 0.15); pinta(g, '#8d93b8', r * 0.09);
  }
  bola(g, x, y, r); pinta(g, '#3b3f5c', r * 0.16);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x - r * 0.36, y - r * 0.42, r * 0.28, r * 0.17, -0.6, 0, TAU); g.fill();
  // Olhos bravos e sorriso torto: é desenho animado.
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(x + s * r * 0.12, y - r * 0.1); g.lineTo(x + s * r * 0.58, y - r * 0.34); g.quadraticCurveTo(x + s * r * 0.62, y + r * 0.14, x + s * r * 0.34, y + r * 0.14);
    g.quadraticCurveTo(x + s * r * 0.14, y + r * 0.12, x + s * r * 0.12, y - r * 0.1); g.closePath(); pinta(g, '#ffd23e', r * 0.08);
    bola(g, x + s * r * 0.32, y, r * 0.08); g.fillStyle = TINTA; g.fill();
  }
  g.beginPath(); g.moveTo(x - r * 0.36, y + r * 0.44); g.quadraticCurveTo(x, y + r * 0.7, x + r * 0.4, y + r * 0.34); pinta(g, null, r * 0.1, '#fff6e6');
}
