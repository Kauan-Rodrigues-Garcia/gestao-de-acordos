/** Leitura que falha não vira relatório de fechamento com R$ 0,00 (25/12/2026). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ analitico: vi.fn(), resumo: vi.fn(), falhaEm: '' }));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(async () => ({ data: [], error: null })),
    from: (tabela: string) => {
      const r = tabela === m.falhaEm ? { data: null, error: { message: 'caiu' } } : { data: [], error: null };
      const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve(r).then(ok) };
      return supaEncadeado(q);
    },
  },
}));
function supaEncadeado(q: Record<string, unknown>): unknown {
  return new Proxy(q, { get: (t, k) => (k === 'then' ? t.then : () => supaEncadeado(q)) });
}
vi.mock('@/services/analitico/analitico.service', async importOriginal => ({
  ...(await importOriginal<typeof import('@/services/analitico/analitico.service')>()),
  buscarAnaliticoDashboardMes: m.analitico,
  buscarResumoOperadoresAnalitico: m.resumo,
  buscarSetoresDoRetrato: vi.fn(async () => null),
  buscarDestaquesDoMes: vi.fn(async () => ({ data: [], error: null })),
  buscarFontesDeEscopo: vi.fn(async () => ({
    setoresAlternativos: new Set(), operadorEquipeMap: {}, equipesExtrasPorOperador: {}, setorDaEquipe: {},
  })),
}));

import { montarFechamento } from './fechamento.service';

const params = {
  empresaId: 'e', empresaNome: 'Empresa', mes: '2026-11', nivel: 'diretoria', isPaguePlay: false,
} as unknown as Parameters<typeof montarFechamento>[0];

beforeEach(() => {
  m.falhaEm = '';
  m.analitico.mockResolvedValue({ data: [], dbAtiva: true, error: null });
  m.resumo.mockResolvedValue({ data: [], error: null });
});

describe('montarFechamento com leitura falhada', () => {
  it('recebimentos', async () => {
    m.analitico.mockResolvedValue({ data: [], dbAtiva: true, error: 'timeout' });
    await expect(montarFechamento(params)).rejects.toThrow('não foi possível ler os recebimentos do mês');
  });
  it('resumo por operador', async () => {
    m.resumo.mockResolvedValue({ data: [], error: 'timeout' });
    await expect(montarFechamento(params)).rejects.toThrow('o resumo por operador');
  });
  it.each([['metas', 'as metas'], ['perfis', 'os operadores'], ['setores', 'os setores']])('%s', async (tabela, frase) => {
    m.falhaEm = tabela;
    await expect(montarFechamento(params)).rejects.toThrow(frase);
  });
  it('mês realmente vazio continua saindo, com o aviso', async () => {
    const d = await montarFechamento(params);
    expect(d.avisos.join(' ')).toContain('Nenhum recebimento importado');
  });
});
