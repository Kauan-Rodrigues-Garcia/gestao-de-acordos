import { describe, expect, it } from 'vitest';
import { ESTADO_INICIAL, QUERO_VALE_MS, avancar, sementeDaDupla, type Estado, type Mensagem } from './combinado';

const ANA = 'ana', BRUNO = 'bruno';

/** Os dois navegadores conversando: o que um manda, o outro recebe. */
function dupla() {
  let a: Estado = ESTADO_INICIAL, b: Estado = ESTADO_INICIAL;
  const fotos: { quem: string; semente: number }[] = [];
  const entregar = (para: 'a' | 'b', m: Mensagem) => {
    const p = para === 'a' ? avancar(a, { t: 'recebi', m }, ANA, BRUNO) : avancar(b, { t: 'recebi', m }, BRUNO, ANA);
    if (para === 'a') a = p.estado; else b = p.estado;
    if (p.foto) fotos.push({ quem: para, semente: p.foto });
    if (p.mandar) entregar(para === 'a' ? 'b' : 'a', p.mandar);
  };
  const clicar = (quem: 'a' | 'b', em: number) => {
    const p = quem === 'a' ? avancar(a, { t: 'cliquei', em }, ANA, BRUNO) : avancar(b, { t: 'cliquei', em }, BRUNO, ANA);
    if (quem === 'a') a = p.estado; else b = p.estado;
    if (p.foto) fotos.push({ quem, semente: p.foto });
    if (p.mandar) entregar(quem === 'a' ? 'b' : 'a', p.mandar);
  };
  return { clicar, entregar, fotos, estado: () => ({ a, b }) };
}

describe('combinado da foto', () => {
  it('a foto só sai quando os dois clicam, e sai igual para os dois', () => {
    const d = dupla();
    d.clicar('a', 1000);
    expect(d.fotos).toEqual([]);
    expect(d.estado().b.par).toBe(1000);
    d.clicar('b', 4000);
    expect(d.fotos).toHaveLength(2);
    expect(d.fotos[0].semente).toBe(d.fotos[1].semente);
    // e os dois voltam ao começo, prontos para outra
    expect(d.estado().a).toMatchObject({ eu: null, par: null });
    expect(d.estado().b).toMatchObject({ eu: null, par: null });
  });

  it('quem chega depois fica sabendo pelo «oi» que o par já quer', () => {
    const d = dupla();
    d.clicar('a', 1000);
    // o Bruno abre a aba agora: manda «oi», a Ana responde contando que quer
    d.entregar('a', { tipo: 'oi', de: BRUNO, quero: null });
    expect(d.estado().b.par).toBe(1000);
    expect(d.estado().b.parAqui).toBe(true);
    d.clicar('b', 2000);
    expect(d.fotos).toHaveLength(2);
  });

  it('desistir apaga o pedido do outro lado', () => {
    const d = dupla();
    d.clicar('a', 1000);
    const p = avancar(d.estado().a, { t: 'desisti' }, ANA, BRUNO);
    expect(p.mandar).toEqual({ tipo: 'desisto', de: ANA });
    d.entregar('b', p.mandar!);
    expect(d.estado().b.par).toBeNull();
  });

  it('ignora mensagem de quem não é o par', () => {
    const p = avancar(ESTADO_INICIAL, { t: 'recebi', m: { tipo: 'quero', de: 'intruso', em: 5 } }, ANA, BRUNO);
    expect(p.estado).toEqual(ESTADO_INICIAL);
  });

  it('o «quero» sem resposta vence', () => {
    const e = avancar(ESTADO_INICIAL, { t: 'cliquei', em: 0 }, ANA, BRUNO).estado;
    expect(avancar(e, { t: 'venceu', agora: QUERO_VALE_MS - 1 }, ANA, BRUNO).estado.eu).toBe(0);
    expect(avancar(e, { t: 'venceu', agora: QUERO_VALE_MS + 1 }, ANA, BRUNO).estado.eu).toBeNull();
  });

  it('a semente não depende de quem é «eu», e muda a cada foto', () => {
    const s1 = sementeDaDupla({ id: ANA, em: 1 }, { id: BRUNO, em: 2 });
    expect(sementeDaDupla({ id: BRUNO, em: 2 }, { id: ANA, em: 1 })).toBe(s1);
    expect(sementeDaDupla({ id: ANA, em: 10 }, { id: BRUNO, em: 2 })).not.toBe(s1);
    expect(s1).toBeGreaterThan(0);
  });
});
