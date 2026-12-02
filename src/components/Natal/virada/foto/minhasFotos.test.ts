import { describe, expect, it } from 'vitest';
import { cortarFotos, juntarFotos, type MinhaFoto } from './minhasFotos';
import type { DadosDaFoto } from './modelos';

const pessoas = [
  { id: 'a', nome: 'Ana', foto: null, setor: null },
  { id: 'b', nome: 'Bruno', foto: null, setor: null },
] as const;
const foto = (semente: number, quando: number, extra: Partial<MinhaFoto> = {}): MinhaFoto =>
  ({ semente, cabine: 0, chave: 1, quando, pessoas, enviei: false, ...extra });

describe('cortarFotos', () => {
  it('abaixo do máximo, nada sai', () => {
    const l = [foto(1, 3), foto(2, 2)];
    expect(cortarFotos(l, 5)).toEqual(l);
  });

  it('passando do máximo, só saem as mais antigas já enviadas', () => {
    const l = [foto(1, 5, { enviei: true }), foto(2, 4), foto(3, 3, { enviei: true }), foto(4, 2), foto(5, 1, { enviei: true })];
    expect(cortarFotos(l, 3).map(f => f.semente)).toEqual([1, 2, 4]);
  });

  it('a que falta enviar nunca sai, nem passando do máximo', () => {
    const l = [foto(1, 3), foto(2, 2), foto(3, 1)];
    expect(cortarFotos(l, 1).map(f => f.semente)).toEqual([1, 2, 3]);
  });
});

describe('juntarFotos', () => {
  it('a que só o banco tem entra (como não enviada), na ordem da mais nova', () => {
    const banco: DadosDaFoto[] = [{ semente: 9, cabine: 2, chave: 7, quando: 50, pessoas, numero: 3 }];
    const juntas = juntarFotos([foto(1, 100), foto(2, 10)], banco);
    expect(juntas.map(f => f.semente)).toEqual([1, 9, 2]);
    expect(juntas[1]).toMatchObject({ enviei: false, numero: 3, cabine: 2 });
  });

  it('a do navegador fica como está, e ganha o número do banco se não tinha', () => {
    const local = foto(1, 100, { enviei: true });
    const juntas = juntarFotos([local], [{ semente: 1, cabine: 0, chave: 1, quando: 99, pessoas, numero: 4 }]);
    expect(juntas).toHaveLength(1);
    expect(juntas[0]).toMatchObject({ quando: 100, enviei: true, numero: 4 });
  });
});
