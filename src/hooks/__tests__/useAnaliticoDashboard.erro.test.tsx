/** Falha de leitura não pode virar «nenhum recebimento importado neste mês». */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

const { buscar } = vi.hoisted(() => ({ buscar: vi.fn() }));
vi.mock('@/services/analitico/analitico.service', async importOriginal => ({
  ...(await importOriginal<typeof import('@/services/analitico/analitico.service')>()),
  buscarAnaliticoDashboardMes: buscar,
}));
vi.mock('@/hooks/useEmpresa', () => ({ useEmpresa: () => ({ empresa: { id: 'emp' } }) }));

import { useAnaliticoDashboard } from '../useAnaliticoDashboard';

it('erro aparece como erro, e tentar de novo recupera', async () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;

  buscar.mockResolvedValueOnce({ data: [], dbAtiva: true, error: 'timeout' });
  const h = renderHook(() => useAnaliticoDashboard(true, '2026-12'), { wrapper });
  await waitFor(() => expect(h.result.current.erro).toBe(true));
  expect(h.result.current.carregado).toBe(true);

  buscar.mockResolvedValueOnce({ data: [], dbAtiva: true, error: null });
  await h.result.current.refetch();
  await waitFor(() => expect(h.result.current.erro).toBe(false));
});
