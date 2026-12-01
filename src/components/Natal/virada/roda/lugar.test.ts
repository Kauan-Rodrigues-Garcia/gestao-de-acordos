import { describe, expect, it } from 'vitest';
import { ALTURA_RODA, ERGUE_DIR, LARG_DIR, LARG_ESQ, LARGURA_RODA, caixasDoGrupo, centroLivre } from './lugar';

const PE = 500;

describe('onde a roda fica', () => {
  it('sem nada em volta, a roda fica no meio exato da aba', () => {
    expect(centroLivre(700, PE, [0, 1400], [])).toEqual({ cx: 700, ergue: 0 });
  });

  it('o título à esquerda empurra a roda para a direita só o necessário', () => {
    // título descendo até perto do pé, terminando em x = 560
    const titulo = { l: 24, r: 560, t: PE - 140, b: PE - 90 };
    const { cx } = centroLivre(700, PE, [0, 1400], [titulo])!;
    expect(cx).toBeGreaterThan(700);
    const [bil] = caixasDoGrupo(cx, PE);
    expect(bil.l).toBeGreaterThanOrEqual(560);
    // e não foi mais longe que um passo além do necessário
    expect(cx - 8).toBeLessThan(700 + (560 + 16 - (700 - LARGURA_RODA / 2 - LARG_ESQ)) + 8);
  });

  it('o que está acima da roda não atrapalha', () => {
    const acima = { l: 0, r: 1400, t: PE - ALTURA_RODA - 80, b: PE - ALTURA_RODA - 10 };
    expect(centroLivre(700, PE, [0, 1400], [acima])).toEqual({ cx: 700, ergue: 0 });
  });

  it('o alternador de visão à direita: o bilhete sobe por cima dele em vez de a roda fugir', () => {
    // o alternador fica na altura do título, logo à direita de onde o bilhete cairia
    const alternador = { l: 700 + LARGURA_RODA / 2 + 120, r: 1400, t: PE - 95, b: PE - 55 };
    expect(centroLivre(700, PE, [0, 1400], [alternador], [0, ERGUE_DIR])).toEqual({ cx: 700, ergue: ERGUE_DIR });
    const [, , bilhete] = caixasDoGrupo(700, PE, ERGUE_DIR);
    expect(bilhete.b).toBeLessThan(alternador.t);
  });

  it('sem largura para o grupo inteiro, não cabe', () => {
    const largura = LARG_ESQ + LARGURA_RODA + LARG_DIR;
    expect(centroLivre(400, PE, [0, largura - 40], [])).toBeNull();
  });
});
