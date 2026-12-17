/**
 * cenario.ts — a baía na noite de Réveillon: céu, cidade, farol, mar.
 *
 * Desenhado UMA vez (o canvas do fundo não anima): o PC da TV paga por ele só
 * quando a tela muda de tamanho. O que mexe mora em outras camadas.
 */
import {
  bola, brilho, caixa, dado, degrade, entre, estrela, LAMPADAS, pinta, poligono, TAU, TINTA, type G,
} from './pincel';

export const LARGURA = 1920;
export const ALTURA = 1080;
/** A linha do mar. */
export const HORIZONTE = 236;
/** De onde sai a luz do farol (a camada do facho usa). */
export const LUZ_DO_FAROL = { x: 78, y: 96 };

function ceu(g: G): void {
  g.fillStyle = degrade(g, 0, HORIZONTE + 20, [[0, '#0a1033'], [0.45, '#22245f'], [0.78, '#5b3a85'], [1, '#d8668a']]);
  g.fillRect(0, 0, LARGURA, HORIZONTE + 20);
  brilho(g, 1080, HORIZONTE + 40, 620, '255,170,110', 0.42);
  const r = dado(11);
  for (let i = 0; i < 130; i++) {
    const y = r() * 170, a = 0.25 + r() * 0.7;
    g.fillStyle = `rgba(255,255,255,${a * (1 - y / 230)})`;
    bola(g, r() * LARGURA, y, 0.9 + r() * 1.5);
    g.fill();
  }
  for (const [x, y, s] of [[392, 40, 7], [930, 30, 6], [1290, 62, 8], [1500, 26, 6]] as const) {
    g.fillStyle = 'rgba(255,246,214,.95)';
    estrela(g, x, y, s, s * 0.3, 4);
    g.fill();
  }
  brilho(g, 1800, 78, 170, '255,240,200', 0.38);
  bola(g, 1800, 78, 42);
  pinta(g, '#fdf1c9', 0);
  g.fillStyle = 'rgba(224,196,140,.5)';
  for (const [x, y, s] of [[1788, 66, 9], [1814, 90, 7], [1808, 58, 4], [1786, 94, 4]] as const) { bola(g, x, y, s); g.fill(); }
}

function nuvem(g: G, x: number, y: number, s: number, cor: string): void {
  g.beginPath();
  g.moveTo(x - 70 * s, y);
  g.bezierCurveTo(x - 92 * s, y - 24 * s, x - 52 * s, y - 40 * s, x - 38 * s, y - 24 * s);
  g.bezierCurveTo(x - 26 * s, y - 56 * s, x + 24 * s, y - 52 * s, x + 26 * s, y - 24 * s);
  g.bezierCurveTo(x + 50 * s, y - 42 * s, x + 88 * s, y - 20 * s, x + 70 * s, y);
  g.closePath();
  g.fillStyle = cor;
  g.fill();
}

function morros(g: G): void {
  g.beginPath();
  g.moveTo(0, HORIZONTE);
  g.bezierCurveTo(120, 150, 210, 175, 330, 205);
  g.bezierCurveTo(400, 150, 452, 96, 492, 100);
  g.bezierCurveTo(540, 106, 556, 190, 640, 205);
  g.bezierCurveTo(800, 170, 900, 200, 1060, 205);
  g.bezierCurveTo(1250, 160, 1420, 190, 1560, 196);
  g.bezierCurveTo(1700, 140, 1820, 176, 1920, 160);
  g.lineTo(1920, HORIZONTE + 4);
  g.lineTo(0, HORIZONTE + 4);
  g.closePath();
  g.fillStyle = degrade(g, 90, HORIZONTE, [[0, '#2d2766'], [1, '#593a80']]);
  g.fill();
}

