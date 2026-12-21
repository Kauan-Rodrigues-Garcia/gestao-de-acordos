import { describe, expect, it } from 'vitest';
import { escolher } from './relogio';
import { LARGADA_MS, noTempo, programa, ROLETA_MS, VOO_MS } from './roteiro';
import type { EstadoBatalha, NaVez, ResultadoTiro, Tiro, VezFeita } from './tipos';

const T0 = Date.parse('2026-12-17T10:00:00Z');
const h = (s: number) => new Date(T0 + s * 1000).toISOString();
const vez = (id: string, s: number, extra: Partial<NaVez> = {}): NaVez => ({ id, perfil_id: `p-${id}`, nome: `Pessoa ${id}`, foto: null, motivo: null, tiros: 0, acertos: 0, em: h(s), ...extra });
const feita = (id: string, chamada: number, fim: number, extra: Partial<VezFeita> = {}): VezFeita => ({ ...vez(id, fim), chamada: h(chamada), fim: 'agua', premio: null, nivel: null, especial: false, ...extra });
const tiro = (n: number, s: number, r: ResultadoTiro = 'agua', v = 'a'): Tiro => ({ n, casa: n, r, vez: v, em: h(s) });
function estado(e: Partial<Omit<EstadoBatalha, 'partida'>> & { partida?: Partial<EstadoBatalha['partida']> } = {}): EstadoBatalha {
  return {
    tiros: [], afundados: [], vez: null, fila: [], feitas: [], bandeiras: [], premios: [], agora: h(0), ...e,
    partida: {
      id: 'b1', painel_id: 't', nome: 'Batalha', linhas: 8, colunas: 12, frota: [1, 1, 1, 1], bombas: 2, bomba_efeito: 'vez', regra_tiro: 'um', premio_modo: 'manual',
      valor_minimo: null, valor_modo: 'acumulado', valor_desde: '2026-12-17', som_na_tv: true, na_tv: true, so_na_tv: false, tv: null, tesouro: false, premio_especial: null, pausada: false, mar: 1, mar_em: h(0), estado: 'aberta', criada_em: '',
      mar_limpo: false, participantes: 2, ...e.partida,
    },
  };
}
const tipos = (e: EstadoBatalha) => programa(e).map(i => i.tipo);

describe('o roteiro', () => {
  // «a» foi chamada, errou aos 10 s, e o banco já chamou «b» no mesmo instante.
  const errou = estado({ tiros: [tiro(1, 10)], feitas: [feita('a', 0, 10.001, { tiros: 1 })], vez: vez('b', 10.002) });

  it('vez, tiro, resultado e a próxima vez, uma cena depois da outra', () => {
    expect(tipos(errou)).toEqual(['vez', 'tiro', 'resultado', 'vez']);
    const p = programa(errou);
    for (let i = 1; i < p.length; i++) expect(p[i].inicio).toBeGreaterThanOrEqual(p[i - 1].fim);
    expect(p[1]).toMatchObject({ inicio: T0 + 10_000 + LARGADA_MS, revela: T0 + 10_000 + LARGADA_MS + VOO_MS });
  });

  it('o prêmio do tesouro não passa pela roleta', () => {
    const ganhou = (especial: boolean) => programa(estado({ partida: { premio_modo: 'sorteio' }, tiros: [tiro(1, 10, 'afundou')], feitas: [feita('a', 0, 10.001, { tiros: 1, acertos: 1, premio: 'Air fryer', especial })] }))
      .find(i => i.tipo === 'resultado');
    expect(ganhou(false)).toMatchObject({ sorteio: true });
    expect(ganhou(true)).toMatchObject({ sorteio: false });
  });

  it('quem recebeu tudo de uma vez e quem viu passo a passo marcam as mesmas horas', () => {
    const passos = [
      estado({ vez: vez('a', 0) }),
      errou,
      estado({ tiros: [tiro(1, 10), tiro(2, 19, 'acerto', 'b')], feitas: errou.feitas, vez: vez('b', 10.002, { tiros: 1, acertos: 1 }) }),
    ];
    const fim = programa(passos[2]);
    for (const p of passos) for (const i of programa(p)) {
      const la = fim.find(x => x.chave === i.chave)!;
      expect([la.inicio, la.revela, la.fim]).toEqual([i.inicio, i.revela, i.fim]);
    }
  });

  it('o aviso do tiro marca a mesma largada que a leitura marca depois', () => {
    const antes = estado({ vez: vez('a', 0) }), depois = estado({ vez: vez('a', 0, { tiros: 1, acertos: 1 }), tiros: [tiro(1, 10, 'acerto')] });
    const pelo = programa(antes, { mar: 1, n: 1, casa: 1, em: h(10) }).at(-1)!, real = programa(depois).at(-1)!;
    expect(pelo).toMatchObject({ chave: real.chave, inicio: real.inicio, impacto: real.revela, tiro: null });
    // Aviso repetido, ou de outro mar: nada a mais.
    expect(programa(depois, { mar: 1, n: 1, casa: 1, em: h(10) })).toHaveLength(2);
    expect(programa(antes, { mar: 9, n: 1, casa: 1, em: h(10) })).toHaveLength(1);
  });

  it('novo mar, frota afundada e a vez que a liderança passou', () => {
    expect(tipos(estado({ partida: { mar: 2, mar_em: h(5) }, vez: vez('a', 5.001) }))).toEqual(['mar', 'vez']);
    expect(tipos(estado({ partida: { mar_limpo: true }, tiros: [tiro(1, 10, 'afundou')], feitas: [feita('a', 0, 10.001, { acertos: 1 })] }))).toEqual(['vez', 'tiro', 'resultado', 'limpo']);
    const passou = programa(estado({ feitas: [feita('a', 0, 4, { fim: 'lider' })] })).at(-1)!;
    expect(passou.fim).toBe(passou.inicio);
  });

  it('a fila andou muitas vezes seguidas: pula cenas e volta ao vivo', () => {
    const feitas = Array.from({ length: 12 }, (_, i) => feita(`f${i}`, i * 0.1, i * 0.1 + 0.05, { acertos: 1 })).reverse();
    const p = programa(estado({ feitas }));
    expect(p.at(-1)!.fim - T0).toBeLessThan(30_000);
  });
});

