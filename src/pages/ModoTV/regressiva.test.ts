import { describe, expect, it } from 'vitest';
import {
  MAX_LANCAMENTOS, definirInicial, editarLancamento, estadoRegressiva, excluirLancamento, lancamentosValidos, lancar,
  lerValorDigitado, novoLancamento, recomecar, valorParaDigitar,
} from './regressiva';
import { opcao, telasValidas, templateDe } from './templates';

const tela = (opcoes: Record<string, unknown>) => ({ opcoes });

describe('lerValorDigitado', () => {
  it('entende o jeito brasileiro de digitar dinheiro', () => {
    expect(lerValorDigitado('5.000')).toBe(5000);
    expect(lerValorDigitado('5000')).toBe(5000);
    expect(lerValorDigitado('5.000,50')).toBe(5000.5);
    expect(lerValorDigitado('R$ 60.000,00')).toBe(60000);
    expect(lerValorDigitado('1.250.000')).toBe(1250000);
    expect(lerValorDigitado('-5.000,00')).toBe(5000);
    expect(lerValorDigitado('5000.5')).toBe(5000.5);
    expect(lerValorDigitado('12,5')).toBe(12.5);
  });

  it('recusa o que não é valor', () => {
    for (const t of ['', '   ', 'abc', '0', '0,00', '5,000,00', '1.2.3', '5,123']) {
      expect(lerValorDigitado(t)).toBeNull();
    }
  });

  it('volta para o campo no formato que ele lê', () => {
    expect(valorParaDigitar(60000)).toBe('60.000,00');
    expect(lerValorDigitado(valorParaDigitar(1234.5))).toBe(1234.5);
    expect(valorParaDigitar(null)).toBe('');
  });
});

describe('estadoRegressiva', () => {
  it('60.000 menos 5.000 dá 55.000', () => {
    const t = tela({ valor_inicial: 60000, lancamentos: [{ id: 'a', valor: -5000, nota: '', em: '2026-11-30T12:00:00Z' }] });
    const e = estadoRegressiva(t);
    expect(e.atual).toBe(55000);
    expect(e.abatido).toBe(5000);
    expect(e.fracao).toBeCloseTo(5000 / 60000);
    expect(e.zerou).toBe(false);
    expect(e.ultimo?.id).toBe('a');
  });

  it('o «somar» devolve para a contagem', () => {
    const e = estadoRegressiva(tela({
      valor_inicial: 1000,
      lancamentos: [{ id: 'a', valor: -300, em: '' }, { id: 'b', valor: 100, em: '' }],
    }));
    expect(e.atual).toBe(800);
    expect(e.abatido).toBe(200);
  });

  it('passou do zero: zerou, e o «além» é o que sobrou', () => {
    const e = estadoRegressiva(tela({ valor_inicial: 1000, lancamentos: [{ id: 'a', valor: -1200, em: '' }] }));
    expect(e.zerou).toBe(true);
    expect(e.atual).toBe(-200);
    expect(e.fracao).toBe(1);
  });

  it('sem valor de partida não inventa número', () => {
    const e = estadoRegressiva(tela({}));
    expect(e.inicial).toBeNull();
    expect(e.zerou).toBe(false);
    expect(e.fracao).toBe(0);
  });

  it('soma sem erro de vírgula flutuante', () => {
    const e = estadoRegressiva(tela({
      valor_inicial: 1, lancamentos: [{ id: 'a', valor: -0.1, em: '' }, { id: 'b', valor: -0.2, em: '' }],
    }));
    expect(e.atual).toBe(0.7);
  });
});

describe('lancamentosValidos', () => {
  it('descarta o que veio quebrado do jsonb', () => {
    const lista = lancamentosValidos([
      { id: 'a', valor: -10, nota: 'ok', em: '2026-11-30T12:00:00Z' },
      { id: 'a', valor: -20 },           // id repetido
      { id: 'b', valor: 0 },             // zero
      { id: 'c', valor: '10' },          // texto
      { valor: -5 },                     // sem id
      null, 'x',
      { id: 'd', valor: -5, nota: 'x'.repeat(200), em: 'ontem' },
    ]);
    expect(lista.map(l => l.id)).toEqual(['a', 'd']);
    expect(lista[1].nota.length).toBe(40);
    expect(lista[1].em).toBe(new Date(0).toISOString());
    expect(lancamentosValidos('nada')).toEqual([]);
  });

  it('guarda só os últimos', () => {
    const muitos = Array.from({ length: MAX_LANCAMENTOS + 10 }, (_, i) => ({ id: `l${i}`, valor: -1, em: '' }));
    const lista = lancamentosValidos(muitos);
    expect(lista.length).toBe(MAX_LANCAMENTOS);
    expect(lista[0].id).toBe('l10');
  });
});

describe('mudanças', () => {
  it('lança, edita, exclui e recomeça', () => {
    let o: Record<string, unknown> = { titulo: 'Faltam' };
    o = definirInicial(60000)(o);
    const l = novoLancamento(5000, 'abater', '  Acordo  ', new Date('2026-11-30T12:00:00Z'));
    expect(l.valor).toBe(-5000);
    expect(l.nota).toBe('Acordo');
    o = lancar(l)(o);
    o = lancar(novoLancamento(1000, 'somar'))(o);
    expect(estadoRegressiva({ opcoes: o }).atual).toBe(56000);

    o = editarLancamento(l.id, { valor: -8000, nota: 'corrigido' })(o);
    expect(estadoRegressiva({ opcoes: o }).atual).toBe(53000);

    o = excluirLancamento(l.id)(o);
    expect(estadoRegressiva({ opcoes: o }).atual).toBe(61000);

    o = recomecar(40000)(o);
    expect(estadoRegressiva({ opcoes: o })).toMatchObject({ inicial: 40000, atual: 40000, lancamentos: [] });
    expect(o.titulo).toBe('Faltam');
  });

  it('aplicada sobre a versão do banco, não apaga o lançamento de outro líder', () => {
    const doBanco = { valor_inicial: 100, lancamentos: [{ id: 'outro', valor: -10, nota: '', em: '' }] };
    const meu = novoLancamento(20, 'abater');
    const final = lancar(meu)(doBanco);
    expect(lancamentosValidos(final.lancamentos).map(x => x.id)).toEqual(['outro', meu.id]);
    expect(estadoRegressiva({ opcoes: final }).atual).toBe(70);
  });
});

describe('template «Contagem manual»', () => {
  it('existe, sobrevive ao leitor do banco e liga as opções por padrão', () => {
    expect(templateDe('regressiva')?.nome).toBe('Contagem manual');
    const [t] = telasValidas([{ id: 'r', template: 'regressiva', opcoes: { valor_inicial: 60000 } }]);
    expect(t.template).toBe('regressiva');
    expect(opcao<boolean>(t, 'mostrar_inicial')).toBe(true);
    expect(opcao<boolean>(t, 'mostrar_historico')).toBe(true);
    expect(opcao<string>(t, 'titulo')).toBe('Faltam');
  });
});
