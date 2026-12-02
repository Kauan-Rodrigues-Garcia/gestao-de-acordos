import { sombraDoCartao } from './solBrincadeira';
import { praiaDaVirada } from './praiaCanal';

/*
 * As sombras que seguem o sol solto (Cleber, 02/12/2026; ideia da lista de
 * 01/12): com a tela escura, o sol vira a lâmpada da página. Cada card do
 * conteúdo faz sombra para o lado oposto ao sol, e os objetos da praia do
 * recorte também (`praiaCanal.ts`).
 *
 * Custo (PCs fracos): só muda `box-shadow` (não mexe no layout), no máximo
 * ~25 vezes por segundo e só quando o sol andou; só os cards de fora (um card
 * dentro de outro não conta) e só os perto do sol. No fim, tudo volta ao que
 * era, com uma transição curta.
 */

const INTERVALO_MS = 40;
const MAX_CARTOES = 40;

interface Cartao { el: HTMLElement; antes: string; antesTransicao: string; marcado: boolean }

export interface Sombras {
  /** O sol está em `x, y` (tela). Chamar a cada quadro: ele mesmo segura o ritmo. */
  mover(x: number, y: number, agora: number): void;
  /** Tira as sombras (devagar) e devolve tudo como estava. */
  limpar(): void;
}

function cartoesDaPagina(): Cartao[] {
  const main = document.querySelector('main');
  if (!main) return [];
  const out: Cartao[] = [];
  for (const el of main.querySelectorAll<HTMLElement>('.bg-card')) {
    if (out.length >= MAX_CARTOES) break;
    if (el.offsetWidth < 80 || el.offsetHeight < 36) continue;
    // um card dentro de outro: a sombra é do de fora
    const pai = el.parentElement?.closest('.bg-card');
    if (pai && main.contains(pai)) continue;
    out.push({ el, antes: el.style.boxShadow, antesTransicao: el.style.transition, marcado: false });
  }
  return out;
}

export function criarSombras({ cartoes: comCartoes }: { cartoes: boolean }): Sombras {
  const cartoes = comCartoes ? cartoesDaPagina() : [];
  let ultimo = -Infinity, ux = NaN, uy = NaN;
  let limpo = false;

  return {
    mover(x, y, agora) {
      if (limpo || agora - ultimo < INTERVALO_MS) return;
      if (Math.abs(x - ux) < 1.5 && Math.abs(y - uy) < 1.5) return;
      ultimo = agora; ux = x; uy = y;
      praiaDaVirada()?.luz({ x, y });
      const alto = window.innerHeight;
      for (const c of cartoes) {
        const r = c.el.getBoundingClientRect();
        const s = r.bottom < 0 || r.top > alto ? null : sombraDoCartao(r.left + r.width / 2, r.top + r.height / 2, x, y);
        if (!s) {
          if (c.marcado) { c.el.style.boxShadow = c.antes; c.marcado = false; }
          continue;
        }
        c.el.style.boxShadow = `${s.x.toFixed(1)}px ${s.y.toFixed(1)}px ${s.desfoque.toFixed(0)}px rgba(0, 0, 0, ${s.opacidade.toFixed(2)})`;
        c.marcado = true;
      }
    },
    limpar() {
      if (limpo) return;
      limpo = true;
      praiaDaVirada()?.luz(null);
      const marcados = cartoes.filter(c => c.marcado);
      for (const c of marcados) {
        c.el.style.transition = 'box-shadow .8s ease';
        c.el.style.boxShadow = c.antes;
      }
      if (marcados.length) {
        window.setTimeout(() => { for (const c of marcados) c.el.style.transition = c.antesTransicao; }, 900);
      }
    },
  };
}
