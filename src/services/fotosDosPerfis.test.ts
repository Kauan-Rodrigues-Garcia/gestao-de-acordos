import { beforeEach, describe, expect, it, vi } from 'vitest';

const pedidos: string[][] = [];
let falharLote: number | null = null;

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        in: (_col: string, ids: string[]) => {
          const n = pedidos.push([...ids]) - 1;
          if (n === falharLote) return Promise.resolve({ data: null, error: { message: '414 URI Too Long' } });
          return Promise.resolve({ data: ids.map(id => ({ id, foto_url: `https://x/${id}.jpg` })), error: null });
        },
      }),
    }),
  },
}));

import { buscarFotosDosPerfis, IDS_POR_PEDIDO_FOTOS } from './fotosDosPerfis';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `op-${i}`);

describe('buscarFotosDosPerfis', () => {
  beforeEach(() => { pedidos.length = 0; falharLote = null; vi.spyOn(console, 'warn').mockImplementation(() => {}); });

  it('nunca pede mais de 100 ids numa URL', async () => {
    const m = await buscarFotosDosPerfis(ids(250));
    expect(pedidos.map(p => p.length)).toEqual([100, 100, 50]);
    expect(pedidos.every(p => p.length <= IDS_POR_PEDIDO_FOTOS)).toBe(true);
    expect(Object.keys(m)).toHaveLength(250);
    expect(m['op-249']).toBe('https://x/op-249.jpg');
  });

  it('lote que falha fica sem foto, os outros seguem', async () => {
    falharLote = 1;
    const m = await buscarFotosDosPerfis(ids(250));
    expect(Object.keys(m)).toHaveLength(150);
    expect(m['op-0']).toBeDefined();
    expect(m['op-150']).toBeUndefined();
  });

  it('sem ids não pede nada; ids repetidos vão uma vez', async () => {
    expect(await buscarFotosDosPerfis([])).toEqual({});
    expect(pedidos).toHaveLength(0);
    await buscarFotosDosPerfis(['a', 'a', '', 'b']);
    expect(pedidos).toEqual([['a', 'b']]);
  });
});
