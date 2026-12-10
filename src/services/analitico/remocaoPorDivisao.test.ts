/**
 * O 58 de uma divisão só limpa o que veio do 58 dessa divisão.
 *
 * O caso real: Receptivo com 0800 e A Vencer. 07/12/2026: o Luan (A Vencer)
 * importava o 58 dele e as linhas do 0800 sumiam, e vice-versa. 10/12/2026: a
 * primeira correção não segurava — o 58 do 0800 (carteira 63) trazia gente da
 * A Vencer do começo do mês, virava «setor inteiro» e apagava o que o Luan
 * importou; e o 58 do Luan apagava as linhas da A Vencer que vieram pelo 0800.
 */
import { describe, expect, it } from 'vitest';
import {
  alcanceDaRemocao, donosDasLinhas, linhaNoAlcance,
  type DivisoesDaImportacao,
} from './remocaoPorDivisao';
import { remocaoNaDivisao, chaveDaLinha } from './remocaoPrevista';
import { idsAusentesDoRelatorioMensal } from './analitico.service';

const DIV_0800 = 'div-0800';
const DIV_AV = 'div-a-vencer';

// Pessoas: Layra (0800), Heloisa (A Vencer); Karolaine lidera no 0800, Luan na
// A Vencer; o robô e a gerência não têm divisão. pagueplay_play1 é recebedor do
// 0800 sem cadastro; luiz_f_santos não tem divisão.
const pessoa: Record<string, string> = {
  p_layra: DIV_0800, p_heloisa: DIV_AV, p_karol: DIV_0800, p_luan: DIV_AV,
};
const login: Record<string, string> = { pagueplay_play1: DIV_0800 };

const receptivo: DivisoesDaImportacao = {
  tipo: 'com_divisao',
  divisoes: [DIV_0800, DIV_AV],
  divisaoDaLinha: (id, usuario) => (id ? pessoa[id] : undefined) ?? login[usuario.toLowerCase()] ?? null,
};

const layra = { operador_id: 'p_layra', operador_usuario: 'LAYRA_CARINI' };
const heloisa = { operador_id: 'p_heloisa', operador_usuario: 'heloisa_lima' };
const play1 = { operador_id: null, operador_usuario: 'pagueplay_play1' };
const luiz = { operador_id: null, operador_usuario: 'LUIZ_F_SANTOS' };

/** A mesma linha no banco, com quem a importou. */
const por = <T extends object>(l: T, importador: string | null) => ({ ...l, importado_por_id: importador });

describe('alcanceDaRemocao', () => {
  it('setor sem divisão: o arquivo responde pelo setor inteiro, como antes', () => {
    expect(alcanceDaRemocao({ tipo: 'sem_divisao' }, [heloisa])).toEqual({ tudo: true });
    expect(alcanceDaRemocao(undefined, [heloisa])).toEqual({ tudo: true });
  });

  it('o arquivo é da divisão que tem mais linhas nele', () => {
    const a = alcanceDaRemocao(receptivo, [layra, layra, play1, heloisa]);
    expect('divisoes' in a && [...a.divisoes]).toEqual([DIV_0800]);
  });

  it('gente das duas divisões não vira mais «setor inteiro»', () => {
    expect(alcanceDaRemocao(receptivo, [layra, layra, heloisa])).not.toEqual({ tudo: true });
  });

  it('empate, ou ninguém com divisão: nada sai', () => {
    for (const arquivo of [[layra, heloisa], [luiz]]) {
      const a = alcanceDaRemocao(receptivo, arquivo);
      for (const l of [por(layra, 'p_karol'), por(heloisa, 'p_luan')]) expect(linhaNoAlcance(a, l)).toBe(false);
    }
  });

  it('divisões não lidas: nada sai (o 59 acerta depois)', () => {
    const a = alcanceDaRemocao({ tipo: 'nao_lida' }, [layra, heloisa]);
    for (const l of [layra, heloisa, play1, luiz]) expect(linhaNoAlcance(a, por(l, 'p_karol'))).toBe(false);
  });
});

