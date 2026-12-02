import { describe, expect, it } from 'vitest';
import {
  AFUNDA_MS, ALCANCE_DA_SOMBRA, CARGA_S, DESCARGA_POR_S, ESPERA_CARGA_MS, NASCE_MS, PAUSA_MS, SUBMERSO_MS, TURBO_MAX, ZOEIRAS_DO_SOL,
  cargaDepois, sombraDoCartao, sombraNaAreia,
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

describe('carga e onda de choque', () => {
  it('só carrega segurando parado depois da espera, e enche em CARGA_S', () => {
    expect(cargaDepois(0, ESPERA_CARGA_MS - 1, 0.1)).toBe(0);
    let c = 0;
    for (let i = 0; i < Math.ceil(CARGA_S * 60) + 1; i++) c = cargaDepois(c, ESPERA_CARGA_MS + i * 16, 1 / 60);
    expect(c).toBe(1);
  });

  it('mexer ou largar descarrega, sem passar de 0', () => {
    expect(cargaDepois(0.5, null, 0.1)).toBeCloseTo(0.5 - DESCARGA_POR_S * 0.1);
    expect(cargaDepois(0.05, null, 1)).toBe(0);
  });
});

describe('sombras que seguem o sol', () => {
  it('a sombra do card cai para o lado oposto ao sol', () => {
    const s = sombraDoCartao(500, 300, 300, 300)!;
    expect(s.x).toBeGreaterThan(0);
    expect(Math.abs(s.y)).toBeLessThan(0.001);
    const cima = sombraDoCartao(300, 100, 300, 300)!;
    expect(cima.y).toBeLessThan(0);
  });

  it('mais longe: mais comprida e mais fraca; fora do alcance, sem sombra', () => {
    const perto = sombraDoCartao(400, 300, 300, 300)!, longe = sombraDoCartao(800, 300, 300, 300)!;
    expect(Math.hypot(longe.x, longe.y)).toBeGreaterThan(Math.hypot(perto.x, perto.y));
    expect(longe.opacidade).toBeLessThan(perto.opacidade);
    expect(sombraDoCartao(300 + ALCANCE_DA_SOMBRA, 300, 300, 300)).toBeNull();
  });

  it('na areia: sol à esquerda empurra a sombra para a direita e estica com o sol baixo', () => {
    const alto = sombraNaAreia(500, 400, 300, 0), baixo = sombraNaAreia(500, 400, 300, 360);
    expect(alto.desvio).toBeGreaterThan(0);
    expect(baixo.estica).toBeGreaterThan(alto.estica);
    expect(sombraNaAreia(100, 400, 300, 0).desvio).toBeLessThan(0);
    expect(sombraNaAreia(500, 400, 300, 450).opacidade).toBeLessThan(1);
  });
});
