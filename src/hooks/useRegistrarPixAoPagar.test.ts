/**
 * useRegistrarPixAoPagar — o acordo recorrente que vira pago entra no Pix,
 * mas só para quem trabalha com Pix (a aba liberada).
 *
 * 04/12/2026: a Manutenção tem a aba Pix desligada no mapa do setor, e mesmo
 * assim 31 Pix das operadoras de lá entraram pelo registro automático.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const permissoes = vi.hoisted(() => new Set<string>());
const registrarMock = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ perfil: { id: 'me-1', nome: 'Eu', setor_id: 'setor-A' } }),
}));
vi.mock('@/hooks/useEmpresa', () => ({ useEmpresa: () => ({ empresa: { id: 'emp-1' } }) }));
vi.mock('@/hooks/useCargoPermissoes', () => ({
  useCargoPermissoes: () => ({ temPermissao: (k: string) => permissoes.has(k) }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn() } }));
vi.mock('@/services/pixAutomaticoDoAcordo.service', () => ({
  registrarAcordoPagoNoPix: (...a: unknown[]) => registrarMock(...a),
  avisoPixDoAcordoPago: () => null,
}));

import { useRegistrarPixAoPagar } from './useRegistrarPixAoPagar';
import type { AcordoParaPix } from '@/services/pixAutomaticoDoAcordo.service';

const acordo = { id: 'a1', nr_cliente: '900', status: 'pago', tipo: 'pix_automatico' } as unknown as AcordoParaPix;

describe('useRegistrarPixAoPagar', () => {
  beforeEach(() => {
    permissoes.clear();
    registrarMock.mockReset().mockResolvedValue({ tipo: 'registrado' });
  });

  it('com a aba Pix liberada, registra no Pix', async () => {
    permissoes.add('ver_pix_automatico').add('pix_escopo_individual');
    const { result } = renderHook(() => useRegistrarPixAoPagar());
    await result.current(acordo);
    expect(registrarMock).toHaveBeenCalledTimes(1);
  });

  it('sem a aba Pix (setor que não trabalha com Pix), não registra nada', async () => {
    const { result } = renderHook(() => useRegistrarPixAoPagar());
    await result.current(acordo);
    expect(registrarMock).not.toHaveBeenCalled();
  });
});