describe('o que a tela mostra a cada hora', () => {
  const e = estado({
    tiros: [tiro(1, 5, 'acerto'), tiro(2, 10, 'bomba')], partida: { bomba_efeito: 'acertos' },
    feitas: [feita('a', 0, 10.001, { tiros: 2, acertos: 0, fim: 'bomba' })], vez: vez('b', 10.002), fila: [vez('c', 0)],
  });
  const em = (s: number) => noTempo(e, T0 + s * 1000).visto;

  it('ninguém lê o resultado antes de o foguete cair', () => {
    expect(em(10.1)).toMatchObject({ tiros: [{ n: 1 }], feitas: [], vez: { id: 'a', tiros: 1, acertos: 1 }, fila: [{ id: 'b' }, { id: 'c' }] });
    // A mina ainda treme: só conta quando estoura.
    expect(em(11.9).tiros).toHaveLength(1);
    expect(em(12.2)).toMatchObject({ tiros: [{ n: 1 }, { n: 2 }], vez: { id: 'a', acertos: 0 } });
  });
  it('o card da próxima pessoa vira junto com a cena da vez dela', () => {
    const { inicio } = programa(e).at(-1)!;
    expect(noTempo(e, inicio - 1).visto.vez?.id).not.toBe('b');
    expect(noTempo(e, inicio).visto).toMatchObject({ vez: { id: 'b' }, fila: [{ id: 'c' }] });
  });
  it('acabou tudo: é o próprio estado, sem mais nada marcado', () => {
    expect(noTempo(e, T0 + 60_000)).toEqual({ visto: e, proximo: null });
    expect(noTempo(e, T0 + 60_000).visto).toBe(e);
  });
  it('seguindo `proximo`, nenhuma mudança é perdida', () => {
    let hora = T0 - 1, voltas = 0;
    for (let p = noTempo(e, hora).proximo; p != null; p = noTempo(e, hora).proximo) { expect(p).toBeGreaterThan(hora); hora = p; voltas++; }
    expect(voltas).toBeGreaterThan(5);
    expect(noTempo(e, hora).visto).toBe(e);
  });
  it('o prêmio sorteado só aparece quando a roleta para', () => {
    const s = estado({ partida: { premio_modo: 'sorteio' }, tiros: [tiro(1, 5, 'acerto')], feitas: [feita('a', 0, 5.001, { tiros: 1, acertos: 1, fim: 'acerto', premio: 'Bombom', nivel: 1 })] });
    const r = programa(s).at(-1)!;
    expect(r.revela - r.inicio).toBe(ROLETA_MS);
    expect(noTempo(s, r.revela - 1).visto.feitas).toEqual([]);
    expect(noTempo(s, r.revela).visto.feitas).toHaveLength(1);
  });
});

describe('o relógio', () => {
  it('fica com a resposta mais rápida, que erra menos', () => {
    const lenta = { desvio: 1180, volta: 400, em: 0 }, rapida = { desvio: 1000, volta: 40, em: 500 };
    expect(escolher(null, lenta)).toBe(lenta);
    expect(escolher(lenta, rapida)).toBe(rapida);
    expect(escolher(rapida, { ...lenta, em: 900 })).toBe(rapida);
  });
  it('o PC dormiu, ou passou muito tempo: a medida velha perde', () => {
    const boa = { desvio: 1000, volta: 40, em: 0 };
    const depoisDeDormir = { desvio: 61_000, volta: 300, em: 5000 };
    expect(escolher(boa, depoisDeDormir)).toBe(depoisDeDormir);
    const tarde = { desvio: 1010, volta: 90, em: 900_000 };
    expect(escolher(boa, tarde)).toBe(tarde);
  });
});
