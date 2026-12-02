import { describe, expect, it } from 'vitest';
import { MODELOS, VARIACOES, VARIACOES_ATIVAS, VARIACOES_DESDE, escolhaDaFoto, variacoesDaFoto } from './modelos';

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
