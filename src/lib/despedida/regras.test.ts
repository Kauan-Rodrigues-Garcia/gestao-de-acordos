import { describe, expect, it } from 'vitest';
import {
  armazemDoNavegador, despedidaNesteEndereco, DURACAO_SEGUNDOS, encerrada, formatarRelogio, idDoAparelho, inicioDaContagem,
  marcarEncerrada, modoTeste, normalizarEstado, segundosRestantes, textoCurtidas, zerar,
} from './regras';

function armazem() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
}

describe('despedida — onde vale', () => {
  it('só nos endereços antigos da Vercel', () => {
    expect(despedidaNesteEndereco('gestaodeacordos.com.br', '')).toBe(true);
    expect(despedidaNesteEndereco('bookplay.gestaodeacordos.com.br', '')).toBe(true);
    expect(despedidaNesteEndereco('gestao-de-acordos.vercel.app', '')).toBe(true);
  });

  it('nunca no link novo, nem com o parâmetro de teste', () => {
    expect(despedidaNesteEndereco('gestaodeacordos.bookplay.com.br', '')).toBe(false);
    expect(despedidaNesteEndereco('gestaodeacordos.bookplay.com.br', '?despedida=teste')).toBe(false);
  });

  it('teste só no localhost e só com o parâmetro', () => {
    expect(modoTeste('localhost', '?despedida=teste')).toBe(true);
    expect(modoTeste('127.0.0.1', '?despedida=teste&segundos=20')).toBe(true);
    expect(modoTeste('localhost', '')).toBe(false);
    expect(despedidaNesteEndereco('localhost', '')).toBe(false);
  });
});

describe('despedida — estado', () => {
  it('qualquer coisa fora do previsto é desligada', () => {
    expect(normalizarEstado('ativa')).toBe('ativa');
    expect(normalizarEstado('mudando')).toBe('mudando');
    expect(normalizarEstado('ATIVA')).toBe('desligada');
    expect(normalizarEstado(null)).toBe('desligada');
  });
});

describe('despedida — prazo de 5 minutos por pessoa', () => {
  it('a contagem começa na primeira abertura e não zera ao recarregar', () => {
    const a = armazem();
    expect(inicioDaContagem(a, 1_000)).toBe(1_000);
    expect(inicioDaContagem(a, 90_000)).toBe(1_000);
  });

  it('início no futuro (relógio mexido) recomeça agora', () => {
    const a = armazem();
    a.setItem('despedida:inicio', '999999');
    expect(inicioDaContagem(a, 5_000)).toBe(5_000);
  });

  it('conta para baixo e para no zero', () => {
    expect(segundosRestantes(0, 0)).toBe(DURACAO_SEGUNDOS);
    expect(segundosRestantes(0, 1_000)).toBe(DURACAO_SEGUNDOS - 1);
    expect(segundosRestantes(0, 299_500)).toBe(1);
    expect(segundosRestantes(0, 300_000)).toBe(0);
    expect(segundosRestantes(0, 900_000)).toBe(0);
  });

  it('encerrada fica gravada; zerar apaga', () => {
    const a = armazem();
    expect(encerrada(a)).toBe(false);
    marcarEncerrada(a);
    expect(encerrada(a)).toBe(true);
    zerar(a);
    expect(encerrada(a)).toBe(false);
  });

  it('relógio m:ss', () => {
    expect(formatarRelogio(300)).toBe('5:00');
    expect(formatarRelogio(59)).toBe('0:59');
    expect(formatarRelogio(61)).toBe('1:01');
  });
});

describe('despedida — curtidas', () => {
  it('um id por aparelho, sempre o mesmo', () => {
    const a = armazem();
    const id = idDoAparelho(a, () => '11111111-2222-3333-4444-555555555555');
    expect(id).toBe('11111111-2222-3333-4444-555555555555');
    expect(idDoAparelho(a, () => 'outro')).toBe(id);
  });

  it('id estragado é trocado', () => {
    const a = armazem();
    a.setItem('despedida:aparelho', 'lixo');
    expect(idDoAparelho(a, () => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee')).toBe('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
  });

  it('texto da contagem', () => {
    expect(textoCurtidas(0)).toBe('Seja o primeiro a curtir');
    expect(textoCurtidas(1)).toBe('1 curtida');
    expect(textoCurtidas(1234)).toBe('1.234 curtidas');
  });
});

describe('despedida — armazenamento bloqueado', () => {
  it('Safari com localStorage nulo não quebra (Sentry GESTAO-DE-ACORDOS-24)', () => {
    const a = armazemDoNavegador({ localStorage: null });
    expect(encerrada(a)).toBe(false);
    marcarEncerrada(a);
    expect(encerrada(a)).toBe(true);
  });

  it('localStorage que lança SecurityError cai na memória da aba', () => {
    const bloqueado = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('SecurityError'); },
      removeItem: () => { throw new Error('SecurityError'); },
    } as unknown as Storage;
    const a = armazemDoNavegador({ localStorage: bloqueado });
    expect(() => inicioDaContagem(a, 1_000)).not.toThrow();
  });

  it('com localStorage normal, grava nele', () => {
    const disco = armazem() as unknown as Storage;
    marcarEncerrada(armazemDoNavegador({ localStorage: disco }));
    expect(encerrada(disco)).toBe(true);
  });
});
