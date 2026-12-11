import { describe, expect, it } from 'vitest';
import { setorDaDupla, setoresMisturados } from './setorDaDupla';

const p = (setor: string | null) => ({ setor });

describe('setor da dupla (roda com setores misturados, 11/12/2026)', () => {
  it('mesmo setor: um só, igual era antes', () => {
    expect(setorDaDupla(p('Play 2'), p('Play 2'))).toBe('Play 2');
    expect(setoresMisturados(p('Play 2'), p('Play 2'))).toBe(false);
  });

  it('setores diferentes: os dois, na ordem da dupla', () => {
    expect(setorDaDupla(p('Play 1'), p('Play 2'))).toBe('Play 1 & Play 2');
    expect(setorDaDupla(p('Play 2'), p('Play 1'))).toBe('Play 2 & Play 1');
    expect(setoresMisturados(p('Play 1'), p('Play 2'))).toBe(true);
  });

  it('sem setor: vale o do outro, e os dois sem dá null (igual a `a ?? b` das fotos antigas)', () => {
    expect(setorDaDupla(p(null), p('Play 5'))).toBe('Play 5');
    expect(setorDaDupla(p('Play 5'), p(null))).toBe('Play 5');
    expect(setorDaDupla(p(null), p(null))).toBeNull();
    expect(setorDaDupla(p('  '), undefined)).toBeNull();
    expect(setoresMisturados(p(null), p('Play 5'))).toBe(false);
  });
});
