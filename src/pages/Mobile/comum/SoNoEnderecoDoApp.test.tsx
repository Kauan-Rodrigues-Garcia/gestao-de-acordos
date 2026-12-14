/**
 * A tela do celular só no endereço do app (07/10/2026): fora dele, desliga os
 * avisos do endereço antigo e vai para a mesma tela no `app.`.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  noApp: true,
  appLigado: true,
  aposentar: vi.fn(() => Promise.resolve()),
}));

vi.mock('@/lib/mobile/preferencia', () => ({
  appCelularLigado: () => mocks.appLigado,
  mobileNesteEndereco: () => mocks.noApp,
  urlNoApp: (c: string) => `https://app.gestaodeacordos.com.br/#${c}`,
}));
vi.mock('@/lib/mobile/push', () => ({ aposentarAvisosDesteEndereco: mocks.aposentar }));

import { SoNoEnderecoDoApp } from './SoNoEnderecoDoApp';

const original = window.location;
const replace = vi.fn();

beforeEach(() => {
  mocks.appLigado = true;
  replace.mockReset();
  mocks.aposentar.mockClear();
  Object.defineProperty(window, 'location', { configurable: true, value: { ...original, replace } });
});
afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: original });
});

function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <SoNoEnderecoDoApp><p>tela do app</p></SoNoEnderecoDoApp>
    </MemoryRouter>,
  );
}

describe('SoNoEnderecoDoApp', () => {
  it('no endereço do app mostra a tela', () => {
    mocks.noApp = true;
    montar('/m');
    expect(screen.getByText('tela do app')).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it('no endereço do site desliga os avisos antigos e vai para a mesma tela no app', async () => {
    mocks.noApp = false;
    montar('/m/equipe?aba=hoje');
    expect(screen.queryByText('tela do app')).toBeNull();
    expect(screen.getByText('Abrindo o app…')).toBeTruthy();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('https://app.gestaodeacordos.com.br/#/m/equipe?aba=hoje'));
    expect(mocks.aposentar).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  /* Link único (14/12/2026): build sem o app — a rota volta para o início, sem ir ao `app.`. */
  it('com o app desligado volta para o início, sem sair do site', () => {
    mocks.appLigado = false;
    mocks.noApp = false;
    render(
      <MemoryRouter initialEntries={['/m/equipe']}>
        <Routes>
          <Route path="/" element={<p>início</p>} />
          <Route path="/m/*" element={<SoNoEnderecoDoApp><p>tela do app</p></SoNoEnderecoDoApp>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('início')).toBeTruthy();
    expect(screen.queryByText('tela do app')).toBeNull();
    expect(replace).not.toHaveBeenCalled();
    expect(mocks.aposentar).not.toHaveBeenCalled();
  });
});
