import { describe, expect, it } from 'vitest';
import { comandoNoEnsaio } from './estado';
import { desvio, LENTE_K } from './lente';
import { roteiroDoSom, POS_INICIO } from './som';
import {
  ACENDE_S, CREDITOS_S, CREDITOS_T, ENGOLE_T, ESTADO_VAZIO, SOME_S, SUGA_T, SURGE_S,
  geometria, momento, noEscuro, raioDoBuraco, trava, type Estado,
} from './tempo';

const T0 = Date.UTC(2026, 11, 18, 19, 0, 0);
const s = (seg: number) => T0 + seg * 1000;

describe('buraco negro: fases', () => {
  it('desligado: nada', () => {
    expect(momento(T0, ESTADO_VAZIO).fase).toBe('nada');
  });

  it('ativado: surge e fica parado, sem música e sem trava', () => {
    const e: Estado = { ativadoEm: T0, iniciadoEm: null, desligadoEm: null };
    expect(momento(s(1), e).fase).toBe('surge');
    expect(momento(s(SURGE_S + 0.1), e).fase).toBe('parado');
    expect(momento(s(3600), e).fase).toBe('parado');
    expect(roteiroDoSom(momento(s(30), e))).toBeNull();
    expect(trava('parado')).toBe(false);
  });

  it('iniciado: música, sucção no drop, escuro na pancada, créditos no corte, cartão fica', () => {
    const e: Estado = { ativadoEm: T0, iniciadoEm: s(60), desligadoEm: null };
    expect(momento(s(60 + 1), e).fase).toBe('musica');
    expect(momento(s(60 + SUGA_T + 0.1), e).fase).toBe('suga');
    expect(momento(s(60 + ENGOLE_T + 0.1), e).fase).toBe('escuro');
    expect(momento(s(60 + CREDITOS_T + 0.1), e).fase).toBe('creditos');
    expect(momento(s(60 + CREDITOS_T + CREDITOS_S + 0.1), e).fase).toBe('cartao');
    expect(momento(s(60 + 3600), e).fase).toBe('cartao');
    expect(trava('musica') && trava('creditos') && trava('cartao')).toBe(true);
    expect(noEscuro('suga')).toBe(false);
    expect(noEscuro('escuro')).toBe(true);
  });

  it('desligar depois do escuro acende a luz; antes, o buraco só some', () => {
    const escuro: Estado = { ativadoEm: T0, iniciadoEm: s(10), desligadoEm: s(10 + 100) };
    expect(momento(s(10 + 100 + 1), escuro).fase).toBe('acende');
    expect(momento(s(10 + 100 + ACENDE_S + 0.1), escuro).fase).toBe('nada');
    const cedo: Estado = { ativadoEm: T0, iniciadoEm: null, desligadoEm: s(50) };
    expect(momento(s(50.5), cedo).fase).toBe('some');
    expect(momento(s(50 + SOME_S + 0.1), cedo).fase).toBe('nada');
  });

  it('o buraco não cresce: mesmo tamanho parado, com a música e nos créditos (fora o clímax)', () => {
    const e: Estado = { ativadoEm: T0, iniciadoEm: s(60), desligadoEm: null };
    const r0 = raioDoBuraco(1366, 768);
    expect(geometria(momento(s(30), e), 1366, 768).rs).toBeCloseTo(r0);
    expect(geometria(momento(s(60 + 20), e), 1366, 768).rs).toBeCloseTo(r0);
    expect(geometria(momento(s(60 + CREDITOS_T + 60), e), 1366, 768).rs).toBeCloseTo(r0);
    const g = geometria(momento(s(30), e), 1366, 768);
    expect(g.x).toBe(683);
    expect(g.y).toBeLessThan(768 * 0.2);
  });

  it('o buraco nasce de um ponto', () => {
    const e: Estado = { ativadoEm: T0, iniciadoEm: null, desligadoEm: null };
    expect(geometria(momento(s(0.05), e), 1366, 768).rs).toBe(0);
    expect(geometria(momento(s(SURGE_S), e), 1366, 768).rs).toBeCloseTo(raioDoBuraco(1366, 768));
  });
});

describe('buraco negro: comandos do ensaio (as regras do banco)', () => {
  it('ativar, iniciar e desligar', () => {
    const a = comandoNoEnsaio(ESTADO_VAZIO, 'ativar', 1000);
    expect(a).toEqual({ ativadoEm: 1000, iniciadoEm: null, desligadoEm: null });
    const i = comandoNoEnsaio(a, 'iniciar', 5000);
    expect(i).toEqual({ ativadoEm: 1000, iniciadoEm: 5000, desligadoEm: null });
    // Iniciar de novo não recomeça (clique duplo não volta a música).
    expect(comandoNoEnsaio(i, 'iniciar', 9000)).toBe(i);
    const d = comandoNoEnsaio(i, 'desligar', 7000);
    expect(d.desligadoEm).toBe(7000);
    // Ativar depois de desligado começa do zero.
    expect(comandoNoEnsaio(d, 'ativar', 8000)).toEqual({ ativadoEm: 8000, iniciadoEm: null, desligadoEm: null });
  });
});

