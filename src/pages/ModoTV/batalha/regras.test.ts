import { describe, expect, it } from 'vitest';
import {
  acharamTesouro, afundadosPorTamanho, casaEm, casasDaFrota, centro, CHANCES, comoFoi, frotaParaChance, geometria, lerValor, lugarDoBarco, maisNovo, meuLugar, nomeCurto, nomeDaCasa, soNaTv, TABULEIROS,
} from './regras';
import type { EstadoBatalha, NaVez, ResultadoTiro, Tiro } from './tipos';

const vez = (id: string, extra: Partial<NaVez> = {}): NaVez => ({ id, perfil_id: `p-${id}`, nome: `Pessoa ${id}`, foto: null, motivo: null, tiros: 0, acertos: 0, em: '', ...extra });
const tiro = (n: number, r: ResultadoTiro = 'agua', v = 'a'): Tiro => ({ n, casa: n, r, vez: v, em: '' });
function estado(e: Partial<Omit<EstadoBatalha, 'partida'>> & { partida?: Partial<EstadoBatalha['partida']> } = {}): EstadoBatalha {
  return {
    tiros: [], afundados: [], vez: null, fila: [], feitas: [], bandeiras: [], premios: [], agora: '2026-12-17T10:00:00Z', ...e,
    partida: {
      id: 'b1', painel_id: 't', nome: 'Batalha', linhas: 8, colunas: 12, frota: [1, 1, 1, 1], bombas: 2, bomba_efeito: 'vez', regra_tiro: 'um', premio_modo: 'manual',
      valor_minimo: null, valor_modo: 'acumulado', valor_desde: '2026-12-17', som_na_tv: true, na_tv: true, so_na_tv: false, tv: null, tesouro: false, premio_especial: null, pausada: false, mar: 1, mar_em: '', estado: 'aberta', criada_em: '',
      mar_limpo: false, participantes: 2, ...e.partida,
    },
  };
}

describe('o tabuleiro', () => {
  it('cada tamanho cabe no palco, e o centro de toda casa volta para a mesma casa', () => {
    for (const t of TABULEIROS) {
      const g = geometria(t.linhas, t.colunas);
      expect(g.x).toBeGreaterThan(60);
      expect(g.x + g.largura).toBeLessThan(1330);
      expect(g.y + g.altura).toBeLessThanOrEqual(1040);
      for (let c = 0; c < t.linhas * t.colunas; c++) { const p = centro(g, c); expect(casaEm(g, p.x, p.y)).toBe(c); }
      expect(casaEm(g, g.x - 1, g.y + 5)).toBeNull();
      // Até 28% do mar, `fn_batalha_esconder` deixa água em volta de cada barco: a frota de sempre é assim.
      expect(casasDaFrota(t.frota)).toBeLessThanOrEqual(t.linhas * t.colunas * 0.28);
    }
  });
  it('a frota pronta dá a chance pedida e cabe com as bombas', () => {
    for (const t of TABULEIROS) for (const c of CHANCES) for (const tesouro of [true, false]) {
      const total = t.linhas * t.colunas, casas = casasDaFrota(frotaParaChance(t, c, tesouro)) + Number(tesouro);
      expect(casas).toBe(Math.round(total * c));
      expect(casas + t.bombas).toBeLessThanOrEqual(total);
    }
  });
  it('nomes e lugar do barco', () => {
    expect(nomeDaCasa(0, 16)).toBe('A1');
    expect(nomeDaCasa(33, 16)).toBe('C2');
    expect(nomeCurto('Ana Beatriz de Souza')).toBe('Ana S.');
    const g = geometria(8, 12);
    expect(lugarDoBarco(g, [5, 17, 29]).emPe).toBe(true);
    expect(lugarDoBarco(g, [5, 6, 7])).toMatchObject({ emPe: false, tamanho: 3 });
  });
  it('lê o valor do jeito que a pessoa escreve', () => {
    expect([lerValor('500'), lerValor('1.500,50'), lerValor('1.500'), lerValor('1500.5'), lerValor('R$ 80,00')]).toEqual([500, 1500.5, 1500, 1500.5, 80]);
    expect([lerValor(''), lerValor('abc'), lerValor('0'), lerValor('1,2,3')]).toEqual([null, null, null, null]);
  });
});

describe('leituras fora de ordem e lugar na fila', () => {
  it('a leitura atrasada não traz de volta o que já passou', () => {
    const velho = estado({ tiros: [tiro(1)], agora: '2026-12-17T10:00:05Z' }), novo = estado({ tiros: [tiro(1), tiro(2)] });
    expect(maisNovo(null, velho)).toBe(true);
    expect(maisNovo(novo, velho)).toBe(false);
    expect(maisNovo(velho, novo)).toBe(true);
    expect(maisNovo(estado({ partida: { mar: 2 } }), novo)).toBe(false);
    expect(maisNovo(estado({ agora: '2026-12-17T10:00:09Z' }), estado())).toBe(false);
  });
  it('como foi a jogada', () => {
    const selo = (acertos: number, fim: Parameters<typeof comoFoi>[0]['fim']) => comoFoi({ acertos, fim }).texto;
    expect([selo(0, 'agua'), selo(1, 'agua'), selo(3, 'bomba'), selo(1, 'afundou'), selo(0, 'bomba'), selo(0, 'lider')]).toEqual(['Errou', 'Acertou', 'Acertou 3', 'Afundou', 'Bomba', 'Passou']);
  });
  it('meu lugar', () => {
    const e = estado({ vez: vez('a'), fila: [vez('b'), vez('c')] });
    expect([meuLugar(e, 'p-a'), meuLugar(e, 'p-c'), meuLugar(e, 'p-x')]).toEqual([0, 2, null]);
  });
});

describe('o tesouro e a batalha só na TV', () => {
  it('o tesouro não entra na conta dos barquinhos de um lugar', () => {
    const e = estado({ afundados: [{ n: 1, casas: [3], especial: false }, { n: 2, casas: [9], especial: true }] });
    expect(afundadosPorTamanho(e)).toEqual([1, 0, 0, 0]);
    expect(acharamTesouro(e)).toBe(true);
    expect(acharamTesouro(estado())).toBe(false);
  });
  it('só vale com a batalha na TV, e banco sem a coluna conta como liberado', () => {
    expect(soNaTv({ so_na_tv: true, na_tv: true })).toBe(true);
    expect(soNaTv({ so_na_tv: true, na_tv: false })).toBe(false);
    expect(soNaTv({ na_tv: true } as EstadoBatalha['partida'])).toBe(false);
  });
});
