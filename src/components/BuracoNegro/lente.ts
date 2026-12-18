/**
 * As distorções sobre o sistema vivo — três filtros SVG aplicados como
 * `backdrop-filter: url(#…)`: o navegador pega o que está atrás do círculo (o
 * sistema de verdade, com os números mudando) e passa por `feDisplacementMap`.
 * O trabalho é da placa de vídeo; os mapas são feitos UMA vez (as unidades são
 * da própria caixa) e por quadro só mudam posição, tamanho e força.
 *
 *   lente — a lente de Einstein junto da sombra: o ponto θ mostra o que está
 *           em β = θ − θE²/θ. Perto do anel a imagem vira arco; dentro dele
 *           aparece o outro lado, espelhado. Um desfoque de menos de um
 *           pixel depois alisa o degrau do deslocamento.
 *   campo — a gravidade puxando a tela inteira: um puxão para o centro (cai
 *           com 1/r) e um redemoinho (o arrasto do disco). É distorção de
 *           verdade, contínua: a letra dobra, a linha da tabela vira curva.
 *   onda  — a onda gravitacional: um anel que passa pela tela entortando o
 *           que encontra (nos segundos finais).
 */

/** Raio da lente de Einstein, em raios da sombra. */
export const LENTE_K = 4.6;
/** Raio de Einstein, em raios da sombra. */
const EINSTEIN_K = 1.4;
const LADO = 512;

const SVG_NS = 'http://www.w3.org/2000/svg';
export const ID_FILTRO = 'buraco-negro-lente';
export const ID_CAMPO = 'buraco-negro-campo';
export const ID_ONDA = 'buraco-negro-onda';

