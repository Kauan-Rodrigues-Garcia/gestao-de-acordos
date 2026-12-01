import { describe, expect, it } from 'vitest';
import {
  AFUNDA_MS, NASCE_MS, PAUSA_MS, SUBMERSO_MS, TURBO_MAX, ZOEIRAS_DO_SOL,
  descansando, desvioAngular, mergulhoEm, sortearZoeira, tocouNoMar, turboDepois,
} from './solBrincadeira';

describe('giro no arrasto', () => {
  it('mede o desvio pelo menor caminho, atravessando o ±π', () => {
    expect(desvioAngular(0.1, 0.3)).toBeCloseTo(0.2);
    expect(desvioAngular(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
    expect(desvioAngular(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2);
  });

  it('arrastar em círculo acelera, e sem virar vai freando', () => {
    let t = 0;
    for (let i = 0; i < 30; i++) t = turboDepois(t, 0.2, 1 / 60);
    expect(t).toBeGreaterThan(8);
    const antes = t;
    for (let i = 0; i < 60; i++) t = turboDepois(t, 0, 1 / 60);
    expect(t).toBeLessThan(antes);
    expect(t).toBeGreaterThan(0);
  });

  it('tem teto, para os dois lados', () => {
    let t = 0;
    for (let i = 0; i < 500; i++) t = turboDepois(t, 1, 1 / 60);
    expect(t).toBe(TURBO_MAX);
    for (let i = 0; i < 1000; i++) t = turboDepois(t, -1, 1 / 60);
    expect(t).toBe(-TURBO_MAX);
  });
});

describe('pôr do sol no mar', () => {
  const mar = { esq: 100, dir: 400, linha: 300 };

  it('mergulha só encostando na água, em cima do mar e devagar', () => {
    expect(tocouNoMar(200, 280, 28, 100, mar)).toBe(true);
    expect(tocouNoMar(200, 200, 28, 100, mar)).toBe(false); // ainda no céu
    expect(tocouNoMar(500, 280, 28, 100, mar)).toBe(false); // em cima da areia
    expect(tocouNoMar(200, 280, 28, 1200, mar)).toBe(false); // passou voando
    expect(tocouNoMar(200, 280, 28, 100, null)).toBe(false); // sem praia na tela
  });

  it('afunda, fica submerso, nasce e acaba, nessa ordem', () => {
    expect(mergulhoEm(0)).toEqual({ fase: 'afundando', k: 0 });
    expect(mergulhoEm(AFUNDA_MS + 10).fase).toBe('submerso');
    expect(mergulhoEm(AFUNDA_MS + SUBMERSO_MS + 10).fase).toBe('nascendo');
    expect(mergulhoEm(AFUNDA_MS + SUBMERSO_MS + NASCE_MS).fase).toBe('fim');
  });
});

describe('descanso e zoeiras', () => {
  it('descansa por 5 minutos depois de brincar', () => {
    expect(descansando(1000, null)).toBe(false);
    expect(descansando(PAUSA_MS - 1, 0)).toBe(true);
    expect(descansando(PAUSA_MS, 0)).toBe(false);
  });

  it('nunca repete a zoeira de antes', () => {
    for (let k = 0; k < ZOEIRAS_DO_SOL.length; k++) {
      const sorte = (k + 0.5) / ZOEIRAS_DO_SOL.length;
      expect(sortearZoeira(k, sorte)).not.toBe(k);
    }
  });
});
