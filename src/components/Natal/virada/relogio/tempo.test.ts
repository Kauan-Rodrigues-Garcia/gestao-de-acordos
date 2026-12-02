import { describe, expect, it } from 'vitest';
import { ateOProximoSegundo, doisDigitos, partesAte } from './tempo';
import { MEIA_NOITE_2027 } from '../fase';

describe('relógio da virada — contas', () => {
  it('quebra o que falta em dias, horas, minutos e segundos', () => {
    const agora = MEIA_NOITE_2027 - ((29 * 86400 + 9 * 3600 + 35 * 60 + 12) * 1000);
    expect(partesAte(agora)).toEqual({ dias: 29, horas: 9, minutos: 35, segundos: 12, virou: false });
  });

  it('arredonda para cima: no último meio segundo ainda mostra 1', () => {
    expect(partesAte(MEIA_NOITE_2027 - 400)).toMatchObject({ segundos: 1, virou: false });
  });

  it('depois da meia-noite, zera e marca que virou', () => {
    expect(partesAte(MEIA_NOITE_2027)).toEqual({ dias: 0, horas: 0, minutos: 0, segundos: 0, virou: true });
    expect(partesAte(MEIA_NOITE_2027 + 5000).virou).toBe(true);
  });

  it('o próximo tique cai na virada do segundo da contagem', () => {
    expect(ateOProximoSegundo(MEIA_NOITE_2027 - 10_250)).toBe(250);
    expect(ateOProximoSegundo(MEIA_NOITE_2027 - 10_000)).toBe(1000);
    // colado na virada: espera o segundo seguinte em vez de disparar duas vezes
    expect(ateOProximoSegundo(MEIA_NOITE_2027 - 10_002)).toBe(1002);
  });

  it('dois dígitos', () => {
    expect(doisDigitos(3)).toBe('03');
    expect(doisDigitos(42)).toBe('42');
  });
});
