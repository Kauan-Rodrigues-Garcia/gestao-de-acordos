/**
 * As medidas da roda-gigante e onde ela fica no alto do Analítico (sem
 * componente: o `FaixaDaRoda` mede a página e pergunta aqui).
 */

/** O raio até o pino das cabines e o tamanho da cabine (px). */
export const RAIO = 112;
export const CAB_L = 76;
export const CAB_A = 54;
/** O quadro da roda inteira. */
export const LARGURA_RODA = RAIO * 2 + CAB_L + 8;
export const CY = RAIO + 10;
/** Do alto até o chão (o pé das pernas). */
export const ALTURA_RODA = CY + RAIO + CAB_A + 12;

/** As colunas dos lados da roda: a bilheteria (com o balão) à esquerda, o bilhete do embarque à direita. */
export const LARG_ESQ = 92;
export const ALT_ESQ = 112;
export const LARG_DIR = 232;
export const ALT_DIR = 156;
/** Quanto o bilhete pode subir do pé da roda (para passar por cima do alternador de visão). */
export const ERGUE_DIR = 96;
/** Folga até o que está em volta (título, abas, filtros). */
export const FOLGA = 16;

export interface Caixa { l: number; r: number; t: number; b: number }

/** O que o grupo ocupa com o centro da roda em `cx`, o pé em `pe` e o bilhete erguido `ergue` px (coordenadas da tela). */
export function caixasDoGrupo(cx: number, pe: number, ergue = 0): Caixa[] {
  const l = cx - LARGURA_RODA / 2, r = cx + LARGURA_RODA / 2;
  return [
    { l: l - LARG_ESQ, r: l + 24, t: pe - ALT_ESQ, b: pe },   // a bilheteria
    { l: l + 12, r: r - 12, t: pe - ALTURA_RODA, b: pe },      // a roda
    { l: r - 24, r: r + LARG_DIR, t: pe - ergue - ALT_DIR, b: pe - ergue },    // o bilhete
  ];
}

const bate = (a: Caixa, b: Caixa) => a.l < b.r + FOLGA && b.l < a.r + FOLGA && a.t < b.b && b.t < a.b;

/**
 * O centro da roda mais perto do meio da aba que não bate em nada: tenta o
 * meio exato e vai se afastando, um passo para cada lado; em cada lugar,
 * primeiro com o bilhete no chão, depois erguido. `null` se não cabe.
 */
export function centroLivre(
  meio: number, pe: number, limites: [number, number], obstaculos: Caixa[], ergues: readonly number[] = [0],
): { cx: number; ergue: number } | null {
  for (let d = 0; d <= 900; d += 8) {
    for (const cx of d ? [meio + d, meio - d] : [meio]) {
      for (const ergue of ergues) {
        const cs = caixasDoGrupo(cx, pe, ergue);
        if (cs[0].l < limites[0] || cs[2].r > limites[1]) continue;
        if (!cs.some(c => obstaculos.some(o => bate(c, o)))) return { cx, ergue };
      }
    }
  }
  return null;
}
