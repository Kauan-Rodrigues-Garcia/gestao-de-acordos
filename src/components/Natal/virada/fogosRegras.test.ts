import { describe, expect, it } from 'vitest';
import {
  CLIQUES_POR_RODADA, FORMAS, PAUSA_MS, ZOEIRAS_DOS_FOGOS, alturaDoFiasco, ano, carinha, coracao, descansando, ehFundo, estrela,
  oQueSai, ordemDaRodada, pontoNoTempo, saturno, sortearZoeira, SOME_MS, FIASCO_SOBE_MS,
} from './fogosRegras';

describe('a rodada', () => {
  it('cinco formas diferentes e o fiasco no sexto clique', () => {
    const ordem = ordemDaRodada();
    const saem = Array.from({ length: CLIQUES_POR_RODADA }, (_, i) => oQueSai(i, ordem));
    expect(new Set(saem.slice(0, 5)).size).toBe(5);
    expect([...saem.slice(0, 5)].sort()).toEqual([...FORMAS].sort());
    expect(saem[5]).toBe('fiasco');
  });

  it('embaralha com a sorte dada', () => {
    expect(ordemDaRodada(() => 0)).not.toEqual(ordemDaRodada(() => 0.99));
  });

  it('descansa 5 minutos depois do fiasco', () => {
    expect(descansando(1_000, null)).toBe(false);
    expect(descansando(1_000 + PAUSA_MS - 1, 1_000)).toBe(true);
    expect(descansando(1_000 + PAUSA_MS, 1_000)).toBe(false);
  });

  it('zoeira não repete a anterior', () => {
    for (let s = 0; s < 1; s += 0.05) {
      const i = sortearZoeira(3, s);
      expect(i).not.toBe(3);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(ZOEIRAS_DOS_FOGOS.length);
    }
  });
});

describe('as formas', () => {
  const dentro = (pts: { x: number; y: number }[]) => pts.every(p => Math.abs(p.x) <= 1.05 && Math.abs(p.y) <= 1.05);

  it('cabem no quadrado [-1, 1] e têm pontos bastantes', () => {
    for (const f of [coracao(), estrela(), carinha(), saturno(), ano()]) {
      expect(f.length).toBeGreaterThan(40);
      expect(dentro(f)).toBe(true);
    }
  });

  it('o coração tem a ponta embaixo', () => {
    const c = coracao();
    const maisBaixo = c.reduce((a, b) => (b.y > a.y ? b : a));
    expect(Math.abs(maisBaixo.x)).toBeLessThan(0.1);
  });

  it('a estrela tem a ponta em cima', () => {
    const e = estrela();
    const maisAlto = e.reduce((a, b) => (b.y < a.y ? b : a));
    expect(Math.abs(maisAlto.x)).toBeLessThan(0.05);
  });

  it('Saturno esconde o anel atrás do planeta', () => {
    const anel = saturno().filter(p => p.cor === 1);
    expect(anel.length).toBeLessThan(56);
  });
});

describe('o tempo', () => {
  it('o estouro abre, segura e apaga', () => {
    expect(pontoNoTempo(0).abre).toBe(0);
    expect(pontoNoTempo(800).abre).toBe(1);
    expect(pontoNoTempo(500).luz).toBe(1);
    expect(pontoNoTempo(SOME_MS).luz).toBe(0);
    expect(pontoNoTempo(2000).cai).toBeGreaterThan(0);
  });

  it('o fiasco sobe até a metade, para e cai', () => {
    expect(alturaDoFiasco(0).altura).toBe(0);
    expect(alturaDoFiasco(FIASCO_SOBE_MS).altura).toBeCloseTo(1);
    const caindo = alturaDoFiasco(FIASCO_SOBE_MS + 1200);
    expect(caindo.caindo).toBe(true);
    expect(caindo.altura).toBeLessThan(0);
  });
});

describe('ehFundo', () => {
  function montar(html: string) {
    document.body.innerHTML = `<main id="m">${html}</main>`;
    return document.getElementById('m')!;
  }

  it('o próprio <main> e um vão transparente são fundo', () => {
    const m = montar('<div id="vao" style="padding:20px"></div>');
    expect(ehFundo(m, m)).toBe(true);
    expect(ehFundo(document.getElementById('vao'), m)).toBe(true);
  });

  it('card, botão, texto e fora do <main> não são', () => {
    const m = montar(`
      <div style="background-color: rgb(255,255,255)"><div id="noCard"></div></div>
      <button id="botao"><span id="dentro"></span></button>
      <p id="texto">Bom dia</p>`);
    expect(ehFundo(document.getElementById('noCard'), m)).toBe(false);
    expect(ehFundo(document.getElementById('dentro'), m)).toBe(false);
    expect(ehFundo(document.getElementById('texto'), m)).toBe(false);
    expect(ehFundo(document.body, m)).toBe(false);
  });

  it('fundo transparente em rgba não conta como card', () => {
    const m = montar('<div id="vidro" style="background-color: rgba(0,0,0,0)"></div>');
    expect(ehFundo(document.getElementById('vidro'), m)).toBe(true);
  });
});
