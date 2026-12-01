import { describe, expect, it } from 'vitest';
import { faltaPara2027 } from '../virada/contagem';
import { MEIA_NOITE_2027 } from '../virada/fase';

const DIA = 86_400_000;

describe('contagem para 2027 (a TV do chalé)', () => {
  it('conta os dias, incluindo o de hoje', () => {
    // 1º/12 às 10h (Brasília): 30 dias e 14 h → 31 dias.
    expect(faltaPara2027(MEIA_NOITE_2027 - 30 * DIA - 14 * 3_600_000).grande).toBe('31');
    expect(faltaPara2027(MEIA_NOITE_2027 - DIA - 1).grande).toBe('2');
    expect(faltaPara2027(MEIA_NOITE_2027 - DIA).pequeno).toBe('DIAS');
  });

  it('no último dia vira relógio', () => {
    expect(faltaPara2027(MEIA_NOITE_2027 - (3 * 3600 + 25 * 60 + 9) * 1000)).toEqual({ grande: '03:25:09', pequeno: 'PARA 2027', virou: false });
  });

  it('depois da meia-noite, Feliz Ano Novo', () => {
    expect(faltaPara2027(MEIA_NOITE_2027 + 1000).virou).toBe(true);
  });
});
