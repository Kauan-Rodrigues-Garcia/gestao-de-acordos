/**
 * O banco que barra uma gravação não devolve erro: devolve zero linhas. Estes
 * três serviços existem para a tela não ler isso como sucesso (25/12/2026).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, from } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/supabaseSemTipo', () => ({ rpcSemTipo: rpc, tabelaSemTipo: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { from, rpc: vi.fn() } }));

import { excluirAcordosComCopia } from '../excluirAcordos.service';
import { gravarNoAcordo, SEM_PERMISSAO_NO_ACORDO } from '../gravarNoAcordo.service';
import { definirSituacao } from '../situacaoUsuario.service';

function respostaDoUpdate(r: { data: unknown; error: { message: string } | null }) {
  const update = vi.fn(() => ({ eq: () => ({ select: async () => r }) }));
  from.mockReturnValue({ update });
  return update;
}

beforeEach(() => { rpc.mockReset(); from.mockReset(); });

describe('excluirAcordosComCopia', () => {
  it('separa o que saiu do que o banco segurou, com o motivo', async () => {
    rpc.mockResolvedValue({
      data: [
        { acordo_id: 'a', excluido: true, erro: null },
        { acordo_id: 'b', excluido: false, erro: 'ACORDO_SEM_ALCANCE: ...' },
      ],
      error: null,
    });
    const r = await excluirAcordosComCopia(['a', 'b', 'a']);
    expect(rpc).toHaveBeenCalledWith('fn_acordos_excluir', { p_ids: ['a', 'b'] });
    expect(r.excluidos).toEqual(['a']);
    expect(r.falhas).toEqual([{ id: 'b', motivo: 'Você vê este acordo, mas não tem permissão para excluí-lo.' }]);
  });

  it('acordo que o banco não mencionou conta como falha, nunca como excluído', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const r = await excluirAcordosComCopia(['a']);
    expect(r.excluidos).toEqual([]);
    expect(r.falhas).toHaveLength(1);
  });

  it('um lote que cai não leva os outros junto', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    rpc
      .mockResolvedValueOnce({ data: null, error: { message: 'rede' } })
      .mockImplementationOnce(async (_n: string, a: { p_ids: string[] }) => ({
        data: a.p_ids.map(id => ({ acordo_id: id, excluido: true, erro: null })), error: null,
      }));
    const r = await excluirAcordosComCopia(Array.from({ length: 30 }, (_, i) => `a${i}`));
    expect(r.falhas).toHaveLength(25);
    expect(r.excluidos).toHaveLength(5);
    warn.mockRestore();
  });
});

describe('gravarNoAcordo', () => {
  it('null quando gravou', async () => {
    const update = respostaDoUpdate({ data: [{ id: 'a' }], error: null });
    expect(await gravarNoAcordo('a', { status: 'pago' })).toBeNull();
    expect(update).toHaveBeenCalledWith({ status: 'pago' });
  });
  it('zero linhas é falta de permissão', async () => {
    respostaDoUpdate({ data: [], error: null });
    expect(await gravarNoAcordo('a', { status: 'pago' })).toBe(SEM_PERMISSAO_NO_ACORDO);
  });
});

describe('definirSituacao', () => {
  it('desligar sem permissão não diz que desligou', async () => {
    respostaDoUpdate({ data: [], error: null });
    const { error } = await definirSituacao('p1', 'desligado');
    expect(error).toMatch(/não tem permissão/);
  });
  it('desligar com permissão grava e devolve sem erro', async () => {
    const update = respostaDoUpdate({ data: [{ id: 'p1' }], error: null });
    expect(await definirSituacao('p1', 'desligado')).toEqual({ error: null });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ situacao: 'desligado', ativo: false }));
  });
});
