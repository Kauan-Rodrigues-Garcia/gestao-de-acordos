import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Acordo } from '@/lib/supabase';

const { excluir, erro, sucesso } = vi.hoisted(() => ({ excluir: vi.fn(), erro: vi.fn(), sucesso: vi.fn() }));
vi.mock('@/services/excluirAcordos.service', () => ({ excluirAcordosComCopia: excluir }));
vi.mock('@/services/logs.service', () => ({ registrarLog: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: erro, success: sucesso } }));

import { useExclusaoDeAcordos } from '../useExclusaoDeAcordos';

const acordo = (id: string) => ({ id, nr_cliente: id, nome_cliente: id }) as unknown as Acordo;
const removeAcordo = vi.fn();
const refetch = vi.fn(async () => {});

function montar(ids: string[], recorte = 'dezembro') {
  return renderHook(
    (p: { ids: string[]; recorte: string }) => useExclusaoDeAcordos({
      acordos: p.ids.map(acordo), isPP: false, empresaId: 'e', recorte: p.recorte, removeAcordo, refetch,
    }),
    { initialProps: { ids, recorte } },
  );
}

beforeEach(() => { vi.clearAllMocks(); });

describe('useExclusaoDeAcordos', () => {
  it('a seleção atravessa páginas e avisa quantos estão fora da vista', () => {
    const h = montar(['a', 'b']);
    act(() => h.result.current.selecionarTodos());
    h.rerender({ ids: ['c'], recorte: 'dezembro' });
    expect(h.result.current.selecionados).toEqual(['a', 'b']);
    expect(h.result.current.foraDaPagina).toBe(2);
    expect(h.result.current.paginaToda).toBe(false);
    act(() => h.result.current.selecionarTodos());
    expect(h.result.current.selecionados).toEqual(['a', 'b', 'c']);
  });

  it('mudou o filtro, a seleção zera', () => {
    const h = montar(['a']);
    act(() => h.result.current.toggleSelecionado('a'));
    h.rerender({ ids: ['x'], recorte: 'novembro' });
    expect(h.result.current.selecionados).toEqual([]);
  });

  it('no lote, tira da lista só o que saiu e deixa marcado o que ficou', async () => {
    excluir.mockResolvedValue({ excluidos: ['a'], falhas: [{ id: 'b', motivo: 'Sem permissão.' }] });
    const h = montar(['a', 'b']);
    act(() => h.result.current.selecionarTodos());
    await act(() => h.result.current.excluirLote());
    expect(removeAcordo.mock.calls.map(c => c[0])).toEqual(['a']);
    expect(h.result.current.selecionados).toEqual(['b']);
    expect(erro.mock.calls[0][0]).toContain('Sem permissão.');
  });

  it('um acordo recusado continua na lista', async () => {
    excluir.mockResolvedValue({ excluidos: [], falhas: [{ id: 'a', motivo: 'Sem permissão.' }] });
    const h = montar(['a']);
    await act(() => h.result.current.excluirUm(acordo('a')));
    expect(removeAcordo).not.toHaveBeenCalled();
    expect(sucesso).not.toHaveBeenCalled();
  });
});
