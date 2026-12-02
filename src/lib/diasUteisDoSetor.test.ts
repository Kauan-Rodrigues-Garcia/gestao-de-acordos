import { describe, expect, it } from 'vitest';
import { diasUteisDoMes, listarDiasUteis } from '@/lib/diasUteis';
import { feriadosPelosDiasTrabalhados, feriasDoSetor } from './diasUteisDoSetor';

describe('férias do setor (ticket 21: Marília até 18/12/2026)', () => {
  const ate18 = listarDiasUteis(2026, 12).filter(d => d <= '2026-12-18');

  it('trabalhar até 18/12 dá 14 dias úteis e folga do dia 21 ao 31', () => {
    const feriados = feriadosPelosDiasTrabalhados('2026-12', ate18);
    expect(ate18).toHaveLength(14);
    expect(feriados).toEqual([
      '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25',
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    ]);
    expect(diasUteisDoMes(2026, 12, feriados)).toBe(14);
  });

  it('lê de volta «trabalha até 18/12, férias a partir de 21/12»', () => {
    const feriados = feriadosPelosDiasTrabalhados('2026-12', ate18);
    expect(feriasDoSetor(2026, 12, feriados, ['2026-12-25'])).toEqual({
      trabalhaAte: '2026-12-18', feriasDesde: '2026-12-21', dias: 9,
    });
  });

  it('feriado da geral sozinho no fim do mês não é férias', () => {
    expect(feriasDoSetor(2026, 12, ['2026-12-31'], ['2026-12-31'])).toBeNull();
    expect(feriasDoSetor(2026, 12, ['2026-12-25'], ['2026-12-25'])).toBeNull();
  });

  it('setor sem folga no fim do mês não tem férias', () => {
    expect(feriasDoSetor(2026, 12, [], [])).toBeNull();
  });
});
