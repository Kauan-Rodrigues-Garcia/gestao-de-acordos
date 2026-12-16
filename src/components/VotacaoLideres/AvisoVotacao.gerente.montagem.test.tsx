/**
 * O gerente que administra os Destaques do setor (16/12/2026) — com o banco
 * simulado: depois de votar, o card vira «Acompanhar ao vivo», com quantos já
 * votaram; o painel ao vivo mostra quem está na frente em cada categoria,
 * quem falta, e «Encerrar» vai ao banco.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ApuracaoDaVotacao, RetratoDaVotacao, VotacaoNaLista } from './banco';

vi.mock('framer-motion', () => {
  const limpar = (p: Record<string, unknown>) => {
    const r: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(p)) if (!['initial', 'animate', 'exit', 'transition', 'whileHover', 'whileTap', 'layout'].includes(k)) r[k] = v;
    return r;
  };
  return {
    motion: new Proxy({}, {
      get: (_, tag: string) => ({ children, ...p }: { children?: React.ReactNode }) => {
        const Tag = tag as unknown as React.ElementType;
        return <Tag {...limpar(p)}>{children}</Tag>;
      },
    }),
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  };
});
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ perfil: { id: 'g', perfil: 'gerencia', nome: 'Gerente' } }) }));

const PERGUNTAS = Array.from({ length: 5 }, (_, i) => ({ id: `q${i + 1}`, emoji: '⭐', texto: `Categoria ${i + 1}?` }));
const PESSOAS = ['Gerente', 'Ana', 'Bruno', 'Carla', 'Diego'].map((nome, i) => ({
  id: 'gabcd'[i], nome, foto: null, perfil: i ? 'operador' : 'gerencia', setor: 'Play 5',
}));
const votacao = { id: 'v1', titulo: 'Destaques de 2026 · Play 5', produto: 'cobranca', estado: 'aberta' as const, tipo: 'destaques' as const, aberta_em: null, liberada_em: null };
const minha: RetratoDaVotacao = {
  votacao, perguntas: PERGUNTAS, participantes: PESSOAS, contagem: null, desempates: null, enviado_em: '2026-12-16T10:00:00Z',
};
const naLista: VotacaoNaLista = {
  id: 'v1', titulo: votacao.titulo, produto: 'cobranca', estado: 'aberta', tipo: 'destaques', perguntas: 5,
  participantes: 5, eleitores: 5, votaram: 2, criada_em: '2026-12-16T09:00:00Z', aberta_em: '2026-12-16T09:00:00Z',
  encerrada_em: null, liberada_em: null, cancelada_em: null,
};
const retrato = {
  votacao, perguntas: PERGUNTAS, participantes: PESSOAS, desempates: null, eleitores: null,
  // A parcial: Ana com 2 na 1ª categoria; empate Bruno × Carla na 2ª.
  contagem: [
    { pergunta_id: 'q1', candidato_id: 'a', votos: 2 },
    { pergunta_id: 'q2', candidato_id: 'b', votos: 1 }, { pergunta_id: 'q2', candidato_id: 'c', votos: 1 },
  ],
  envios: [
    { eleitor_id: 'g', nome: 'Gerente', comecou_em: null, enviado_em: '2026-12-16T10:00:00Z', respondidas: 5 },
    { eleitor_id: 'a', nome: 'Ana', comecou_em: null, enviado_em: '2026-12-16T10:05:00Z', respondidas: 5 },
  ],
} as unknown as ApuracaoDaVotacao;

const banco = vi.hoisted(() => ({
  minhas: vi.fn(), resultados: vi.fn(), listar: vi.fn(), apuracao: vi.fn(), encerrar: vi.fn(),
}));
vi.mock('./banco', async importOriginal => ({
  ...(await importOriginal<typeof import('./banco')>()),
  lerMinhasVotacoes: banco.minhas,
  lerMeusResultados: banco.resultados,
  listarVotacoes: banco.listar,
  lerApuracao: banco.apuracao,
  encerrarVotacao: banco.encerrar,
}));

const { AvisoVotacao } = await import('./AvisoVotacao');

describe('AvisoVotacao · gerente dos Destaques', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.values(banco).forEach(f => f.mockReset());
    banco.minhas.mockResolvedValue([minha]);
    banco.resultados.mockResolvedValue([]);
    banco.listar.mockResolvedValue([naLista]);
    banco.apuracao.mockResolvedValue(retrato);
    banco.encerrar.mockResolvedValue(undefined);
  });

  it('já votou: card «Acompanhar ao vivo»; o painel mostra a parcial e quem falta, e encerra pelo banco', async () => {
    Object.defineProperty(window, 'confirm', { value: vi.fn(() => true), configurable: true, writable: true });
    render(<AvisoVotacao recuoEsquerda={16} />);
    expect(await screen.findByText('A votação está rolando')).toBeTruthy();
    expect(screen.getByText('2 de 5 já votaram')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Acompanhar ao vivo/ }));
    expect(await screen.findByText('Na frente')).toBeTruthy();
    expect(banco.apuracao).toHaveBeenCalledWith('v1');
    expect(screen.getByText('Ana')).toBeTruthy();
    expect(screen.getByText('Bruno × Carla')).toBeTruthy();
    // Quem falta: os 3 que não votaram.
    fireEvent.click(screen.getByRole('button', { name: /Faltam 3/ }));
    for (const n of ['Bruno', 'Carla', 'Diego']) expect(screen.getAllByText(n).length).toBeGreaterThan(0);
    // Se acabasse agora: o empate pede decisão.
    fireEvent.click(screen.getByRole('tab', { name: 'Se acabasse agora' }));
    expect(screen.getByText(/Empate: Bruno × Carla/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Encerrar/ }));
    await waitFor(() => expect(banco.encerrar).toHaveBeenCalledWith('v1'));
  });

  it('a votação de outro tipo não vira card de acompanhar', async () => {
    banco.listar.mockResolvedValue([{ ...naLista, tipo: 'lideranca' }]);
    render(<AvisoVotacao recuoEsquerda={16} />);
    await waitFor(() => expect(banco.listar).toHaveBeenCalled());
    expect(screen.queryByText('A votação está rolando')).toBeNull();
  });
});