function suave(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Lente de Einstein: o deslocamento (fração do lado da caixa) em `(u, v)` ∈ [-1, 1]². Puro, para o teste. */
export function desvio(u: number, v: number): [number, number] {
  const rs = 1 / LENTE_K;
  const te = EINSTEIN_K * rs;
  const r = Math.hypot(u, v);
  if (r < rs * 0.8 || r >= 1) return [0, 0];
  const borda = 1 - suave(0.5, 0.98, r);
  const m = ((te * te) / r) * borda;
  if (m === 0) return [0, 0];
  return [(-u / r) * m * 0.5, (-v / r) * m * 0.5];
}

/** Campo: o puxão (para fora = a imagem vem de mais longe = parece puxada para dentro). */
export function puxao(u: number, v: number): [number, number] {
  const r = Math.hypot(u, v);
  if (r < 1e-4 || r >= 1) return [0, 0];
  const r0 = 0.11;
  const m = (r0 / (r + r0)) * (1 - suave(0.42, 0.98, r)) * suave(0, 0.09, r);
  return [(u / r) * m, (v / r) * m];
}

/** Campo: o redemoinho (deslocamento de lado, mais forte perto). */
export function redemoinho(u: number, v: number): [number, number] {
  const r = Math.hypot(u, v);
  if (r < 1e-4 || r >= 1) return [0, 0];
  const ang = 1 / (1 + Math.pow(r / 0.2, 2));
  const m = r * ang * (1 - suave(0.42, 0.98, r)) * suave(0, 0.09, r);
  return [(-v / r) * m, (u / r) * m];
}

/** Onda: um anel que empurra para fora na frente e puxa atrás. */
export function onda(u: number, v: number): [number, number] {
  const r = Math.hypot(u, v);
  if (r < 1e-4 || r >= 1) return [0, 0];
  const x = (r - 0.72) / 0.08;
  const m = -x * Math.exp(-x * x);
  return [(u / r) * m, (v / r) * m];
}

/** Gera o PNG do mapa e devolve também o maior deslocamento (para a escala). */
function mapa(f: (u: number, v: number) => [number, number], pontilhar = false): { href: string; maior: number } {
  const vals = new Float32Array(LADO * LADO * 2);
  let maior = 1e-6;
  for (let j = 0; j < LADO; j++) {
    for (let i = 0; i < LADO; i++) {
      const [dx, dy] = f(((i + 0.5) / LADO) * 2 - 1, ((j + 0.5) / LADO) * 2 - 1);
      const k = (j * LADO + i) * 2;
      vals[k] = dx;
      vals[k + 1] = dy;
      maior = Math.max(maior, Math.abs(dx), Math.abs(dy));
    }
  }
  const c = document.createElement('canvas');
  c.width = LADO;
  c.height = LADO;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(LADO, LADO);
  // Dithering: o mapa tem só 256 níveis, e com o campo forte cada nível vale
  // ~2 px na tela (a borda da letra saía em degrau). Um ruído abaixo de um
  // nível antes de arredondar, e o desfoque do filtro tira a média: a
  // precisão efetiva fica abaixo do pixel.
  const ruido = (n: number, c: number) => {
    if (!pontilhar) return 0;
    const x = Math.sin(n * 12.9898 + c * 78.233) * 43758.5453;
    return x - Math.floor(x) - 0.5;
  };
  for (let n = 0; n < LADO * LADO; n++) {
    img.data[n * 4] = Math.round(255 * (0.5 + (0.5 * vals[n * 2]) / maior) + ruido(n, 1));
    img.data[n * 4 + 1] = Math.round(255 * (0.5 + (0.5 * vals[n * 2 + 1]) / maior) + ruido(n, 2));
    img.data[n * 4 + 2] = 128;
    img.data[n * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { href: c.toDataURL('image/png'), maior };
}

export type QualidadeLente = 'alta' | 'media';

export function lenteSuportada(): boolean {
  try {
    return typeof CSS !== 'undefined' && CSS.supports('backdrop-filter', `url(#${ID_FILTRO})`);
  } catch {
    return false;
  }
}

export interface Filtros {
  /**
   * Força do campo: o maior puxão e o maior redemoinho, em fração do lado da
   * caixa do campo.
   */
  campo(puxar: number, girar: number, raioPx: number): void;
  /** Força da onda, em fração do lado da caixa dela. */
  onda(forca: number): void;
  /** Raio da lente em px: o desfoque antisserrilhado fica em ~0,6 px na tela. */
  lente(raioPx: number): void;
  desmontar(): void;
}

// Os mapas não mudam: feitos uma vez por página.
let cache: { lente: ReturnType<typeof mapa>; puxa: ReturnType<typeof mapa>; gira: ReturnType<typeof mapa>; onda: ReturnType<typeof mapa> } | null = null;

export function montarFiltros(qualidade: QualidadeLente): Filtros {
  cache ??= { lente: mapa(desvio), puxa: mapa(puxao), gira: mapa(redemoinho), onda: mapa(onda) };
  const { lente, puxa, gira, onda: mOnda } = cache;
  const escala = lente.maior * 2.04;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.style.pointerEvents = 'none';
  // Um deslocamento só (sem separar vermelho, verde e azul: o navegador amostra
  // o deslocamento sem interpolar, e a separação virava franja colorida em
  // degrau), seguido de um desfoque de menos de um pixel que alisa o degrau.
  void qualidade;
  const canais = `
      <feDisplacementMap in="SourceGraphic" in2="mapa" scale="${escala}" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur data-suave="" in="d" stdDeviation="0.0005"/>`;
  const caixa = 'x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"';
  svg.innerHTML = `
    <filter id="${ID_FILTRO}" ${caixa}>
      <feImage href="${lente.href}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="mapa"/>
      ${canais}
    </filter>
    <filter id="${ID_CAMPO}" ${caixa}>
      <feImage href="${puxa.href}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="mp"/>
      <feImage href="${gira.href}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="mg"/>
      <feDisplacementMap data-puxa="" in="SourceGraphic" in2="mp" scale="0" xChannelSelector="R" yChannelSelector="G" result="p"/>
      <feDisplacementMap data-gira="" in="p" in2="mg" scale="0" xChannelSelector="R" yChannelSelector="G" result="g"/>
      <feGaussianBlur data-suave-campo="" in="g" stdDeviation="0"/>
    </filter>
    <filter id="${ID_ONDA}" ${caixa}>
      <feImage href="${mOnda.href}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="mo"/>
      <feDisplacementMap data-onda="" in="SourceGraphic" in2="mo" scale="0" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`;
  document.body.appendChild(svg);
  const fPuxa = svg.querySelector('[data-puxa]')!;
  const fGira = svg.querySelector('[data-gira]')!;
  const fOnda = svg.querySelector('[data-onda]')!;
  const fSuave = svg.querySelector('[data-suave]')!;
  let ultimoSuave = '';
  const fSuaveCampo = svg.querySelector('[data-suave-campo]')!;
  let ultimoSuaveCampo = '';
  let ultimo = '';
  let ultimaOnda = '';
  return {
    campo(puxar, girar, raioPx) {
      // Alisa o degrau do deslocamento (~0,5 px na tela), mais onde ele é forte.
      // Campo fraco (buraco só ativado, gente trabalhando por baixo): sem
      // desfoque nenhum, o texto em volta fica nítido; o desfoque só entra
      // quando o puxão é forte (a sucção), onde a letra já está toda torta.
      const forte = suave(0.03, 0.08, puxar + girar);
      const sv = forte > 0 ? ((forte * (0.35 + 6 * Math.min(0.1, puxar + girar))) / Math.max(1, 2 * raioPx)).toFixed(6) : '0';
      if (sv !== ultimoSuaveCampo) { ultimoSuaveCampo = sv; fSuaveCampo.setAttribute('stdDeviation', sv); }
      // O deslocamento máximo é escala/2 × (maior valor do mapa normalizado = 1).
      const sp = (2 * puxar).toFixed(4);
      const sg = (2 * girar).toFixed(4);
      const chave = `${sp}|${sg}`;
      if (chave === ultimo) return;
      ultimo = chave;
      fPuxa.setAttribute('scale', sp);
      fGira.setAttribute('scale', sg);
    },
    onda(forca) {
      const s = (2 * forca).toFixed(4);
      if (s === ultimaOnda) return;
      ultimaOnda = s;
      fOnda.setAttribute('scale', s);
    },
    lente(raioPx) {
      const s = (0.75 / Math.max(1, 2 * raioPx)).toFixed(6);
      if (s === ultimoSuave) return;
      ultimoSuave = s;
      fSuave.setAttribute('stdDeviation', s);
    },
    desmontar: () => svg.remove(),
  };
}
