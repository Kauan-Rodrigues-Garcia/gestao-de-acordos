/**
 * O 58 de uma divisão só limpa a divisão dele (07/12/2026).
 *
 * O caso real: Receptivo com 0800 e A Vencer. O Luan (A Vencer) importava o 58
 * dele e as linhas do 0800 sumiam; o 0800 importava e as da A Vencer sumiam.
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

// Pessoas: Layra (0800, por equipe), Heloisa (A Vencer, por equipe),
// pagueplay_play1 (recebedor do 0800, sem cadastro), luiz_f_santos (sem divisão).
const pessoa: Record<string, string> = { p_layra: DIV_0800, p_heloisa: DIV_AV };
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

describe('alcanceDaRemocao', () => {
  it('setor sem divisão: o arquivo responde pelo setor inteiro, como antes', () => {
    expect(alcanceDaRemocao({ tipo: 'sem_divisao' }, [heloisa])).toEqual({ tudo: true });
    expect(alcanceDaRemocao(undefined, [heloisa])).toEqual({ tudo: true });
  });

  it('58 da A Vencer não alcança o 0800', () => {
    const a = alcanceDaRemocao(receptivo, [heloisa, luiz]);
    expect(linhaNoAlcance(a, heloisa)).toBe(true);
    expect(linhaNoAlcance(a, layra)).toBe(false);
    expect(linhaNoAlcance(a, play1)).toBe(false);
  });

  it('58 do 0800 não alcança a A Vencer — vice-versa', () => {
    const a = alcanceDaRemocao(receptivo, [layra, play1]);
    expect(linhaNoAlcance(a, layra)).toBe(true);
    expect(linhaNoAlcance(a, play1)).toBe(true);
    expect(linhaNoAlcance(a, heloisa)).toBe(false);
  });

  it('arquivo parcial não mexe em «Sem divisão»: não dá para saber de quem é', () => {
    expect(linhaNoAlcance(alcanceDaRemocao(receptivo, [heloisa, luiz]), luiz)).toBe(false);
  });

  it('arquivo com gente de todas as divisões é o setor inteiro, «Sem divisão» incluído', () => {
    const a = alcanceDaRemocao(receptivo, [layra, heloisa]);
    expect(a).toEqual({ tudo: true });
    expect(linhaNoAlcance(a, luiz)).toBe(true);
  });

  it('divisões não lidas: nada sai (o 59 acerta depois)', () => {
    const a = alcanceDaRemocao({ tipo: 'nao_lida' }, [layra, heloisa]);
    for (const l of [layra, heloisa, play1, luiz]) expect(linhaNoAlcance(a, l)).toBe(false);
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
  const linha = (dono: { operador_id: string | null; operador_usuario: string }, codigo: string) => ({
    id: `id-${codigo}`, ...dono, codigo, mes_referencia: '2026-12-01',
    data_pagamento: '2026-12-07', forma_pagamento: 'pix', valor_recebido: 100, total_ho: 0,
    procedencia: 'relatorio_58',
  });
  const banco = [linha(layra, '1'), linha(play1, '2'), linha(heloisa, '3'), linha(heloisa, '4'), linha(luiz, '5')];
  // O 58 do Luan: a Heloisa só com o NR 3 (o 4 foi estornado) e o Luiz.
  const arquivo = [banco[2], banco[4]];

  it('o 58 do Luan só tira o NR 4 da Heloisa', () => {
    const alcance = alcanceDaRemocao(receptivo, arquivo);
    const ids = idsAusentesDoRelatorioMensal(banco.filter(l => linhaNoAlcance(alcance, l)), arquivo);
    expect(ids).toEqual(['id-4']);

    const aviso = remocaoNaDivisao(banco,
      arquivo.map(l => chaveDaLinha(l.operador_usuario, l.codigo, l.data_pagamento, l.forma_pagamento)), alcance);
    expect(aviso.linhas).toBe(1);
    expect(aviso.valor).toBe(100);
  });

  it('antes da correção o mesmo arquivo levava o 0800 junto', () => {
    expect(idsAusentesDoRelatorioMensal(banco, arquivo)).toEqual(['id-1', 'id-2', 'id-4']);
  });
});