describe('linhaNoAlcance: só sai o que veio de um 58 da mesma divisão', () => {
  // O 58 do 0800 (carteira 63) traz a Heloisa do começo do mês.
  const do0800 = alcanceDaRemocao(receptivo, [layra, layra, play1, heloisa]);
  // O 58 do Luan (carteira 61): só a A Vencer.
  const doLuan = alcanceDaRemocao(receptivo, [heloisa, luiz]);

  it('o 58 do 0800 tira a linha do 0800 que o 0800 importou', () => {
    expect(linhaNoAlcance(do0800, por(layra, 'p_karol'))).toBe(true);
    expect(linhaNoAlcance(do0800, por(play1, 'p_karol'))).toBe(true);
  });

  it('o 58 do 0800 não tira o que o Luan importou — o caso de 08 a 10/12', () => {
    expect(linhaNoAlcance(do0800, por(heloisa, 'p_luan'))).toBe(false);
  });

  it('o 58 do Luan não tira a linha da A Vencer que veio pelo 0800 — o vice-versa', () => {
    expect(linhaNoAlcance(doLuan, por(heloisa, 'p_karol'))).toBe(false);
  });

  it('o 58 do Luan tira a linha da A Vencer que ele importou, e não toca no 0800', () => {
    expect(linhaNoAlcance(doLuan, por(heloisa, 'p_luan'))).toBe(true);
    expect(linhaNoAlcance(doLuan, por(layra, 'p_karol'))).toBe(false);
    expect(linhaNoAlcance(doLuan, por(play1, 'p_karol'))).toBe(false);
  });

  it('fica: «Sem divisão», importada pelo robô ou gerência, ou sem quem importou', () => {
    expect(linhaNoAlcance(do0800, por(luiz, 'p_karol'))).toBe(false);
    expect(linhaNoAlcance(do0800, por(layra, 'robo'))).toBe(false);
    expect(linhaNoAlcance(do0800, por(layra, null))).toBe(false);
    expect(linhaNoAlcance(do0800, layra)).toBe(false);
  });
});

describe('donosDasLinhas', () => {
  it('o vínculo manual do preview vale por cima do automático', () => {
    expect(donosDasLinhas(
      [{ operador_usuario: 'X' }, { operador_usuario: 'Y' }, { operador_usuario: 'Z' }],
      { X: 'auto-x', Y: null }, { Y: 'manual-y' },
    )).toEqual([
      { operador_usuario: 'X', operador_id: 'auto-x' },
      { operador_usuario: 'Y', operador_id: 'manual-y' },
      { operador_usuario: 'Z', operador_id: null },
    ]);
  });
});

describe('a importação e o aviso dizem a mesma coisa', () => {
  const linha = (
    dono: { operador_id: string | null; operador_usuario: string }, codigo: string, importador: string,
  ) => ({
    id: `id-${codigo}`, ...dono, importado_por_id: importador, codigo, mes_referencia: '2026-12-01',
    data_pagamento: '2026-12-07', forma_pagamento: 'pix', valor_recebido: 100, total_ho: 0,
    procedencia: 'relatorio_58',
  });
  const banco = [
    linha(layra, '1', 'p_karol'),
    linha(play1, '2', 'p_karol'),
    linha(heloisa, '3', 'p_karol'), // A Vencer na carteira 63, antes de 07/12
    linha(heloisa, '4', 'p_luan'),
    linha(heloisa, '5', 'p_luan'),
    linha(luiz, '6', 'p_luan'),
  ];

  it('o 58 do 0800 (Layra, play1, Heloisa do NR 3) não leva nada do Luan', () => {
    const arquivo = [banco[0], banco[1], banco[2]];
    const alcance = alcanceDaRemocao(receptivo, arquivo);
    expect(idsAusentesDoRelatorioMensal(banco.filter(l => linhaNoAlcance(alcance, l)), arquivo)).toEqual([]);
  });

  it('o 58 do Luan (Heloisa só com o NR 4) tira só o NR 5, e o aviso conta igual', () => {
    const arquivo = [banco[3], banco[5]];
    const alcance = alcanceDaRemocao(receptivo, arquivo);
    expect(idsAusentesDoRelatorioMensal(banco.filter(l => linhaNoAlcance(alcance, l)), arquivo)).toEqual(['id-5']);

    const aviso = remocaoNaDivisao(banco,
      arquivo.map(l => chaveDaLinha(l.operador_usuario, l.codigo, l.data_pagamento, l.forma_pagamento)), alcance);
    expect(aviso.linhas).toBe(1);
    expect(aviso.valor).toBe(100);
  });

  it('sem a divisão, o mesmo 58 do Luan levava o 0800 e a Heloisa do 0800 junto', () => {
    expect(idsAusentesDoRelatorioMensal(banco, [banco[3], banco[5]])).toEqual(['id-1', 'id-2', 'id-3', 'id-5']);
  });
});
