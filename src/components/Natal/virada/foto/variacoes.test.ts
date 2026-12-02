import { describe, expect, it } from 'vitest';
import {
  FRASES_DA_TIRINHA, FRASES_DO_POSTAL, FUNDOS, MANCHETES, MODELOS, MODELOS_TODOS, RODIZIO, VARIACOES, VARIACOES_ATIVAS, VARIACOES_DESDE, VARIEDADE_DESDE,
  escolhaDaFoto, escolhaDaFotoTirada, quebrar, variacoesDaFoto,
} from './modelos';

/*
 * As variações da foto (02/12/2026): as 16 valem para as fotos novas, e as
 * fotos tiradas antes do lançamento continuam iguais (o modelo sai da semente).
 */
describe('variações da foto', () => {
  it('as fotos de antes do lançamento continuam com o mesmo modelo de sempre', () => {
    const antes = VARIACOES_DESDE - 60_000;
    for (let semente = 1; semente < 400; semente += 7) {
      const e = escolhaDaFoto(semente, variacoesDaFoto(antes));
      expect(e.modelo).toBe(MODELOS[semente % MODELOS.length]);
      expect(e.variacao.id).toBe(['fofo-entardecer', 'estreia-marinho', 'gibi-amarelo', 'festa-azul'][semente % 4]);
    }
  });

  it('as fotos novas sorteiam entre as 16, todas aparecem', () => {
    expect(VARIACOES_ATIVAS).toHaveLength(16);
    const vistas = new Set<string>();
    for (let semente = 1; semente <= 160; semente++) vistas.add(escolhaDaFoto(semente, variacoesDaFoto(VARIACOES_DESDE + 1)).variacao.id);
    expect(vistas.size).toBe(16);
  });

  it('os ids das variações são únicos (a escolha fica gravada por id)', () => {
    expect(new Set(VARIACOES.map(v => v.id)).size).toBe(VARIACOES.length);
  });
});

/*
 * A variedade (02/12/2026, tarde: «está baixa e acaba se repetindo»; «a lógica
 * de variação para não repetir, verifique»).
 */
describe('a variedade das fotos novas', () => {
  const novo = (numero: number | null, semente = 77) => escolhaDaFotoTirada({ semente, quando: VARIEDADE_DESDE + 1, numero });

  it('as fotos de antes da variedade continuam iguais (com ou sem número)', () => {
    for (const quando of [VARIACOES_DESDE - 1, VARIACOES_DESDE + 1, VARIEDADE_DESDE - 1]) {
      for (let semente = 1; semente < 300; semente += 13) {
        const antes = escolhaDaFoto(semente, variacoesDaFoto(quando));
        expect(escolhaDaFotoTirada({ semente, quando, numero: 5 })).toEqual(antes);
      }
    }
  });

  it('no rodízio, fotos seguidas nunca têm o mesmo modelo', () => {
    for (let n = 1; n < RODIZIO.length * 6; n++) expect(novo(n).modelo).not.toBe(novo(n + 1).modelo);
  });

  it('um fundo só repete depois de passar por todos', () => {
    for (let inicio = 1; inicio <= RODIZIO.length * 3; inicio += 5) {
      const fundos = Array.from({ length: RODIZIO.length }, (_, i) => novo(inicio + i).variacao.id.split('~')[0]);
      expect(new Set(fundos).size).toBe(RODIZIO.length);
    }
  });

  it('o mesmo fundo volta com outras poses e outra frase', () => {
    for (let i = 1; i <= RODIZIO.length; i++) {
      const vistas = new Set<string>();
      for (let volta = 0; volta < 6; volta++) {
        const e = novo(i + volta * RODIZIO.length);
        vistas.add(`${e.variacao.id}|${e.frase}`);
      }
      expect(vistas.size).toBe(6);
    }
  });

  it('os sete modelos e todos os fundos aparecem', () => {
    expect(new Set(RODIZIO.map(f => f.modelo))).toEqual(new Set(MODELOS_TODOS));
    expect(RODIZIO).toHaveLength(MODELOS_TODOS.reduce((s, m) => s + FUNDOS[m].length, 0));
    expect(new Set(RODIZIO.map(f => f.id)).size).toBe(RODIZIO.length);
  });

  it('sem o número (banco sem a migration), a semente sorteia entre muitas combinações', () => {
    const vistas = new Set<string>();
    const modelos = new Set<string>();
    for (let semente = 1; semente <= 400; semente++) {
      const e = novo(null, semente * 7919);
      vistas.add(`${e.variacao.id}|${e.frase}`);
      modelos.add(e.modelo);
    }
    expect(modelos.size).toBe(MODELOS_TODOS.length);
    expect(vistas.size).toBeGreaterThan(330);
  });

  it('a tirinha tem três poses diferentes', () => {
    for (let n = 1; n < 200; n++) {
      const e = novo(n);
      if (e.modelo !== 'tirinha') continue;
      expect(new Set(e.variacao.maisPoses?.map(p => p.join('-'))).size).toBe(3);
    }
  });

  it('os textos dos modelos novos cabem no desenho', () => {
    for (const m of MANCHETES) expect(quebrar(m, 26).length).toBeLessThanOrEqual(2);
    for (const f of FRASES_DA_TIRINHA) expect(f.length).toBeLessThanOrEqual(40);
    for (const f of FRASES_DO_POSTAL) expect(quebrar(f, 30).length).toBeLessThanOrEqual(2);
  });
});
