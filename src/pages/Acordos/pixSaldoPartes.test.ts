/**
 * As partes do saldo de divergência nos NRs (09/12/2026, migration
 * 20261209120000): o que a tela mostra tem de bater com o que o banco reservou.
 */
import { describe, it, expect } from 'vitest';
import { partesDoSaldoPix, livreDoSaldoPix } from './pixAutomaticoView';

const linha = (id: string, op: string, ajuste: number | null, extra: Partial<{ pago: boolean; ajuste_em: string; criado_em: string }> = {}) => ({
  id, operador_id: op, nr_cliente: `NR${id}`, pago: extra.pago ?? false, ajuste_valor: ajuste,
  ajuste_em: extra.ajuste_em ?? null, criado_em: extra.criado_em ?? '2026-12-01T10:00:00Z',
});

describe('partesDoSaldoPix', () => {
  it('junta os NRs não pagos com correção, por pessoa, na ordem em que entraram', () => {
    const r = partesDoSaldoPix([
      linha('2', 'ana', -6, { ajuste_em: '2026-12-09T10:00:02Z' }),
      linha('1', 'ana', -3, { ajuste_em: '2026-12-09T10:00:01Z' }),
      linha('3', 'ana', null),
      linha('4', 'bia', -10, { ajuste_em: '2026-12-09T10:00:00Z' }),
    ]);
    expect(r.ana.map(p => [p.nr, p.valor])).toEqual([['NR1', -3], ['NR2', -6]]);
    expect(r.bia.map(p => p.valor)).toEqual([-10]);
  });

  it('o NR pago já quitou a parte dele: não conta', () => {
    const r = partesDoSaldoPix([linha('1', 'ana', -4, { pago: true }), linha('2', 'ana', -6)]);
    expect(r.ana.map(p => p.nr)).toEqual(['NR2']);
  });
});

describe('livreDoSaldoPix', () => {
  const p = (valor: number) => ({ acordoId: 'x', nr: 'x', valor });
  it('o saldo inteiro nos NRs: nada livre', () => {
    expect(livreDoSaldoPix(-10, [p(-3.42), p(-6.58)])).toBe(0);
  });
  it('o que não coube fica livre', () => {
    expect(livreDoSaldoPix(-10, [p(-3), p(-4)])).toBe(-3);
  });
  it('sem parte nenhuma, o saldo inteiro está livre', () => {
    expect(livreDoSaldoPix(-10)).toBe(-10);
  });
  it('partes que passam do saldo contam como nada livre (o banco também não mexe)', () => {
    expect(livreDoSaldoPix(-5, [p(-8)])).toBe(0);
  });
});
