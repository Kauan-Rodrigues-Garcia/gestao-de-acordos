/**
 * Os fogos do clique no fundo do Dashboard da virada (ideia de um operador,
 * Cleber 03/12/2026). As regras e as formas estão em `fogosRegras.ts`.
 *
 * Um canvas da tela toda, por cima do conteúdo e sem pegar clique, que só
 * existe enquanto tem fogo no ar (nada roda parado). As faíscas são um brilho
 * pronto carimbado com `drawImage`, como em `rojao.ts` — sem `shadowBlur`,
 * que pesa nos PCs da operação.
 */
import { useEffect } from 'react';
import {
  ABRE_MS, CHAVE_AVISOU, CHAVE_BRINCOU, CLIQUES_POR_RODADA, CORES_DA_FORMA, FAISCA_DA_FORMA, FIASCO_ENGASGA, FIASCO_SOBE_MS, RAIO_DA_FORMA, SOME_MS,
  ZOEIRAS_DOS_FOGOS, alturaDoFiasco, anguloDoFiasco, descansando, ehFundo, ordemDaRodada, oQueSai, pontoNoTempo, pontosDaForma,
  sortearZoeira, type Forma, type PontoDaForma,
} from './fogosRegras';
import { prepararPeido, somDoAssobio, somDoEstouro, somDoPeido } from './fogosSom';

const acaso = (min: number, max: number) => min + Math.random() * (max - min);
const saida = (k: number) => 1 - (1 - k) ** 3;

function lerBrincou(): number | null {
  try {
    const v = Number(localStorage.getItem(CHAVE_BRINCOU));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch { return null; }
}
function gravarBrincou(agora: number) {
  try { localStorage.setItem(CHAVE_BRINCOU, String(agora)); } catch { /* aba anônima: vale só nesta carga */ }
}

const brilhos = new Map<string, HTMLCanvasElement>();
function brilho(cor: string): HTMLCanvasElement {
  let c = brilhos.get(cor);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  // Miolo branco pequeno e a cor cheia até a metade: no tema claro a faísca
  // só de miolo branco some no fundo.
  d.addColorStop(0, '#FFFFFF');
  d.addColorStop(0.16, cor);
  d.addColorStop(0.5, cor.length === 7 ? `${cor}AA` : cor);
  d.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 16, 16);
  brilhos.set(cor, c);
  return c;
}

