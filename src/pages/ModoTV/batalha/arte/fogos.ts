/**
 * fogos.ts — os fogos da virada, atrás do tabuleiro.
 *
 * Cada fogo é uma conta do tempo (nada de lista de partículas para atualizar):
 * dá para pular quadro num PC fraco sem o desenho se perder.
 */
import { bola, brilho, dado, estrela, sai, TAU, trecho, type G } from './pincel';

export interface Fogo { ini: number; x: number; y: number; raio: number; cor: string; cor2: string; tipo: 'flor' | 'anel' | 'chuva' | 'estrela'; semente: number }

const PARES: [string, string][] = [
  ['255,214,77', '255,255,255'], ['255,92,120', '255,214,77'], ['98,220,255', '255,255,255'],
  ['150,255,130', '255,240,150'], ['214,130,255', '255,170,220'], ['255,160,70', '255,240,180'],
];
const TIPOS: Fogo['tipo'][] = ['flor', 'anel', 'chuva', 'flor', 'estrela'];
const SUBIDA = 0.75;
export const DURACAO_DO_FOGO = 3;

export function novoFogo(ini: number, sorte: () => number = Math.random): Fogo {
  const [cor, cor2] = PARES[Math.floor(sorte() * PARES.length)];
  return {
    ini, cor, cor2, x: 260 + sorte() * 1440, y: 46 + sorte() * 92, raio: 70 + sorte() * 62,
    tipo: TIPOS[Math.floor(sorte() * TIPOS.length)], semente: Math.floor(sorte() * 1e6),
  };
}

/** Desenha o fogo no instante `t` (segundos). Devolve falso quando acabou. */
export function desenharFogo(g: G, f: Fogo, t: number): boolean {
  const u = t - f.ini;
  if (u < 0) return true;
  if (u > DURACAO_DO_FOGO) return false;
  if (u < SUBIDA) {
    const p = sai(u / SUBIDA), y = 250 + (f.y - 250) * p, x = f.x + Math.sin(u * 16) * 2.5;
    g.strokeStyle = `rgba(${f.cor},.75)`; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(f.x, y + 30 * (1 - p) + 8); g.stroke();
    bola(g, x, y, 4); g.fillStyle = '#fff'; g.fill();
    return true;
  }
  const v = u - SUBIDA, vida = DURACAO_DO_FOGO - SUBIDA, p = v / vida;
  const abre = sai(trecho(v, 0, 0.9)), some = 1 - trecho(p, 0.5, 1), cai = f.tipo === 'chuva' ? 70 * p * p : 22 * p * p;
  brilho(g, f.x, f.y, f.raio * 1.7, f.cor, 0.5 * (1 - trecho(v, 0, 0.7)) + 0.12 * some);
  if (v < 0.16) { bola(g, f.x, f.y, 16 + v * 130); g.fillStyle = `rgba(255,255,255,${1 - v / 0.16})`; g.fill(); }

  const n = f.tipo === 'anel' ? 18 : f.tipo === 'chuva' ? 20 : 16;
  const camadas = f.tipo === 'flor' ? [1, 0.58] : [1];
  const r = dado(f.semente);
  g.lineCap = 'round';
  camadas.forEach((k, c) => {
    const cor = c ? f.cor2 : f.cor;
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + c * 0.2 + f.semente, d = f.raio * k * (f.tipo === 'estrela' ? (i % 2 ? 0.55 : 1.05) : 0.9 + r() * 0.2);
      const x = f.x + Math.cos(a) * d * abre, y = f.y + Math.sin(a) * d * abre + cai;
      const rabo = f.tipo === 'anel' ? 0.82 : 0.52 + 0.4 * p;
      const pisca = p > 0.45 ? 0.5 + 0.5 * Math.sin(t * 34 + i * 2.4) : 1;
      g.strokeStyle = `rgba(${cor},${0.8 * some})`; g.lineWidth = (f.tipo === 'chuva' ? 3 : 4.2) * (1 - p * 0.5);
      g.beginPath(); g.moveTo(f.x + Math.cos(a) * d * abre * rabo, f.y + Math.sin(a) * d * abre * rabo + cai * 0.7); g.lineTo(x, y); g.stroke();
      g.fillStyle = `rgba(255,255,255,${some * pisca})`;
      if (f.tipo === 'estrela') { estrela(g, x, y, 7, 3, 4); g.fill(); } else { bola(g, x, y, 3.2 * (1 - p * 0.4)); g.fill(); }
    }
  });
  return true;
}