describe('buraco negro: lente', () => {
  it('não desloca nada na borda nem dentro da sombra', () => {
    expect(desvio(0.99, 0)).toEqual([0, 0]);
    expect(desvio(0.5 / LENTE_K, 0)).toEqual([0, 0]);
  });
  it('puxa a imagem para o centro, mais forte perto do anel', () => {
    const [perto] = desvio(1.5 / LENTE_K, 0);
    const [longe] = desvio(3 / LENTE_K, 0);
    expect(perto).toBeLessThan(0);
    expect(Math.abs(perto)).toBeGreaterThan(Math.abs(longe));
  });
});

describe('buraco negro: música', () => {
  const e: Estado = { ativadoEm: T0, iniciadoEm: s(0), desligadoEm: null };
  it('entra no Iniciar, baixa, e sobe até o cheio no drop', () => {
    const r1 = roteiroDoSom(momento(s(3), e))!;
    expect(r1.pos).toBeCloseTo(POS_INICIO + 3);
    expect(r1.volume).toBeLessThan(0.4);
    const v = [5, 12, 20, 28.9].map((t) => roteiroDoSom(momento(s(t), e))!.volume);
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);
    expect(roteiroDoSom(momento(s(SUGA_T + 1), e))!.volume).toBeCloseTo(1, 1);
  });
  it('os créditos começam no corte seco da faixa (45,4 s do arquivo)', () => {
    expect(roteiroDoSom(momento(s(CREDITOS_T), e))!.pos).toBeCloseTo(45.4);
  });
  it('a faixa (200 s) cobre os créditos inteiros; depois, silêncio com o cartão', () => {
    expect(POS_INICIO + CREDITOS_T + CREDITOS_S + 5).toBeLessThan(200);
    expect(roteiroDoSom(momento(s(CREDITOS_T + CREDITOS_S + 6), e))).toBeNull();
  });
});

describe('buraco negro: créditos', () => {
  it('o rolo tem todo mundo e sobe numa velocidade de créditos de cinema', async () => {
    const { montarRolo } = await import('./creditos');
    const { altura, blocos } = montarRolo();
    const vel = (altura + 1080) / (127 - 8);
    expect(vel).toBeGreaterThan(60);
    expect(vel).toBeLessThan(170);
    expect(blocos.length).toBeGreaterThan(50);
  });
});

describe('buraco negro: quem entra no rolo', () => {
  const p = (nome: string, perfil: string, setor: string | null, clones: string[] = [], empresa = 'BOOKPLAY') =>
    ({ nome, empresa, setor, perfil, celula: -1, url: null, clones });

  it('só a cobrança: administração só Marcelinho e Cleomar; clones contam; geral, padrão, comercial e cantina ficam fora', async () => {
    const { montarRolo } = await import('./creditos');
    const { pessoas } = montarRolo([
      p('Cleber Junior', 'super_admin', 'Inteligência e Gestão'),
      p('Marcelinho', 'administrador', 'Inteligência e Gestão'),
      p('Cleomar Souza', 'administrador', null),
      p('Outra Pessoa', 'administrador', 'Inteligência e Gestão'),
      p('Ana Play', 'operador', 'Play 1'),
      p('Bia Clone', 'operador', 'Play 2', ['Treinamento']),
      p('Caio Digital', 'operador', 'Setor Padrão', ['Marília Digital']),
      p('Duda Padrao', 'operador', 'Setor Padrão'),
      p('Robo Geral', 'operador', 'Geral'),
      p('Eva Cantina', 'cantina', 'Play 1'),
      p('Fabi Rh', 'rh', 'Play 1'),
      p('Gil Vendas', 'operador', 'Vendas', [], 'COMERCIAL'),
      p('Supervisão Play 1', 'operador', 'Play 1'),
    ]);
    // Cleber, Marcelinho, Cleomar, Ana, Bia (uma vez só, mesmo em dois setores) e Caio (pelo clone).
    expect(pessoas).toBe(6);
  });

  it('clone no Marília Digital ou no Treinamento sai do setor do cadastro (uma seção só)', async () => {
    const { montarRolo } = await import('./creditos');
    const so = montarRolo([p('Xavier Play', 'operador', 'Play 5')]).altura;
    const noDigital = montarRolo([p('Xavier Play', 'operador', 'Play 5', ['Marília Digital'])]).altura;
    const noTreino = montarRolo([p('Xavier Play', 'operador', 'Play 5', ['Treinamento Marília'])]).altura;
    const cloneComum = montarRolo([p('Xavier Play', 'operador', 'Play 5', ['Play 1'])]).altura;
    expect(noDigital).toBe(so);
    expect(noTreino).toBe(so);
    expect(cloneComum).toBeGreaterThan(so);
  });
});
