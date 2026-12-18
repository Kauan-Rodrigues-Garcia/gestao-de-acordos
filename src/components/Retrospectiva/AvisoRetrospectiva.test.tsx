/** O aviso: carregando não mostra nada, abre na hora marcada, volta minimizado depois do F5 e some ao recolher. */
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MinhaRetro, RetroParaMim } from './banco';

const m = vi.hoisted(() => ({
  lerMinha: vi.fn(), informarCarga: vi.fn(async () => {}), carregarAosPoucos: vi.fn(), limparVideos: vi.fn(async () => {}), impersonando: vi.fn((): unknown => null),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ perfil: PERFIL }) }));
vi.mock('@/services/impersonacao.service', () => ({ getImpersonacaoAtiva: m.impersonando }));
vi.mock('./banco', async original => ({ ...await original<typeof import('./banco')>(), lerMinha: m.lerMinha, informarCarga: m.informarCarga }));
vi.mock('./cargaDoVideo', async original => ({ ...await original<typeof import('./cargaDoVideo')>(), carregarAosPoucos: m.carregarAosPoucos, limparVideos: m.limparVideos }));
vi.mock('./drive', () => ({ VIDEO_DO_DRIVE: null }));
vi.mock('./PlayerRetrospectiva', () => ({
  PlayerRetrospectiva: (p: { inicio: { mini: boolean } | null; podeFechar: boolean }) => <div data-testid="player" data-mini={String(!!p.inicio?.mini)} data-fecha={String(p.podeFechar)} />,
}));
import { AvisoRetrospectiva } from './AvisoRetrospectiva';

const PERFIL = { id: 'ana', nome: 'Ana Souza' };
const MIN = 60_000;
const iso = (ms: number) => new Date(ms).toISOString();
const retro = (p: Partial<RetroParaMim> = {}): MinhaRetro => ({
  ativo: true, para_mim: true, agora: iso(Date.now()), liberado_em: null, video: { versao: 'v1', partes: 4, bytes: 16, parte_bytes: 4 },
  carregar_desde: iso(Date.now()), janela_min: 30, vista: null, resposta: null, ...p,
});
// Em passos de 1 s: dentro de um `act` só, o React aplica os estados apenas no fim.
const passar = async (ms: number) => {
  for (let t = 0; t < ms; t += 1_000) await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.clearAllMocks();
  m.impersonando.mockReturnValue(null);
  m.carregarAosPoucos.mockImplementation(async (_v: unknown, o: { aoAndar: (n: number) => void }) => { for (let n = 0; n <= 4; n++) o.aoAndar(n); });
});
afterEach(() => { vi.useRealTimers(); });

describe('AvisoRetrospectiva', () => {
  it('carrega sem mostrar nada e abre na hora marcada, pelo relógio do banco', async () => {
    // O relógio deste computador está 3 min atrasado em relação ao do banco.
    const banco = Date.now() + 3 * MIN;
    m.lerMinha.mockResolvedValue(retro({ agora: iso(banco), liberado_em: iso(banco + MIN) }));
    const { container } = render(<AvisoRetrospectiva />);
    await passar(50_000);
    expect(m.informarCarga).toHaveBeenLastCalledWith('v1', 4, null);
    expect(container.textContent).toBe('');
    await passar(15_000);
    expect(screen.getByTestId('player').dataset).toMatchObject({ mini: 'false', fecha: 'false' });
  });

  it('lançada com o vídeo pela metade: mostra quanto falta, e não abre', async () => {
    m.carregarAosPoucos.mockImplementation((_v: unknown, o: { aoAndar: (n: number) => void }) => { o.aoAndar(2); return new Promise(() => {}); });
    m.lerMinha.mockResolvedValue(retro({ liberado_em: iso(Date.now()) }));
    render(<AvisoRetrospectiva />);
    await passar(10_000);
    expect(screen.queryByTestId('player')).toBeNull();
    expect(screen.getByRole('button').textContent).toContain('preparando 50%');
  });

  it('depois do F5 volta minimizada; recolhida, some', async () => {
    localStorage.setItem('retro2026:estado:ana:v1', JSON.stringify({ t: 42, mini: false, canto: null }));
    m.lerMinha.mockResolvedValue(retro({ liberado_em: iso(Date.now()) }));
    render(<AvisoRetrospectiva />);
    await passar(5_000);
    expect(screen.getByTestId('player').dataset.mini).toBe('true');
    m.lerMinha.mockResolvedValue({ ativo: false, para_mim: false });
    await passar(3 * MIN);
    expect(screen.queryByTestId('player')).toBeNull();
    expect(m.limparVideos).toHaveBeenLastCalledWith();
  });

  it('quem já viu até o fim não carrega de novo: só a pílula para escrever', async () => {
    m.lerMinha.mockResolvedValue(retro({ liberado_em: iso(Date.now()), vista: { vezes: 1, ate_o_fim: true } }));
    render(<AvisoRetrospectiva />);
    await passar(5_000);
    expect(m.carregarAosPoucos).not.toHaveBeenCalled();
    expect(screen.getByRole('button').textContent).toContain('conte o que quer em 2027');
  });

  it('«Entrar como»: nem pergunta ao banco', async () => {
    m.impersonando.mockReturnValue({ alvoId: 'ana' });
    render(<AvisoRetrospectiva />);
    await passar(5_000);
    expect(m.lerMinha).not.toHaveBeenCalled();
  });
});
