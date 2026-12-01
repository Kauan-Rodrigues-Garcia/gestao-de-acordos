import { describe, expect, it } from 'vitest';
import { ANEIS, CICLO_S, RAIOS_LED, camadasDosLeds, cssDosLeds, juntar, quadrosDaTrilha } from './leds';

describe('LEDs da roda', () => {
  const camadas = camadasDosLeds(110, 120);

  it('toda trilha cabe no ciclo e está em ordem, sem intervalos colados', () => {
    for (const c of camadas) {
      let fim = -1;
      for (const [a, b] of c.trilha) {
        expect(a).toBeGreaterThan(fim);
        expect(b).toBeGreaterThan(a);
        expect(b).toBeLessThan(CICLO_S);
        fim = b;
      }
    }
  });

  it('os quadros-chave andam sempre para a frente', () => {
    for (const c of camadas) {
      const ps = [...quadrosDaTrilha('x', c.trilha).matchAll(/([\d.]+)%/g)].map(m => Number(m[1]));
      for (let i = 1; i < ps.length; i++) expect(ps[i]).toBeGreaterThanOrEqual(ps[i - 1]);
    }
  });

  it('o arco-íris acende todos os LEDs; pares + ímpares também', () => {
    const total = RAIOS_LED * ANEIS.length;
    expect(camadas.find(c => c.id === 'arco')!.leds).toHaveLength(total);
    expect(camadas.find(c => c.id === 'pares')!.leds.length + camadas.find(c => c.id === 'impares')!.leds.length).toBe(total);
    const cata = camadas.filter(c => c.id.startsWith('cata')).reduce((s, c) => s + c.leds.length, 0);
    expect(cata).toBe(total);
  });

  it('junta intervalos que se cruzam', () => {
    expect(juntar([[3, 4], [1, 2], [1.9, 2.5]])).toEqual([[1, 2.5], [3, 4]]);
  });

  it('gera uma classe por camada', () => {
    const css = cssDosLeds(camadas);
    for (const c of camadas) expect(css).toContain(`.vr-led-${c.id} {`);
  });
});