let fumacaPronta: HTMLCanvasElement | null = null;
function fumaca(): HTMLCanvasElement {
  if (fumacaPronta) return fumacaPronta;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  // Um cinza esverdeado: é fumaça de peido.
  d.addColorStop(0, 'rgba(150,160,130,0.9)');
  d.addColorStop(0.6, 'rgba(130,140,115,0.4)');
  d.addColorStop(1, 'rgba(120,128,110,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 32, 32);
  fumacaPronta = c;
  return c;
}

/**
 * O rojãozinho do fiasco, em traço de desenho animado: vareta, corpo listrado
 * e o cone. `ang` gira em volta do meio do corpo. Os outros fogos são só luz;
 * este precisa de corpo para a queda ter graça.
 */
function desenharRojao(cx: CanvasRenderingContext2D, x: number, y: number, ang: number, apagado: boolean) {
  cx.save();
  cx.globalAlpha = 1;
  cx.translate(x, y);
  cx.rotate(ang);
  cx.lineCap = 'round';
  cx.strokeStyle = '#8D6E63';
  cx.lineWidth = 2.2;
  cx.beginPath(); cx.moveTo(1.5, 6); cx.lineTo(1.5, 34); cx.stroke();
  cx.fillStyle = apagado ? '#9E5A5A' : '#E53935';
  cx.fillRect(-4.5, -12, 9, 20);
  cx.fillStyle = '#FFFFFF';
  cx.fillRect(-4.5, -5, 9, 4);
  cx.fillStyle = apagado ? '#B59B4A' : '#FFC107';
  cx.beginPath(); cx.moveTo(-5.5, -12); cx.lineTo(0, -21); cx.lineTo(5.5, -12); cx.closePath(); cx.fill();
  cx.strokeStyle = 'rgba(0,0,0,.35)';
  cx.lineWidth = 1;
  cx.strokeRect(-4.5, -12, 9, 20);
  cx.restore();
}

interface Rastro { x: number; y: number }
interface Subindo { tipo: 'sobe'; x: number; y0: number; y1: number; t0: number; dur: number; forma: Forma; rastro: Rastro[] }
interface Estouro { tipo: 'estouro'; x: number; y: number; t0: number; forma: Forma; pontos: (PontoDaForma & { jx: number; jy: number; fase: number })[] }
interface Faisca { tipo: 'faisca'; t0: number; x: number; y: number; vx: number; vy: number; vida: number; cor: string }
interface Fiasco { tipo: 'fiasco'; x: number; y0: number; topo: number; t0: number; engasgou: boolean; rastro: Rastro[]; ultimaFumaca: number }
interface Fumaca { tipo: 'fumaca'; x: number; y: number; t0: number; vx: number; vy: number }
type Coisa = Subindo | Estouro | Faisca | Fiasco | Fumaca;

/** Liga os fogos do clique; devolve o desliga. */
function ligarFogosNoClique(): () => void {
  let cv: HTMLCanvasElement | null = null, cx: CanvasRenderingContext2D | null = null;
  let w = 0, h = 0, rodando = false, vivo = true;
  let coisas: Coisa[] = [];
  /** O que nasce no meio do quadro (estouro, fumaça): entra na lista no fim dele. */
  let novas: Coisa[] = [];
  let ordem = ordemDaRodada(), n = 0, ultimoClique = 0, zoeiraVez = -1;
  /** O descanso (o `brincou-em` dele) que já ganhou a frase. */
  let avisouEm: number | null = (() => { try { return Number(localStorage.getItem(CHAVE_AVISOU)) || null; } catch { return null; } })();
  let balao: HTMLDivElement | null = null;

  const garantirCanvas = () => {
    if (!cv) {
      cv = document.createElement('canvas');
      cv.setAttribute('aria-hidden', 'true');
      cv.dataset.fogosNoClique = '';
      Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: '45' });
      document.body.appendChild(cv);
      cx = cv.getContext('2d');
    }
    if (!rodando) {
      w = window.innerWidth; h = window.innerHeight;
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      cx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  const carimbar = (img: HTMLCanvasElement, x: number, y: number, t: number, alfa: number) => {
    if (!cx || alfa <= 0) return;
    cx.globalAlpha = Math.min(1, alfa);
    cx.drawImage(img, x - t / 2, y - t / 2, t, t);
  };

  const estourar = (s: Subindo, agora: number) => {
    // Um tremor em cada ponto: faísca de verdade não sai em fila. No «2027», menos, senão o número embaralha.
    const j = s.forma === 'ano' ? 0.012 : 0.035;
    const pontos = pontosDaForma(s.forma).map(p => ({ ...p, jx: acaso(-j, j), jy: acaso(-j, j), fase: acaso(0, 6.28) }));
    novas.push({ tipo: 'estouro', x: s.x, y: s.y1, t0: agora, forma: s.forma, pontos });
    const cores = CORES_DA_FORMA[s.forma];
    for (let i = 0; i < 18; i++) {
      const a = acaso(0, Math.PI * 2), v = acaso(1.2, 2.6);
      novas.push({ tipo: 'faisca', t0: agora, x: s.x, y: s.y1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, cor: cores[i % cores.length] });
    }
    somDoEstouro();
  };

  const desenhar = (agora: number) => {
    if (!cx) return;
    cx.clearRect(0, 0, w, h);
    const seguem: Coisa[] = [];
    for (const c of coisas) {
      const t = agora - c.t0;
      switch (c.tipo) {
        case 'sobe': {
          const k = Math.min(1, t / c.dur);
          const y = c.y0 + (c.y1 - c.y0) * saida(k);
          const x = c.x + Math.sin(t / 70) * 1.2;
          c.rastro.unshift({ x, y });
          c.rastro.length = Math.min(c.rastro.length, 9);
          c.rastro.forEach((r, i) => carimbar(brilho('#FFD54F'), r.x, r.y, 9 - i * 0.6, 1 - i * 0.11));
          if (k >= 1) estourar(c, agora);
          else seguem.push(c);
          break;
        }
        case 'estouro': {
          if (t > SOME_MS) break;
          const p = pontoNoTempo(t), R = RAIO_DA_FORMA[c.forma], cores = CORES_DA_FORMA[c.forma];
          if (t < 160) {
            cx.globalAlpha = 0.5 * (1 - t / 160);
            const r = 30 + t * 0.25;
            cx.drawImage(brilho('#FFFFFF'), c.x - r, c.y - r, r * 2, r * 2);
          }
          for (const q of c.pontos) {
            const pisca = 0.72 + 0.28 * Math.sin(t / 55 + q.fase);
            const tam = FAISCA_DA_FORMA[c.forma] * (0.55 + 0.45 * p.luz) * (t < ABRE_MS ? 1.15 : 1);
            carimbar(brilho(cores[q.cor] ?? cores[0]), c.x + (q.x + q.jx) * R * p.abre, c.y + (q.y + q.jy) * R * p.abre + p.cai, tam, p.luz * pisca);
          }
          seguem.push(c);
          break;
        }
        case 'faisca': {
          c.x += c.vx; c.y += c.vy; c.vy += 0.04; c.vx *= 0.97; c.vy *= 0.97; c.vida -= 0.03;
          if (c.vida <= 0) break;
          carimbar(brilho(c.cor), c.x, c.y, 5, c.vida);
          seguem.push(c);
          break;
        }
        case 'fiasco': {
          const { altura, caindo } = alturaDoFiasco(t);
          const y = c.y0 - (c.y0 - c.topo) * altura;
          const engasgado = t >= FIASCO_SOBE_MS * FIASCO_ENGASGA;
          if (engasgado && !c.engasgou) {
            c.engasgou = true;
            somDoPeido();
            // A nuvem do peido: saindo por baixo do rojão.
            for (let i = 0; i < 8; i++) novas.push({ tipo: 'fumaca', x: c.x + acaso(-6, 6), y: y + 24, t0: agora + i * 35, vx: acaso(-0.9, 0.9), vy: acaso(0.2, 0.9) });
          }
          const x = c.x + (engasgado && !caindo ? Math.sin(t / 22) * 2 : 0);
          // A faísca do pavio: firme na subida, falhando no engasgo, apagada na queda.
          const falhando = engasgado && Math.random() < 0.5;
          if (!caindo && !falhando) {
            c.rastro.unshift({ x, y: y + 22 });
            c.rastro.length = Math.min(c.rastro.length, engasgado ? 3 : 8);
            c.rastro.forEach((r, i) => carimbar(brilho(engasgado ? '#FF9F43' : '#FFD54F'), r.x, r.y + i * 3, 10 - i, (engasgado ? 0.75 : 1) - i * 0.14));
          } else {
            c.rastro.length = 0;
          }
          desenharRojao(cx, x, y, anguloDoFiasco(t), caindo);
          if (engasgado && agora - c.ultimaFumaca > (caindo ? 120 : 70)) {
            c.ultimaFumaca = agora;
            novas.push({ tipo: 'fumaca', x, y: y + (caindo ? -18 : 22), t0: agora, vx: acaso(-0.4, 0.4), vy: caindo ? -0.3 : acaso(0.1, 0.5) });
          }
          if (y < h + 40) seguem.push(c);
          break;
        }
        case 'fumaca': {
          if (t < 0) { seguem.push(c); break; }
          if (t > 1100) break;
          const k = t / 1100;
          c.x += c.vx; c.y += c.vy - 0.15;
          carimbar(fumaca(), c.x, c.y, 14 + k * 38, 0.75 * (1 - k));
          seguem.push(c);
          break;
        }
      }
    }
    coisas = seguem.concat(novas);
    novas = [];
    cx.globalAlpha = 1;
  };

  const quadro = (agora: number) => {
    if (!vivo) return;
    desenhar(agora);
    if (coisas.length) requestAnimationFrame(quadro);
    else { rodando = false; cx?.clearRect(0, 0, w, h); }
  };

  const ligarLaco = () => {
    if (!rodando) { rodando = true; requestAnimationFrame(quadro); }
  };

  const soltarForma = (x: number, y: number, forma: Forma) => {
    garantirCanvas();
    const y0 = h + 12;
    const dur = Math.max(450, Math.min(950, (y0 - y) * 1.15));
    coisas.push({ tipo: 'sobe', x, y0, y1: y, t0: performance.now(), dur, forma, rastro: [] });
    somDoAssobio(dur);
    ligarLaco();
  };

  const soltarFiasco = (x: number, y: number) => {
    garantirCanvas();
    const y0 = h + 12;
    // «Vai subir até a metade»: metade do caminho até onde clicou.
    const topo = y0 - (y0 - y) * 0.5;
    coisas.push({ tipo: 'fiasco', x, y0, topo, t0: performance.now(), engasgou: false, rastro: [], ultimaFumaca: 0 });
    somDoAssobio(FIASCO_SOBE_MS * FIASCO_ENGASGA);
    ligarLaco();
  };

  const mostrarZoeira = (x: number, y: number) => {
    balao?.remove();
    const i = sortearZoeira(zoeiraVez, Math.random());
    zoeiraVez = i;
    const b = document.createElement('div');
    b.textContent = ZOEIRAS_DOS_FOGOS[i];
    b.setAttribute('role', 'status');
    Object.assign(b.style, {
      position: 'fixed', left: `${x}px`, top: `${y - 14}px`, transform: 'translate(-50%, -100%)', zIndex: '46',
      pointerEvents: 'none', padding: '7px 14px', borderRadius: '999px', whiteSpace: 'nowrap',
      background: 'rgba(15, 23, 42, 0.92)', color: '#fff', font: '600 13px system-ui, sans-serif',
      boxShadow: '0 6px 20px rgba(0,0,0,.25)',
    } satisfies Partial<CSSStyleDeclaration>);
    document.body.appendChild(b);
    balao = b;
    b.animate(
      [{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0', offset: 0.12 }, { opacity: 1, translate: '0 0', offset: 0.8 }, { opacity: 0, translate: '0 -8px' }],
      { duration: 2600, easing: 'ease-out' },
    ).onfinish = () => { b.remove(); if (balao === b) balao = null; };
  };

  const aoClicar = (e: MouseEvent) => {
    if (e.button !== 0 || document.hidden) return;
    if (window.getSelection()?.toString()) return;
    const alvo = e.target instanceof Element ? e.target : null;
    if (!ehFundo(alvo, alvo?.closest('main') ?? null)) return;
    const agora = Date.now();
    if (agora - ultimoClique < 220) return;
    ultimoClique = agora;

    const brincouEm = lerBrincou();
    if (descansando(agora, brincouEm)) {
      // Uma frase só por descanso, no primeiro clique; nos outros, nada (Cleber, 03/12/2026).
      if (avisouEm !== brincouEm) {
        avisouEm = brincouEm;
        try { localStorage.setItem(CHAVE_AVISOU, String(brincouEm)); } catch { /* vale só nesta carga */ }
        mostrarZoeira(e.clientX, e.clientY);
      }
      return;
    }
    if (n >= CLIQUES_POR_RODADA) { n = 0; ordem = ordemDaRodada(); }

    const vez = oQueSai(n, ordem);
    n++;
    if (vez === 'fiasco') {
      gravarBrincou(agora);
      soltarFiasco(e.clientX, e.clientY);
    } else {
      soltarForma(e.clientX, e.clientY, vez);
    }
  };

  prepararPeido();
  document.addEventListener('click', aoClicar);
  return () => {
    vivo = false;
    document.removeEventListener('click', aoClicar);
    coisas = [];
    cv?.remove();
    balao?.remove();
  };
}

/** Os fogos do clique, enquanto o fundo da virada estiver na tela. */
export function FogosNoClique(): null {
  useEffect(() => ligarFogosNoClique(), []);
  return null;
}