function predio(g: G, x: number, w: number, h: number, cor: string, n: number, topo = 0): void {
  const y = HORIZONTE - h;
  if (topo === 1) { poligono(g, [[x, y + 1], [x + w / 2, y - 20], [x + w, y + 1]]); pinta(g, cor, 2.5); }
  if (topo === 2) {
    g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y - 24); pinta(g, null, 3);
    brilho(g, x + w / 2, y - 25, 14, '255,80,90', 0.8);
    bola(g, x + w / 2, y - 25, 2.6); pinta(g, '#ff6b74', 0);
  }
  if (topo === 3) { caixa(g, x + w * 0.22, y - 11, w * 0.36, 13, 2); pinta(g, cor, 2.5); }
  caixa(g, x, y, w, h + 6, 3);
  pinta(g, cor, 3);
  g.fillStyle = 'rgba(255,255,255,.08)';
  g.fillRect(x + 2, y + 2, w * 0.22, h);
  const r = dado(n * 77 + 3);
  const cols = Math.max(2, Math.floor(w / 13)), lins = Math.floor((h - 10) / 14);
  const px = (w - 8) / cols;
  for (let l = 0; l < lins; l++) for (let c = 0; c < cols; c++) {
    const acesa = r() > 0.36;
    g.fillStyle = acesa ? (r() > 0.2 ? '#ffd676' : '#9fe3ff') : 'rgba(10,10,40,.45)';
    g.fillRect(x + 5 + c * px, y + 8 + l * 14, px - 4, 8);
  }
}

