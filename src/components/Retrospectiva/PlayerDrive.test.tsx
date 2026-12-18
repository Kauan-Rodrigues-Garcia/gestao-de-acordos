/** Pelo Drive: não baixa nada antes, abre grande no lançamento, só minimiza, e «Já assisti» leva ao texto. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ lerMinha: vi.fn(), marcarVista: vi.fn(async () => {}), carregarAosPoucos: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ perfil: { id: 'ana', nome: 'Ana' } }) }));
vi.mock('@/services/impersonacao.service', () => ({ getImpersonacaoAtiva: () => null }));
vi.mock('./drive', () => ({ VIDEO_DO_DRIVE: 'about:blank', DURACAO_MS: 200_000 }));
vi.mock('./banco', async original => ({ ...await original<typeof import('./banco')>(), lerMinha: m.lerMinha, marcarVista: m.marcarVista }));
vi.mock('./cargaDoVideo', async original => ({ ...await original<typeof import('./cargaDoVideo')>(), carregarAosPoucos: m.carregarAosPoucos, limparVideos: vi.fn(async () => {}) }));
import { AvisoRetrospectiva } from './AvisoRetrospectiva';

const agora = () => new Date().toISOString();
const passar = async (s: number) => { for (let i = 0; i < s; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1_000); }); };
beforeEach(async () => {
  await import('./PlayerDrive');
  await import('./PlayerRetrospectiva');
  vi.useFakeTimers();
  localStorage.clear();
  m.lerMinha.mockResolvedValue({ ativo: true, para_mim: true, agora: agora(), liberado_em: agora(), carregar_desde: agora(), janela_min: 30,
    video: { versao: 'v1', partes: 4, bytes: 16, parte_bytes: 4 }, vista: null, resposta: null });
});
afterEach(() => { vi.useRealTimers(); });

it('abre pelo Drive sem baixar, minimiza sem recarregar, volta minimizado e termina no texto', async () => {
  const { unmount } = render(<AvisoRetrospectiva />);
  await passar(5);
  const quadro = screen.getByTitle('Vídeo da Retrospectiva 2026');
  expect(m.carregarAosPoucos).not.toHaveBeenCalled();
  expect(document.documentElement.className).toContain('retro-cheia');
  expect(screen.queryByText('Já assisti')).toBeNull();
  fireEvent.click(screen.getByText('Minimizar'));
  expect(document.documentElement.className).not.toContain('retro-cheia');
  expect(screen.getByTitle('Vídeo da Retrospectiva 2026')).toBe(quadro);

  unmount();
  render(<AvisoRetrospectiva />);
  await passar(5);
  expect(screen.getByText('Ampliar')).toBeTruthy();
  await passar(200);
  fireEvent.click(screen.getByText('Já assisti'));
  await passar(2);
  expect(m.marcarVista).toHaveBeenLastCalledWith(true);
  expect(screen.queryByTitle('Vídeo da Retrospectiva 2026')).toBeNull();
  expect(document.querySelector('textarea')).toBeTruthy();
  expect(screen.queryByText('Assistir de novo')).toBeNull();
});
