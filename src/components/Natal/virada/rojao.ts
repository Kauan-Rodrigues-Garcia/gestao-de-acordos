/**
 * O rojão do acordo salvo, na virada (Cleber, 30/11/2026). No Natal a festa
 * eram estrelas e presentes caindo (`Festa` em `CenaNatal.tsx`); em dezembro
 * cada acordo salvo solta UM rojão, que sobe do pé da tela e estoura em
 * faíscas — e, de 3 em 3 a 6 em 6 acordos, um show de quatro.
 *
 * Canvas só enquanto tem faísca no ar (nada roda parado). As faíscas são um
 * brilho redondo pronto, carimbado com `drawImage` — sem `shadowBlur`, que
 * pesa nos PCs fracos.
 */
import { EVENTO_ACORDO_SALVO, EVENTO_FESTA } from '../tema';

const CORES = ['#FFD54F', '#FF6B9A', '#6BD3FF', '#9CFF8A', '#FFFFFF', '#C59BFF', '#FF9F43'];
const acaso = (min: number, max: number) => min + Math.random() * (max - min);

function criarBrilho(cor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  d.addColorStop(0, '#FFFFFF');
  d.addColorStop(0.25, cor);
  d.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 16, 16);
  return c;
}

interface Foguete { x: number; y: number; vy: number; alvo: number; cor: number }
interface Faisca { x: number; y: number; vx: number; vy: number; vida: number; cor: number; tam: number }

/** Liga os rojões no canvas; devolve o desliga. */
export function ligarRojoes(cv: HTMLCanvasElement): () => void {
  const cx = cv.getContext('2d');
  if (!cx) return () => {};
  const brilhos = CORES.map(criarBrilho);
  let foguetes: Foguete[] = [], faiscas: Faisca[] = [];
  let rodando = false, faltam = Math.floor(acaso(3, 7)), vivo = true;
  let w = 0, h = 0;

  const medir = () => {
    w = cv.clientWidth; h = cv.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = w * dpr; cv.height = h * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const estourar = (f: Foguete) => {
    const n = 46, forca = acaso(2.6, 3.6);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + acaso(-0.05, 0.05);
      const v = forca * acaso(0.75, 1.05);
      faiscas.push({ x: f.x, y: f.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, vida: 1, cor: i % 5 === 0 ? 4 : f.cor, tam: acaso(5, 8) });
    }
  };

  const quadro = () => {
    if (!vivo) return;
    cx.clearRect(0, 0, w, h);
    // O rastro do foguete subindo: três pontinhos atrás dele.
    foguetes = foguetes.filter(f => {
      f.y += f.vy; f.vy *= 0.985;
      for (let k = 0; k < 4; k++) {
        cx.globalAlpha = 1 - k * 0.24;
        cx.drawImage(brilhos[0], f.x - 4, f.y + k * 6 - 4, 8, 8);
      }
      if (f.y <= f.alvo || f.vy > -1.2) { estourar(f); return false; }
      return true;
    });
    faiscas = faiscas.filter(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.045; p.vx *= 0.985; p.vy *= 0.985; p.vida -= 0.016;
      if (p.vida <= 0) return false;
      cx.globalAlpha = Math.min(1, p.vida * 1.6);
      const t = p.tam * (0.5 + p.vida * 0.5);
      cx.drawImage(brilhos[p.cor], p.x - t / 2, p.y - t / 2, t, t);
      return true;
    });
    cx.globalAlpha = 1;
    if (foguetes.length || faiscas.length) requestAnimationFrame(quadro);
    else { rodando = false; cx.clearRect(0, 0, w, h); }
  };

  const soltar = (quantos: number) => {
    medir();
    for (let i = 0; i < quantos; i++) {
      window.setTimeout(() => {
        if (!vivo) return;
        foguetes.push({ x: acaso(w * 0.15, w * 0.85), y: h + 10, vy: -acaso(11, 14), alvo: acaso(h * 0.14, h * 0.4), cor: Math.floor(acaso(0, CORES.length)) });
        if (!rodando) { rodando = true; requestAnimationFrame(quadro); }
      }, i * 420);
    }
  };

  const aoSalvar = () => {
    if (--faltam > 0) { soltar(1); return; }
    faltam = Math.floor(acaso(3, 7));
    soltar(4);
  };
  const aoPedir = () => soltar(4);
  window.addEventListener(EVENTO_ACORDO_SALVO, aoSalvar);
  window.addEventListener(EVENTO_FESTA, aoPedir);
  return () => {
    vivo = false;
    window.removeEventListener(EVENTO_ACORDO_SALVO, aoSalvar);
    window.removeEventListener(EVENTO_FESTA, aoPedir);
    foguetes = []; faiscas = [];
  };
}
