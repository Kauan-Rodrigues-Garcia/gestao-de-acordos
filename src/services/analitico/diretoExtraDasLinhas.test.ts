import { describe, expect, it } from 'vitest';
import type { AnaliticoDashboardLinha } from '@/lib/supabase';
import { diretoExtraDasLinhas } from './diretoExtraDasLinhas';
import type { EscopoAnalitico } from './escopoAnalitico';

const EU = 'op-eu';
const COLEGA = 'op-colega';
const FORA = 'op-fora';

function linha(p: Partial<AnaliticoDashboardLinha>): AnaliticoDashboardLinha {
  return {
    dia: '2026-12-10', operador_id: EU, setor_id: 'rec', forma_pagamento: 'boleto_pix',
    forma_detalhe: null, status_tabulacao: 'tabulado', total: 0, total_ho: 0, qtd: 1,
    tipo_comissao: 'Integral', ...p,
  };
}

const EQUIPE: EscopoAnalitico = { tipo: 'equipe', operadores: new Set([EU, COLEGA]), equipeId: 'eq' };

describe('diretoExtraDasLinhas — Direto × Extra pelas linhas do Dashboard (17/12/2026)', () => {
  it('na equipe soma a equipe, não só quem olha', () => {
    const t = diretoExtraDasLinhas([
      linha({ operador_id: EU, total: 100, qtd: 2, tipo_comissao: 'Integral' }),
      linha({ operador_id: COLEGA, total: 300, qtd: 3, tipo_comissao: 'Integral' }),
      linha({ operador_id: COLEGA, total: 50, qtd: 1, tipo_comissao: 'Extra' }),
      linha({ operador_id: FORA, total: 999, qtd: 9, tipo_comissao: 'Integral' }),
    ], EQUIPE);
    expect(t).toMatchObject({ direto: 400, qtdDireto: 5, extra: 50, qtdExtra: 1, naoTabulado: 0 });
  });

  it('sem tipo no relatório vai para «sem vínculo», não para direto', () => {
    const t = diretoExtraDasLinhas([linha({ total: 70, tipo_comissao: null })], EQUIPE);
    expect(t).toMatchObject({ direto: 0, extra: 0, naoTabulado: 70, qtdNaoTabulado: 1 });
  });

  it('a linha de ajuste (sem a chave) não entra, como no caminho da tabela', () => {
    const ajuste = linha({ total: 500 });
    delete (ajuste as Partial<AnaliticoDashboardLinha>).tipo_comissao;
    const t = diretoExtraDasLinhas([linha({ total: 10 }), ajuste], EQUIPE);
    expect(t).toMatchObject({ direto: 10, naoTabulado: 0 });
  });

  it('função antiga (nenhuma linha com o tipo): null, e o card some', () => {
    const antiga = linha({ total: 10 });
    delete (antiga as Partial<AnaliticoDashboardLinha>).tipo_comissao;
    expect(diretoExtraDasLinhas([antiga], EQUIPE)).toBeNull();
  });

  it('mês sem linha: zero', () => {
    expect(diretoExtraDasLinhas([], EQUIPE)).toMatchObject({ direto: 0, extra: 0, naoTabulado: 0 });
  });
});
