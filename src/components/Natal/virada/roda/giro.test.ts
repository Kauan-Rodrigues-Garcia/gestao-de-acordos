import { describe, expect, it } from 'vitest';
import { EPOCA } from '../../musica';
import { AGENDA_LIVRE } from '../../trem/agenda';
import {
  CABINES, VOLTA_MS, chaveDaVolta, minutoEmBrasilia, naPlataforma, posicaoDaCabine, rodaAberta,
  segundosAtePlataforma, viagemDaCabine, voltaDaChave,
} from './giro';
import { paresDoDia } from './cabines';
import { ehVirada, INICIO_DA_VIRADA } from '../fase';

const naVolta = (n: number, fracao: number) => EPOCA + (n + fracao) * VOLTA_MS;

describe('giro da roda-gigante', () => {
  it('a cabine 0 está no alto no começo da volta e na plataforma no meio', () => {
    expect(posicaoDaCabine(naVolta(10, 0), 0)).toBeCloseTo(0);
    expect(posicaoDaCabine(naVolta(10, 0.5), 0)).toBeCloseTo(0.5);
    expect(naPlataforma(naVolta(10, 0.5), 0)).toBe(true);
    expect(naPlataforma(naVolta(10, 0.25), 0)).toBe(false);
  });

  it('a viagem da cabine muda exatamente ao passar pela plataforma', () => {
    expect(viagemDaCabine(naVolta(10, 0.499), 0)).toBe(9);
    expect(viagemDaCabine(naVolta(10, 0.501), 0)).toBe(10);
    // A cabine 4 está meia volta adiante: embarca no começo da volta.
    expect(viagemDaCabine(naVolta(10, -0.001), 4)).toBe(9);
    expect(viagemDaCabine(naVolta(10, 0.001), 4)).toBe(10);
  });

  it('uma cabine chega à plataforma a cada VOLTA/CABINES', () => {
    const agora = naVolta(10, 0.5);
    const tempos = Array.from({ length: CABINES }, (_, i) => segundosAtePlataforma(agora + 1000, i)).sort((a, b) => a - b);
    expect(tempos[1] - tempos[0]).toBe(VOLTA_MS / CABINES / 1000);
  });

  it('a chave da volta vai e volta', () => {
    for (const n of [0, 1, 37, 12345]) expect(voltaDaChave(chaveDaVolta(n))).toBe(n);
  });

  it('abre no horário da agenda (Brasília) e fecha fora dele', () => {
    const agenda = { ...AGENDA_LIVRE, abreMin: 8 * 60, fechaMin: 17 * 60 };
    const dia = Date.UTC(2026, 11, 2, 3, 0, 0); // 02/12 00:00 em Brasília
    expect(minutoEmBrasilia(dia + 9 * 3_600_000)).toBe(9 * 60);
    expect(rodaAberta(dia + 9 * 3_600_000, agenda)).toBe(true);
    expect(rodaAberta(dia + 17 * 3_600_000, agenda)).toBe(false);
    expect(rodaAberta(dia + 9 * 3_600_000, { ...agenda, ativo: false })).toBe(false);
    expect(rodaAberta(dia + 9 * 3_600_000, null)).toBe(false);
  });
});

describe('pares da roda (qualquer setor, 11/12/2026)', () => {
  const p = (id: string, setorId: string | null) => ({ id, setorId });

  it('junta setores diferentes: ninguém fica sozinho só por ser o único do setor', () => {
    const elenco = [p('a', 's1'), p('b', 's2'), p('c', 's3'), p('d', null)];
    const pares = paresDoDia(elenco, '2026-12-01');
    expect(pares).toHaveLength(2);
    expect(pares.every(x => x.length === 2)).toBe(true);
    expect(pares.flat().map(x => x.id).sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('com o total ímpar, só uma pessoa sobra, e vai no fim', () => {
    const elenco = [p('a', 's1'), p('b', 's1'), p('c', 's2'), p('d', 's2'), p('e', 's1')];
    const pares = paresDoDia(elenco, '2026-12-01');
    expect(pares.flat()).toHaveLength(elenco.length);
    expect(pares.filter(x => x.length === 1)).toHaveLength(1);
    expect(pares.at(-1)).toHaveLength(1);
  });

  it('cada dia numa ordem, o mesmo dia sempre igual', () => {
    const elenco = 'abcdefghij'.split('').map(id => p(id, 's1'));
    expect(paresDoDia(elenco, '2026-12-01')).toEqual(paresDoDia(elenco, '2026-12-01'));
    expect(paresDoDia(elenco, '2026-12-01')).not.toEqual(paresDoDia(elenco, '2026-12-02'));
  });
});

describe('fase da virada', () => {
  it('liga em 1º/12 (Brasília), e a escolha do navegador manda', () => {
    expect(ehVirada(INICIO_DA_VIRADA - 1, null)).toBe(false);
    expect(ehVirada(INICIO_DA_VIRADA, null)).toBe(true);
    expect(ehVirada(INICIO_DA_VIRADA - 1, 'sim')).toBe(true);
    expect(ehVirada(INICIO_DA_VIRADA + 1, 'nao')).toBe(false);
  });
});