function letreiro(g: G, x: number, y: number, texto: string, rgb: string, corpo: number): void {
  g.font = `${corpo}px "Lilita One", "Baloo 2", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(texto).width;
  brilho(g, x, y, w * 0.75, rgb, 0.55);
  for (const dx of [-w * 0.34, w * 0.34]) { g.beginPath(); g.moveTo(x + dx, y + corpo * 0.4); g.lineTo(x + dx, y + corpo); pinta(g, null, 3); }
  g.lineWidth = 7; g.strokeStyle = TINTA; g.lineJoin = 'round';
  g.strokeText(texto, x, y);
  g.fillStyle = `rgb(${rgb})`;
  g.fillText(texto, x, y);
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.save(); g.beginPath(); g.rect(x - w, y - corpo, w * 2, corpo * 0.78); g.clip(); g.fillText(texto, x, y); g.restore();
}

function rodaGigante(g: G, x: number, y: number, r: number): void {
  poligono(g, [[x - 5, y], [x + 5, y], [x + 30, HORIZONTE + 4], [x + 20, HORIZONTE + 4], [x, y + 14], [x - 20, HORIZONTE + 4], [x - 30, HORIZONTE + 4]]);
  pinta(g, '#e9e4ff', 2.5);
  bola(g, x, y, r); pinta(g, null, 7); bola(g, x, y, r); pinta(g, null, 3, '#ffe08a');
  bola(g, x, y, r * 0.74); pinta(g, null, 2, 'rgba(255,224,138,.7)');
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + 0.13, cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r;
    g.beginPath(); g.moveTo(x, y); g.lineTo(cx, cy); pinta(g, null, 1.6, 'rgba(255,255,255,.55)');
    const cor = LAMPADAS[i % 5];
    brilho(g, cx, cy, 15, cor, 0.6);
    caixa(g, cx - 5.5, cy - 2, 11, 11, 4); pinta(g, `rgb(${cor})`, 2);
  }
  bola(g, x, y, 7); pinta(g, '#ff5a6a', 2.5);
}

function arvore(g: G, x: number, base: number, h: number): void {
  brilho(g, x, base - h * 0.6, h * 0.9, '255,220,120', 0.35);
  caixa(g, x - h * 0.06, base - h * 0.14, h * 0.12, h * 0.16, 2); pinta(g, '#8d5730', 2.5);
  for (const [t, w, c] of [[0.12, 0.36, '#1d7c50'], [0.36, 0.28, '#259160'], [0.6, 0.2, '#2fa870']] as const) {
    poligono(g, [[x - h * w, base - h * t], [x, base - h * (t + 0.4)], [x + h * w, base - h * t]]);
    pinta(g, c, 2.5);
  }
  const r = dado(Math.round(x));
  for (let i = 0; i < 16; i++) {
    const k = r(), yy = base - h * (0.16 + k * 0.72), largura = h * 0.3 * (1 - k) * (r() * 2 - 1);
    const cor = LAMPADAS[i % 5];
    brilho(g, x + largura, yy, 9, cor, 0.7);
    bola(g, x + largura, yy, 2.3); pinta(g, `rgb(${cor})`, 0);
  }
  brilho(g, x, base - h * 1.02, h * 0.34, '255,230,140', 0.9);
  estrela(g, x, base - h * 1.02, h * 0.1, h * 0.045, 5); pinta(g, '#ffd84d', 2);
}

function farol(g: G): void {
  g.beginPath();
  g.moveTo(-20, HORIZONTE + 46);
  g.bezierCurveTo(0, HORIZONTE - 26, 60, HORIZONTE - 34, 110, HORIZONTE - 22);
  g.bezierCurveTo(170, HORIZONTE - 10, 190, HORIZONTE + 26, 214, HORIZONTE + 40);
  g.closePath();
  pinta(g, '#3f3a63', 4);
  g.fillStyle = 'rgba(255,255,255,.1)';
  poligono(g, [[30, HORIZONTE - 14], [70, HORIZONTE - 24], [60, HORIZONTE + 6], [24, HORIZONTE + 14]]); g.fill();
  const { x, y } = LUZ_DO_FAROL, topo = y + 18, base = HORIZONTE - 16;
  const borda = (yy: number) => 15 + ((yy - topo) / (base - topo)) * 11;
  const faixas = 5, passo = (base - topo) / faixas;
  for (let i = 0; i < faixas; i++) {
    const a = topo + i * passo, b = a + passo;
    poligono(g, [[x - borda(a), a], [x + borda(a), a], [x + borda(b), b], [x - borda(b), b]]);
    pinta(g, i % 2 ? '#fff6e6' : '#e8414f', 0);
  }
  poligono(g, [[x + 4, topo], [x + borda(topo), topo], [x + borda(base), base], [x + 9, base]]);
  g.fillStyle = 'rgba(26,20,48,.2)'; g.fill();
  poligono(g, [[x - borda(topo), topo], [x + borda(topo), topo], [x + borda(base), base], [x - borda(base), base]]);
  pinta(g, null, 3.5);
  caixa(g, x - 6, base - 22, 12, 22, 6); pinta(g, '#5b3320', 2.5);
  brilho(g, x, y, 90, '255,232,150', 0.75);
  caixa(g, x - 12, y - 14, 24, 28, 3); pinta(g, '#ffe68f', 3);
  g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x, y + 14); pinta(g, null, 2);
  caixa(g, x - 21, topo - 6, 42, 8, 3); pinta(g, '#fff6e6', 3);
  g.beginPath(); g.moveTo(x - 17, y - 13); g.quadraticCurveTo(x, y - 40, x + 17, y - 13); g.closePath(); pinta(g, '#e8414f', 3);
  bola(g, x, y - 31, 4); pinta(g, '#ffd84d', 2.5);
}

function mar(g: G): void {
  g.fillStyle = degrade(g, HORIZONTE, ALTURA, [[0, '#8c4f93'], [0.05, '#3f4c9f'], [0.2, '#1f5aa6'], [0.6, '#15488c'], [1, '#0d2f66']]);
  g.fillRect(0, HORIZONTE, LARGURA, ALTURA - HORIZONTE);
  // A lua e a cidade riscadas na água.
  const r = dado(29);
  for (let i = 0; i < 46; i++) {
    const k = r(), y = HORIZONTE + 6 + k * 420, w = (14 + r() * 60) * (0.5 + k);
    g.fillStyle = `rgba(255,238,190,${0.5 * (1 - k) + 0.06})`;
    caixa(g, 1800 - w / 2 + (r() - 0.5) * 60 * (0.4 + k), y, w, 3 + k * 3, 3); g.fill();
  }
  for (let i = 0; i < 70; i++) {
    const x = 220 + r() * 1500, y = HORIZONTE + 4 + r() * 46;
    g.fillStyle = `rgba(${LAMPADAS[(i + 1) % 5]},${0.32 * (1 - (y - HORIZONTE) / 60)})`;
    caixa(g, x, y, 10 + r() * 30, 2.6, 2); g.fill();
  }
  // Marolas de desenho: o «til» claro com a sombra embaixo.
  for (let i = 0; i < 120; i++) {
    const k = Math.pow(r(), 0.8), y = HORIZONTE + 40 + k * (ALTURA - HORIZONTE - 50), x = r() * LARGURA, s = 10 + k * 22;
    g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s / 2, y - s * 0.42, x, y); g.quadraticCurveTo(x + s / 2, y + s * 0.3, x + s, y - 1);
    pinta(g, null, 2 + k * 1.6, `rgba(150,214,255,${0.14 + 0.16 * entre(1 - k)})`);
  }
}

export function desenharCenario(g: G): void {
  ceu(g);
  nuvem(g, 640, 92, 1.15, 'rgba(74,62,130,.55)');
  nuvem(g, 1180, 64, 0.85, 'rgba(74,62,130,.5)');
  nuvem(g, 1560, 118, 1.25, 'rgba(94,66,134,.55)');
  nuvem(g, 260, 70, 0.9, 'rgba(74,62,130,.45)');
  morros(g);
  mar(g);
  brilho(g, 980, HORIZONTE, 760, '255,190,120', 0.2);
  const CIDADE: [number, number, number, string, number][] = [
    [560, 46, 74, '#4a3f86', 3], [612, 58, 104, '#3b3574', 2], [676, 44, 62, '#574794', 0], [724, 66, 122, '#443a80', 0],
    [796, 40, 80, '#5a4a98', 1], [842, 74, 96, '#3b3574', 3], [922, 48, 132, '#4d418b', 2], [976, 62, 88, '#40377b', 0],
    [1044, 84, 116, '#4a3f86', 0], [1134, 44, 78, '#5a4a98', 1], [1184, 58, 108, '#3b3574', 3], [1248, 46, 66, '#524492', 0],
    [1300, 64, 92, '#443a80', 2], [1370, 44, 58, '#5a4a98', 3],
  ];
  CIDADE.forEach(([x, w, h, c, t], i) => predio(g, x, w, h, c, i + 1, t));
  letreiro(g, 1086, HORIZONTE - 134, '2027', '255,214,77', 34);
  rodaGigante(g, 1470, 168, 54);
  // A orla: calçadão, areia e a árvore da praça.
  g.beginPath();
  g.moveTo(430, HORIZONTE + 6); g.bezierCurveTo(760, HORIZONTE - 8, 1300, HORIZONTE - 8, 1640, HORIZONTE + 6);
  g.lineTo(1640, HORIZONTE + 9); g.bezierCurveTo(1300, HORIZONTE + 16, 760, HORIZONTE + 16, 430, HORIZONTE + 9); g.closePath();
  pinta(g, '#f2cf9a', 3);
  arvore(g, 520, HORIZONTE + 4, 92);
  farol(g);
}

/** Uma fita de onda que repete de ponta a ponta: o CSS a empurra de lado sem redesenhar nada. */
export function desenharOnda(g: G, w: number, h: number, periodo: number, cor: string, crista: string): void {
  g.clearRect(0, 0, w, h);
  const caminho = () => {
    g.beginPath();
    g.moveTo(-periodo, h * 0.5);
    for (let x = -periodo; x < w + periodo; x += periodo) {
      g.bezierCurveTo(x + periodo * 0.25, h * 0.04, x + periodo * 0.4, h * 0.1, x + periodo * 0.5, h * 0.42);
      g.bezierCurveTo(x + periodo * 0.62, h * 0.62, x + periodo * 0.82, h * 0.62, x + periodo, h * 0.5);
    }
  };
  caminho();
  g.lineTo(w + periodo, h); g.lineTo(-periodo, h); g.closePath();
  g.fillStyle = cor; g.fill();
  caminho();
  pinta(g, null, 4, crista);
}
