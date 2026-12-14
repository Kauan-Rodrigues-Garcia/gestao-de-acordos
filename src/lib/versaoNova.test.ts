import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  JANELA_PEDACO_MS, __resetVersaoParaTestes, ehTelaDeTv, perguntarVersao, podeRecarregarPara,
  podeRecarregarPorPedaco, trocarDeVersaoSePuder, urlDoPedaco, versaoNovaDetectada,
} from './versaoNova';

afterEach(() => {
  __resetVersaoParaTestes();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('travas contra recarga em laço', () => {
  it('cada versão recarrega sozinha no máximo uma vez por aba', () => {
    expect(podeRecarregarPara('200', null)).toBe(true);
    expect(podeRecarregarPara('200', '100')).toBe(true);
    expect(podeRecarregarPara('200', '200')).toBe(false);
  });

  it('arquivo perdido de novo logo depois da recarga não recarrega outra vez', () => {
    const agora = 1_000_000;
    expect(podeRecarregarPorPedaco(agora, null)).toBe(true);
    expect(podeRecarregarPorPedaco(agora, String(agora - 5_000))).toBe(false);
    expect(podeRecarregarPorPedaco(agora, String(agora - JANELA_PEDACO_MS - 1))).toBe(true);
  });
});

describe('perguntarVersao', () => {
  it('versão diferente da que está rodando fica guardada', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ v: 'nova' }) })));
    expect(await perguntarVersao()).toBe('nova');
    expect(versaoNovaDetectada()).toBe('nova');
  });

  it('rede caída não inventa versão', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect(await perguntarVersao()).toBeNull();
    expect(versaoNovaDetectada()).toBeNull();
  });

  it('sem versão nova, trocar de tela não recarrega', () => {
    expect(trocarDeVersaoSePuder()).toBe(false);
  });
});

describe('ehTelaDeTv', () => {
  it('só a TV na parede troca sozinha; a montagem do painel não', () => {
    expect(ehTelaDeTv('/tv')).toBe(true);
    expect(ehTelaDeTv('/tv/')).toBe(true);
    expect(ehTelaDeTv('/modo-tv')).toBe(false);
    expect(ehTelaDeTv('/tvs')).toBe(false);
    expect(ehTelaDeTv('/')).toBe(false);
  });
});

describe('urlDoPedaco', () => {
  it('acha o arquivo de /assets/ no erro do Vite, para pedir de novo por cima do cache', () => {
    expect(urlDoPedaco(new Error('Failed to fetch dynamically imported module: https://gestaodeacordos.bookplay.com.br/assets/Painel-a1B2c3D4.js')))
      .toBe('https://gestaodeacordos.bookplay.com.br/assets/Painel-a1B2c3D4.js');
    expect(urlDoPedaco(new Error('Unable to preload CSS for /assets/index-xyz12345.css'))).toBe('/assets/index-xyz12345.css');
  });

  it('sem arquivo no erro: null (recarrega sem limpar)', () => {
    expect(urlDoPedaco(new Error('outra coisa'))).toBeNull();
    expect(urlDoPedaco(undefined)).toBeNull();
  });
});
