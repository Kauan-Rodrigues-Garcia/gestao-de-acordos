/**
 * Poeira em órbita: física de verdade, barata.
 *
 * Cada grão sente a gravidade do buraco (a = GM/r², apontada para o centro),
 * nasce com velocidade quase circular e perde um pouco a cada segundo (o atrito
 * do disco): por isso cai em espiral, cada vez mais rápido, e some na sombra.
 * Integração semi-implícita de Euler em passos fixos, para não explodir num
 * quadro lento. Tudo em `Float32Array`, sem objeto novo por quadro.
 *
 * Fontes: poeira ambiente em volta do buraco (mais forte quanto mais perto do
 * fim) e os jatos de quem está sendo engolido (`soprar`), que saem do lugar
 * do card.
 */

const MAX = 1600;
const CAMPOS = 6; // x, y, vx, vy, vida, tamanho

export interface Particulas {
  /**
   * `forca` multiplica a gravidade (o buraco puxa mais: a espiral aperta);
   * `alcance` é até onde a poeira nasce, em raios da sombra.
   */
  passo(dt: number, cx: number, cy: number, rs: number, taxa: number, forca?: number, alcance?: number): void;
  soprar(x: number, y: number, n: number, cx: number, cy: number, rs: number): void;
  /** Escreve [x, y, tamanho, brilho, vx, vy] em `saida` e devolve quantos. */
  escrever(saida: Float32Array): number;
  limpar(): void;
}

export function criarParticulas(): Particulas {
  const p = new Float32Array(MAX * CAMPOS);
  let n = 0;
  let resto = 0;
  // Posição do buraco no quadro anterior: as partículas andam com ele.
  let ultX = NaN;
  let ultY = NaN;

  function nascer(x: number, y: number, cx: number, cy: number, rs: number, frac: number) {
    if (n >= MAX) return;
    const dx = x - cx, dy = y - cy;
    const r = Math.max(Math.hypot(dx, dy), rs * 1.2);
    const gm = gravidade(rs);
    const v = Math.sqrt(gm / r) * frac;
    // Sentido anti-horário na tela (o mesmo do disco): o lado esquerdo vem.
    const tx = dy / r, ty = -dx / r;
    const k = n * CAMPOS;
    p[k] = x; p[k + 1] = y;
    p[k + 2] = tx * v + (Math.random() - 0.5) * v * 0.15;
    p[k + 3] = ty * v + (Math.random() - 0.5) * v * 0.15;
    p[k + 4] = 0;
    p[k + 5] = 1.5 + Math.random() * Math.random() * 3.4;
    n++;
  }

  return {
    passo(dt, cx, cy, rs, taxa, forca = 1, alcance = 7) {
      if (Number.isFinite(ultX)) {
        const mx = cx - ultX, my = cy - ultY;
        if (mx || my) for (let i = 0; i < n; i++) { p[i * CAMPOS] += mx; p[i * CAMPOS + 1] += my; }
      }
      ultX = cx; ultY = cy;

      // Poeira ambiente: nasce num anel em volta, em órbita quase circular.
      resto += taxa * dt;
      while (resto >= 1) {
        resto -= 1;
        const a = Math.random() * Math.PI * 2;
        const r = rs * (2.4 + Math.random() * Math.random() * alcance);
        nascer(cx + Math.cos(a) * r, cy + Math.sin(a) * r * (0.35 + Math.random() * 0.5), cx, cy, rs, 0.8 + Math.random() * 0.18);
      }

      const gm = gravidade(rs) * forca;
      const sub = Math.min(2, Math.max(1, Math.ceil(dt / (1 / 120))));
      const h = Math.min(dt, 0.1) / sub;
      const atrito = Math.exp(-0.42 * h);
      for (let s = 0; s < sub; s++) {
        for (let i = 0; i < n; i++) {
          const k = i * CAMPOS;
          const dx = cx - p[k], dy = cy - p[k + 1];
          const r2 = dx * dx + dy * dy + rs * rs * 0.05;
          const r = Math.sqrt(r2);
          const a = gm / r2;
          p[k + 2] = (p[k + 2] + (dx / r) * a * h) * atrito;
          p[k + 3] = (p[k + 3] + (dy / r) * a * h) * atrito;
          p[k] += p[k + 2] * h;
          p[k + 1] += p[k + 3] * h;
        }
      }
      // Remove quem caiu na sombra ou viveu demais (troca pelo último).
      for (let i = 0; i < n; ) {
        const k = i * CAMPOS;
        p[k + 4] += dt;
        const dx = p[k] - cx, dy = p[k + 1] - cy;
        if (dx * dx + dy * dy < rs * rs * 0.92 || p[k + 4] > 14) {
          n--;
          if (i !== n) p.copyWithin(k, n * CAMPOS, n * CAMPOS + CAMPOS);
        } else i++;
      }
    },
    soprar(x, y, qtd, cx, cy, rs) {
      for (let i = 0; i < qtd; i++) {
        nascer(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, cx, cy, rs, 0.35 + Math.random() * 0.4);
      }
    },
    escrever(saida) {
      for (let i = 0; i < n; i++) {
        const k = i * CAMPOS;
        const vel = Math.hypot(p[k + 2], p[k + 3]);
        const nasce = Math.min(1, p[k + 4] * 2.5);
        const o = i * 6;
        saida[o] = p[k];
        saida[o + 1] = p[k + 1];
        saida[o + 2] = p[k + 5] * (1 + Math.min(0.8, vel / 1200));
        saida[o + 3] = Math.min(1.4, 0.55 + vel / 600) * nasce;
        saida[o + 4] = p[k + 2];
        saida[o + 5] = p[k + 3];
      }
      return n;
    },
    limpar() { n = 0; resto = 0; },
  };
}

export const MAX_PARTICULAS = MAX;

/** GM tal que na beira da sombra a órbita leve ~2 s, em qualquer tamanho. */
function gravidade(rs: number): number {
  const w = Math.PI; // rad/s na beira
  return w * w * rs * rs * rs;
}
