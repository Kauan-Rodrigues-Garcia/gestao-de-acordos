/**
 * pixAutomaticoView.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * As contas da tela do Pix Automático.
 *
 * Duas delas decidem quanto o operador recebe: o total de comissão por status
 * e o card de bônus por meta. Moravam em `useMemo` dentro de um componente de
 * 1.014 linhas com 31 `useState`, e por isso nunca tiveram teste.
 *
 * A regra que mais importa: comissão de linha APROVADA usa o percentual
 * travado no momento da aprovação. Mudar o percentual do setor hoje não pode
 * reescrever o que já foi aprovado ontem.
 */
import { describe, it, expect } from 'vitest';
import type { MetasConfigMes } from '@/lib/supabase';
import { diasUteisDoMes, diasUteisDecorridos } from '@/lib/diasUteis';
import type { PixAutoAcordo } from '@/services/pix_automatico.service';
import {
  mapaOperadorEquipe, mapaOperadorSetor, apenasOperadores, operadoresDoRecorte, sugerirOperadores,
  equipeDoLiderPeloVinculo,
  filtrarItensPix, totaisPorStatus, totalPagoPix, calcularBonusMeta,
  calcularDobraComissao, rankingPixSetor, calcularMetaPix, calcularMetaPixPorEquipe,
  prazoExpurgoDesaprovado, textoPrazoExpurgo, dataLocalDaLinha,
  setorDaLinhaPix, pedidosDoSetor, setoresComAcordosPix, escolherSetorInicial,
  itensDoSetorPix, clonesPorOperador, incluirClonesDoSetor, setorDoRegistroPix,
  setoresPorPessoaClonada, pessoasCompartilhadasCom, linhaVisivelNoSetor,
  juntarLinhasCompartilhadas, equipeDoOperadorNoSetor, rankingPixPorEquipe,
  MAX_SUGESTOES_VINCULO, type OperadorInfo, type VinculoDeClone,
} from './pixAutomaticoView';

const OPERADORES: OperadorInfo[] = [
  { id: 'maria', nome: 'Maria Silva',  equipe_id: 'eq-1', setor_id: 'setor-A', perfil: 'operador' },
  { id: 'joao',  nome: 'João Souza',   equipe_id: 'eq-2', setor_id: 'setor-B', perfil: 'operador' },
  { id: 'chefe', nome: 'Marina Lima',  equipe_id: 'eq-1', setor_id: 'setor-A', perfil: 'lider' },
  // Operador que também lidera: o recebimento dele conta como o de qualquer um.
  { id: 'elite', nome: 'Kauan Teixeira', equipe_id: 'eq-1', setor_id: 'setor-A', perfil: 'elite' },
];

let seq = 0;
function item(over: Partial<PixAutoAcordo> = {}): PixAutoAcordo {
  seq += 1;
  return {
    id: `p-${seq}`, empresa_id: 'emp-1',
    operador_id: 'maria', operador_nome: 'Maria Silva',
    nr_cliente: `NR${seq}`, valor: 1000, status: 'pendente',
    pct_comissao: null, setor_id: 'setor-A',
    criado_em: '2026-07-10T10:00:00Z',
    ...over,
  } as PixAutoAcordo;
}

// ── Mapas e sugestões ───────────────────────────────────────────────────────

describe('mapas de operador', () => {
  it('indexa equipe e setor por id', () => {
    // Os mapas indexam TODO MUNDO, inclusive quem não conta no recebimento: são
    // para resolver nome, equipe e setor de qualquer id que apareça numa linha.
    expect(mapaOperadorEquipe(OPERADORES))
      .toEqual({ maria: 'eq-1', joao: 'eq-2', chefe: 'eq-1', elite: 'eq-1' });
    expect(mapaOperadorSetor(OPERADORES))
      .toEqual({ maria: 'setor-A', joao: 'setor-B', chefe: 'setor-A', elite: 'setor-A' });
  });

  it('lista vazia dá mapa vazio', () => {
    expect(mapaOperadorEquipe([])).toEqual({});
  });
});

describe('apenasOperadores', () => {
  /**
   * Pedido de 04/12/2026: «líder também conta caso ele fizer Pix automático».
   * Antes o líder ficava fora do filtro e do vínculo.
   */
  it('líder ENTRA no filtro e no vínculo do Pix', () => {
    expect(apenasOperadores(OPERADORES).map(o => o.id)).toContain('chefe');
    expect(apenasOperadores([{ ...OPERADORES[0], perfil: ' LIDER ' }])).toHaveLength(1);
  });

  /**
   * O defeito relatado em 17/08/2026: `kauan_teixeira` é `elite`, aparecia no
   * ranking e nos quartis, e sumia do filtro de operadores do Pix. Ele conta no
   * recebimento como qualquer operador — ver
   * `PERFIS_QUE_CONTAM_NO_RECEBIMENTO`.
   */
  it('elite ENTRA — é operador que também lidera, e conta no recebimento', () => {
    expect(apenasOperadores(OPERADORES).map(o => o.id)).toEqual(['maria', 'joao', 'chefe', 'elite']);
  });

  it('gerência e diretoria seguem fora: supervisionam, não recebem', () => {
    const supervisores: OperadorInfo[] = ['gerencia', 'diretoria', 'administrador', 'super_admin']
      .map(perfil => ({ ...OPERADORES[0], id: perfil, perfil }));
    expect(apenasOperadores(supervisores)).toHaveLength(0);
  });

  it('cargo em maiúscula ou com espaço ainda é reconhecido', () => {
    // `contaNoRecebimento` normaliza caixa E espaços: o cargo vem de coluna de
    // texto, e um espaço no fim não deveria apagar a pessoa do filtro.
    expect(apenasOperadores([{ ...OPERADORES[0], perfil: 'OPERADOR' }])).toHaveLength(1);
    expect(apenasOperadores([{ ...OPERADORES[0], perfil: ' ELITE ' }])).toHaveLength(1);
    expect(apenasOperadores([{ ...OPERADORES[0], perfil: '' }])).toHaveLength(0);
  });
});

/**
 * 04/12/2026: o Luan Barreto (líder do Receptivo, sem equipe no cadastro) tinha
 * R$ 16.263,85 de Pix aprovado em «Sem equipe», fora da meta da equipe Luan.
 */
describe('equipeDoLiderPeloVinculo', () => {
  const setorDaEquipe = { 'eq-luan': 'rec', 'eq-karol': 'rec', 'eq-outra': 'p2' };
  const luan: OperadorInfo = { id: 'luan', nome: 'Luan Barreto', equipe_id: null, setor_id: 'rec', perfil: 'lider' };

  it('líder sem equipe no cadastro conta na equipe que lidera', () => {
    const [r] = equipeDoLiderPeloVinculo([luan], [{ lider_id: 'luan', equipe_id: 'eq-luan' }], setorDaEquipe);
    expect(r.equipe_id).toBe('eq-luan');
  });

  it('só olha as equipes do setor dele', () => {
    const lideres = [{ lider_id: 'luan', equipe_id: 'eq-outra' }, { lider_id: 'luan', equipe_id: 'eq-luan' }];
    expect(equipeDoLiderPeloVinculo([luan], lideres, setorDaEquipe)[0].equipe_id).toBe('eq-luan');
  });

  it('duas equipes no mesmo setor: não escolhe, fica como estava', () => {
    const lideres = [{ lider_id: 'luan', equipe_id: 'eq-luan' }, { lider_id: 'luan', equipe_id: 'eq-karol' }];
    expect(equipeDoLiderPeloVinculo([luan], lideres, setorDaEquipe)[0].equipe_id).toBeNull();
  });

  it('não mexe em quem já tem equipe nem em quem não é líder', () => {
    const ops: OperadorInfo[] = [
      { ...luan, equipe_id: 'eq-karol' },
      { ...luan, id: 'op', perfil: 'operador' },
    ];
    const lideres = [{ lider_id: 'luan', equipe_id: 'eq-luan' }, { lider_id: 'op', equipe_id: 'eq-luan' }];
    const saida = equipeDoLiderPeloVinculo(ops, lideres, setorDaEquipe);
    expect(saida).toBe(ops);
  });
});

describe('operadoresDoRecorte', () => {
  const ops = apenasOperadores(OPERADORES);
  const mapas = {
    porEquipe: mapaOperadorEquipe(OPERADORES),
    porSetor: mapaOperadorSetor(OPERADORES),
  };

  it('sem recorte, todos', () => {
    expect(operadoresDoRecorte(ops, {}, mapas)).toEqual(ops);
  });

  it('com equipe escolhida, só quem é da equipe (queixa de 05/10/2026)', () => {
    expect(operadoresDoRecorte(ops, { equipeId: 'eq-2' }, mapas).map(o => o.id)).toEqual(['joao']);
    expect(operadoresDoRecorte(ops, { equipeId: 'eq-1', setorId: 'setor-A' }, mapas).map(o => o.id))
      .toEqual(['maria', 'chefe', 'elite']);   // a líder da eq-1 entra (04/12/2026)
  });

  it('escolher um operador do seletor nunca devolve tabela vazia pela equipe', () => {
    const itens = [item({ operador_id: 'joao', setor_id: 'setor-B' })];
    for (const o of operadoresDoRecorte(ops, { equipeId: 'eq-2' }, mapas)) {
      expect(filtrarItensPix(itens, { equipeId: 'eq-2', operadorId: o.id }, mapas)).toHaveLength(1);
    }
  });

  it('com setor e sem equipe, quem é do setor, clonado nele ou com linha nele', () => {
    expect(operadoresDoRecorte(ops, { setorId: 'setor-B' }, mapas).map(o => o.id)).toEqual(['joao']);
    // Clonada no setor B.
    const comClone = { ...mapas, setoresDaPessoa: { maria: ['setor-A', 'setor-B'] } };
    expect(operadoresDoRecorte(ops, { setorId: 'setor-B' }, comClone).map(o => o.id))
      .toEqual(['maria', 'joao']);
    // Mudou de setor: a linha carimbada no B ainda aparece na tabela do B.
    const itens = [item({ operador_id: 'elite', setor_id: 'setor-B' })];
    expect(operadoresDoRecorte(ops, { setorId: 'setor-B' }, mapas, itens).map(o => o.id))
      .toEqual(['joao', 'elite']);
  });
});

describe('sugerirOperadores', () => {
  it('busca vazia não sugere nada — a lista só abre quando se digita', () => {
    expect(sugerirOperadores(OPERADORES, '')).toEqual([]);
    expect(sugerirOperadores(OPERADORES, '   ')).toEqual([]);
  });

  it('acha por pedaço do nome, sem diferenciar maiúscula', () => {
    expect(sugerirOperadores(OPERADORES, 'mar').map(o => o.id)).toEqual(['maria', 'chefe']);
    expect(sugerirOperadores(OPERADORES, 'SOUZA').map(o => o.id)).toEqual(['joao']);
  });

  it('corta em oito para a lista não cobrir a tela', () => {
    const muitos = Array.from({ length: 30 }, (_, i) => ({
      ...OPERADORES[0], id: `op-${i}`, nome: `Operador ${i}`,
    }));
    expect(sugerirOperadores(muitos, 'operador')).toHaveLength(MAX_SUGESTOES_VINCULO);
  });
});

// ── Filtro ──────────────────────────────────────────────────────────────────

describe('filtrarItensPix', () => {
  const mapas = {
    porEquipe: mapaOperadorEquipe(OPERADORES),
    porSetor:  mapaOperadorSetor(OPERADORES),
  };
  const itens = [
    item({ operador_id: 'maria', status: 'pendente', nr_cliente: '111', setor_id: 'setor-A' }),
    item({ operador_id: 'joao',  status: 'aprovado', nr_cliente: '222', setor_id: 'setor-B',
           operador_nome: 'João Souza' }),
    item({ operador_id: 'maria', status: 'desaprovado', nr_cliente: '333', setor_id: 'setor-A' }),
  ];

  it('sem filtro, devolve tudo', () => {
    expect(filtrarItensPix(itens, {}, mapas)).toHaveLength(3);
    expect(filtrarItensPix(itens, { status: 'todos' }, mapas)).toHaveLength(3);
  });

  it('por status', () => {
    expect(filtrarItensPix(itens, { status: 'aprovado' }, mapas).map(i => i.nr_cliente))
      .toEqual(['222']);
  });

  it('por operador, equipe e setor', () => {
    expect(filtrarItensPix(itens, { operadorId: 'maria' }, mapas)).toHaveLength(2);
    expect(filtrarItensPix(itens, { equipeId: 'eq-2' }, mapas).map(i => i.nr_cliente)).toEqual(['222']);
    expect(filtrarItensPix(itens, { setorId: 'setor-B' }, mapas).map(i => i.nr_cliente)).toEqual(['222']);
  });

  it('o setor da LINHA manda; o do operador é só reserva', () => {
    // Um operador que mudou de setor não leva embora o histórico de comissão
    // do setor anterior.
    const mudou = [item({ operador_id: 'maria', setor_id: 'setor-ANTIGO' })];
    expect(filtrarItensPix(mudou, { setorId: 'setor-ANTIGO' }, mapas)).toHaveLength(1);
    expect(filtrarItensPix(mudou, { setorId: 'setor-A' }, mapas)).toHaveLength(0);

    const semCarimbo = [item({ operador_id: 'maria', setor_id: null })];
    expect(filtrarItensPix(semCarimbo, { setorId: 'setor-A' }, mapas)).toHaveLength(1);
  });

  it('busca casa NR ou nome do operador, sem diferenciar maiúscula', () => {
    expect(filtrarItensPix(itens, { busca: '22' }, mapas).map(i => i.nr_cliente)).toEqual(['222']);
    expect(filtrarItensPix(itens, { busca: 'joão' }, mapas).map(i => i.nr_cliente)).toEqual(['222']);
    expect(filtrarItensPix(itens, { busca: '   ' }, mapas)).toHaveLength(3);
  });

  it('filtros se acumulam', () => {
    const r = filtrarItensPix(itens, { operadorId: 'maria', status: 'pendente' }, mapas);
    expect(r.map(i => i.nr_cliente)).toEqual(['111']);
  });
});

// ── Totais ──────────────────────────────────────────────────────────────────

/*
 * ── O recorte de MÊS ──────────────────────────────────────────────────────
 *
 * A aba passou a seguir o mês escolhido no sistema (03/09/2026). O filtro usa o
 * MESMO critério dos cards (`criado_em.startsWith`): se a tabela e os cards
 * discordassem sobre o que é "do mês", o total embaixo da lista não fecharia
 * com o card em cima dela.
 */
describe('filtrarItensPix — recorte de mês', () => {
  const mapas = {
    porEquipe: mapaOperadorEquipe(OPERADORES),
    porSetor:  mapaOperadorSetor(OPERADORES),
  };
  const itens = [
    item({ nr_cliente: 'AGO-01', criado_em: '2026-08-01T09:00:00Z' }),
    item({ nr_cliente: 'AGO-31', criado_em: '2026-08-31T18:00:00Z' }),
    item({ nr_cliente: 'SET-02', criado_em: '2026-09-02T09:00:00Z' }),
  ];

  it('sem mês, nada muda — é o comportamento anterior', () => {
    expect(filtrarItensPix(itens, {}, mapas)).toHaveLength(3);
    expect(filtrarItensPix(itens, { mes: '' }, mapas)).toHaveLength(3);
    expect(filtrarItensPix(itens, { mes: null }, mapas)).toHaveLength(3);
  });

  it('com mês, só as linhas daquele mês', () => {
    expect(filtrarItensPix(itens, { mes: '2026-08' }, mapas).map(i => i.nr_cliente))
      .toEqual(['AGO-01', 'AGO-31']);
    expect(filtrarItensPix(itens, { mes: '2026-09' }, mapas).map(i => i.nr_cliente))
      .toEqual(['SET-02']);
  });

  it('mês sem registro devolve lista vazia, não a lista inteira', () => {
    expect(filtrarItensPix(itens, { mes: '2026-07' }, mapas)).toHaveLength(0);
  });

  it('o mês se combina com os outros filtros', () => {
    const comStatus = [
      item({ nr_cliente: 'A', status: 'aprovado', criado_em: '2026-08-10T10:00:00Z' }),
      item({ nr_cliente: 'B', status: 'pendente', criado_em: '2026-08-11T10:00:00Z' }),
      item({ nr_cliente: 'C', status: 'aprovado', criado_em: '2026-09-01T10:00:00Z' }),
    ];
    expect(filtrarItensPix(comStatus, { mes: '2026-08', status: 'aprovado' }, mapas)
      .map(i => i.nr_cliente)).toEqual(['A']);
  });
});

describe('filtrarItensPix — pagamento e período', () => {
  const mapas = {
    porEquipe: mapaOperadorEquipe(OPERADORES),
    porSetor:  mapaOperadorSetor(OPERADORES),
  };
  const itens = [
    item({ nr_cliente: 'PAGO',   status: 'aprovado',    pago: true }),
    item({ nr_cliente: 'APAGAR', status: 'aprovado',    pago: false }),
    item({ nr_cliente: 'PEND',   status: 'pendente',    pago: false }),
    item({ nr_cliente: 'DESAP',  status: 'desaprovado', pago: false }),
  ];

  it('"pago" traz só o que já saiu', () => {
    expect(filtrarItensPix(itens, { pagamento: 'pago' }, mapas).map(i => i.nr_cliente))
      .toEqual(['PAGO']);
  });

  it('"a pagar" é aprovado e ainda não pago — pendente não é dívida', () => {
    expect(filtrarItensPix(itens, { pagamento: 'a_pagar' }, mapas).map(i => i.nr_cliente))
      .toEqual(['APAGAR']);
  });

  it('"todos" não recorta nada', () => {
    expect(filtrarItensPix(itens, { pagamento: 'todos' }, mapas)).toHaveLength(4);
  });

  it('período recorta pelo dia de registro, inclusive nas pontas', () => {
    const porData = [
      item({ nr_cliente: 'A', criado_em: '2026-07-01T12:00:00Z' }),
      item({ nr_cliente: 'B', criado_em: '2026-07-15T12:00:00Z' }),
      item({ nr_cliente: 'C', criado_em: '2026-07-31T12:00:00Z' }),
    ];
    expect(filtrarItensPix(porData, { de: '2026-07-15' }, mapas).map(i => i.nr_cliente))
      .toEqual(['B', 'C']);
    expect(filtrarItensPix(porData, { ate: '2026-07-15' }, mapas).map(i => i.nr_cliente))
      .toEqual(['A', 'B']);
    expect(filtrarItensPix(porData, { de: '2026-07-15', ate: '2026-07-15' }, mapas)
      .map(i => i.nr_cliente)).toEqual(['B']);
  });

  it('o dia é o de São Paulo, não o do UTC', () => {
    // 01/07 02h UTC ainda é 30/06 23h em São Paulo — e é 30/06 que a tabela mostra.
    expect(dataLocalDaLinha('2026-07-01T02:00:00Z')).toBe('2026-06-30');
    const virada = [item({ nr_cliente: 'VIRADA', criado_em: '2026-07-01T02:00:00Z' })];
    expect(filtrarItensPix(virada, { de: '2026-07-01' }, mapas)).toHaveLength(0);
    expect(filtrarItensPix(virada, { ate: '2026-06-30' }, mapas)).toHaveLength(1);
  });
});

describe('totalPagoPix', () => {
  it('separa o que já saiu do que ainda falta sair', () => {
    const itens = [
      item({ status: 'aprovado', pago: true,  valor: 10000, pct_comissao: 0.25 }),
      item({ status: 'aprovado', pago: false, valor: 20000, pct_comissao: 0.25 }),
      item({ status: 'pendente', pago: false, valor: 30000 }),
    ];
    const r = totalPagoPix(itens, { 'setor-A': 0.25 });
    expect(r.pago.qtd).toBe(1);
    expect(r.pago.comissao).toBeCloseTo(25, 2);
    expect(r.aPagar.qtd).toBe(1);
    expect(r.aPagar.comissao).toBeCloseTo(50, 2);
  });

  it('sem nada pago, os dois lados ficam zerados', () => {
    const r = totalPagoPix([], { 'setor-A': 0.25 });
    expect(r.pago).toEqual({ qtd: 0, valor: 0, comissao: 0 });
    expect(r.aPagar).toEqual({ qtd: 0, valor: 0, comissao: 0 });
  });
});

describe('totaisPorStatus', () => {
  const pctPorSetor = { 'setor-A': 0.25, 'setor-B': 0.5 };

  it('conta, soma valor e soma comissão por status', () => {
    const itens = [
      item({ status: 'pendente', valor: 1000, setor_id: 'setor-A' }),
      item({ status: 'pendente', valor: 2000, setor_id: 'setor-A' }),
      item({ status: 'aprovado', valor: 1000, setor_id: 'setor-A', pct_comissao: 0.25 }),
    ];
    const t = totaisPorStatus(itens, pctPorSetor);
    expect(t.pendente.qtd).toBe(2);
    expect(t.pendente.valor).toBe(3000);
    // 1000 × 0,25 ÷ 100 = 2,50 ; 2000 × 0,25 ÷ 100 = 5,00
    expect(t.pendente.comissao).toBeCloseTo(7.5, 2);
    expect(t.aprovado.qtd).toBe(1);
    expect(t.desaprovado.qtd).toBe(0);
  });

  it('linha APROVADA usa o percentual travado, não o atual do setor', () => {
    // O caso que a regra existe para cobrir: o setor mudou de 0,25% para 1%
    // depois da aprovação. O aprovado tem que continuar valendo 0,25%.
    const aprovado = [item({ status: 'aprovado', valor: 1000, setor_id: 'setor-A', pct_comissao: 0.25 })];
    const t = totaisPorStatus(aprovado, { 'setor-A': 1 });
    expect(t.aprovado.comissao).toBeCloseTo(2.5, 2);
  });

  it('pendente acompanha o percentual ATUAL do setor', () => {
    const pendente = [item({ status: 'pendente', valor: 1000, setor_id: 'setor-A' })];
    expect(totaisPorStatus(pendente, { 'setor-A': 1 }).pendente.comissao).toBeCloseTo(10, 2);
  });

  it('lista vazia devolve os três status zerados, não um objeto pela metade', () => {
    const t = totaisPorStatus([], pctPorSetor);
    for (const status of ['pendente', 'aprovado', 'desaprovado'] as const) {
      expect(t[status]).toEqual({ qtd: 0, valor: 0, comissao: 0 });
    }
  });
});

// ── Bônus por meta ──────────────────────────────────────────────────────────

const CONFIG_MES: MetasConfigMes = {
  feriados: [],
  contar_dia_atual: true,
  quartis: [
    { quartil: 1, min_pct: 100, premio: 0 },
    { quartil: 2, min_pct: 75,  premio: 0 },
    { quartil: 3, min_pct: 50,  premio: 0 },
    { quartil: 4, min_pct: 0,   premio: 0 },
  ],
} as unknown as MetasConfigMes;

const BASE_BONUS = {
  operadorId: 'maria',
  itens: [item({ operador_id: 'maria', status: 'aprovado', valor: 10000,
                 pct_comissao: 0.25, criado_em: '2026-07-10T10:00:00Z' })],
  pctPorSetor: { 'setor-A': 0.25 },
  metaValor: 100_000,
  recebidoMes: 50_000,
  configMes: CONFIG_MES,
  mes: '2026-07',
  hojeISO: '2026-07-15',
};

describe('calcularBonusMeta — quanto está em jogo', () => {
  it('soma a comissão APROVADA do mês', () => {
    // 10.000 × 0,25 ÷ 100 = 25,00
    expect(calcularBonusMeta(BASE_BONUS)!.acumulado).toBeCloseTo(25, 2);
  });

  it('ignora pendente, desaprovado e o que é de outro operador ou de outro mês', () => {
    const bonus = calcularBonusMeta({
      ...BASE_BONUS,
      itens: [
        item({ operador_id: 'maria', status: 'aprovado',    valor: 10000, pct_comissao: 0.25, criado_em: '2026-07-10T10:00:00Z' }),
        item({ operador_id: 'maria', status: 'pendente',    valor: 90000, criado_em: '2026-07-11T10:00:00Z' }),
        item({ operador_id: 'maria', status: 'desaprovado', valor: 90000, criado_em: '2026-07-12T10:00:00Z' }),
        item({ operador_id: 'joao',  status: 'aprovado',    valor: 90000, pct_comissao: 0.25, criado_em: '2026-07-13T10:00:00Z' }),
        item({ operador_id: 'maria', status: 'aprovado',    valor: 90000, pct_comissao: 0.25, criado_em: '2026-06-20T10:00:00Z' }),
      ],
    })!;
    expect(bonus.acumulado).toBeCloseTo(25, 2);
  });

  it('marca meta batida quando o recebido alcança a meta', () => {
    expect(calcularBonusMeta({ ...BASE_BONUS, recebidoMes: 100_000 })!.metaBatida).toBe(true);
    expect(calcularBonusMeta({ ...BASE_BONUS, recebidoMes: 99_999 })!.metaBatida).toBe(false);
  });

  it('projeção compara o recebido com o esperado até hoje, e classifica o quartil', () => {
    // Julho/2026 tem 23 dias úteis; até 15/07 decorreram 11.
    // Esperado = 100.000 / 23 × 11 ≈ 47.826 ; recebido 50.000 → ~105%.
    const bonus = calcularBonusMeta(BASE_BONUS)!;
    expect(bonus.projecao).toBeGreaterThan(100);
    expect(bonus.quartil).toBe(1);
  });

  it('quem está bem atrás cai no último quartil', () => {
    const bonus = calcularBonusMeta({ ...BASE_BONUS, recebidoMes: 1000 })!;
    expect(bonus.projecao).toBeLessThan(50);
    expect(bonus.quartil).toBe(4);
  });

  it('projeção tem teto de 999 — o card não exibe número absurdo', () => {
    const bonus = calcularBonusMeta({ ...BASE_BONUS, recebidoMes: 100_000_000 })!;
    expect(bonus.projecao).toBe(999);
  });

  it('no primeiro dia do mês não divide por zero', () => {
    const bonus = calcularBonusMeta({ ...BASE_BONUS, hojeISO: '2026-07-01' })!;
    expect(Number.isFinite(bonus.projecao)).toBe(true);
  });

  it.each([
    ['sem operador',        { operadorId: null }],
    ['sem meta',            { metaValor: null }],
    ['meta zero',           { metaValor: 0 }],
    ['sem config do mês',   { configMes: null }],
    ['sem recebido do mês', { recebidoMes: null }],
    ['sem nada aprovado',   { itens: [] }],
  ])('devolve null quando a pergunta ainda não faz sentido: %s', (_rotulo, patch) => {
    // `null` e zero são coisas diferentes aqui: zero afirmaria que ele não tem
    // bônus a receber; null diz que ainda não dá para responder.
    expect(calcularBonusMeta({ ...BASE_BONUS, ...patch })).toBeNull();
  });

  it('mês vem por parâmetro, não do relógio da máquina', () => {
    // Antes, o cálculo lia `new Date().getMonth()`, que é o fuso de quem abre
    // a tela. Num navegador fora do Brasil, na virada do mês, o card somava a
    // comissão do mês errado.
    const junho = calcularBonusMeta({ ...BASE_BONUS, mes: '2026-06', hojeISO: '2026-06-15' });
    expect(junho).toBeNull();   // a linha aprovada é de julho
  });
});

// ── Meta dos 18 acordos (comissão dobrada) ──────────────────────────────────

function feitos(qtd: number, over: Partial<PixAutoAcordo> = {}): PixAutoAcordo[] {
  return Array.from({ length: qtd }, () => item({
    operador_id: 'maria', status: 'aprovado', valor: 10000,
    pct_comissao: 0.25, criado_em: '2026-07-10T10:00:00Z', ...over,
  }));
}

describe('calcularDobraComissao — os dois requisitos', () => {
  /** Meta do mês batida com folga: isola o requisito dos acordos. */
  const META_BATIDA = { metaValor: 50_000, recebidoMes: 60_000 };
  /** Meta definida e ainda não batida. */
  const META_ABERTA = { metaValor: 50_000, recebidoMes: 20_000 };

  it('conta quantos acordos faltam enquanto o requisito não fecha', () => {
    const r = calcularDobraComissao(feitos(5), 'maria', { 'setor-A': 0.25 }, '2026-07', META_BATIDA);
    expect(r.feitos).toBe(5);
    expect(r.faltam).toBe(13);
    expect(r.meta).toBe(18);
    expect(r.acordosOk).toBe(false);
    expect(r.metaOk).toBe(true);
    expect(r.requisitosOk).toBe(1);
    expect(r.atingiu).toBe(false);
  });

  it('dobra a comissão só com os DOIS requisitos cumpridos', () => {
    const r = calcularDobraComissao(feitos(18), 'maria', { 'setor-A': 0.25 }, '2026-07', META_BATIDA);
    expect(r.atingiu).toBe(true);
    expect(r.requisitosOk).toBe(2);
    expect(r.faltam).toBe(0);
    // 18 × (10.000 × 0,25 ÷ 100) = 18 × 25 = 450
    expect(r.comissao).toBeCloseTo(450, 2);
    expect(r.bonus).toBeCloseTo(450, 2);
    expect(r.comissaoFinal).toBeCloseTo(900, 2);
  });

  it('18 acordos sem a meta batida NÃO dobra — era o que a tela prometia errado', () => {
    const r = calcularDobraComissao(feitos(18), 'maria', { 'setor-A': 0.25 }, '2026-07', META_ABERTA);
    expect(r.acordosOk).toBe(true);
    expect(r.metaOk).toBe(false);
    expect(r.atingiu).toBe(false);
    expect(r.bonus).toBe(0);
    expect(r.comissaoFinal).toBeCloseTo(450, 2);
    expect(r.faltaMeta).toBeCloseTo(30_000, 2);
    expect(r.pctMeta).toBe(40);
  });

  it('meta batida sem os 18 acordos também não dobra', () => {
    const r = calcularDobraComissao(feitos(17), 'maria', { 'setor-A': 0.25 }, '2026-07', META_BATIDA);
    expect(r.atingiu).toBe(false);
    expect(r.faltam).toBe(1);
  });

  it('sem meta definida o requisito fica em aberto e a comissão não dobra', () => {
    const r = calcularDobraComissao(feitos(20), 'maria', { 'setor-A': 0.25 }, '2026-07');
    expect(r.acordosOk).toBe(true);
    expect(r.metaDefinida).toBe(false);
    expect(r.metaOk).toBe(false);
    expect(r.atingiu).toBe(false);
    expect(r.pctMeta).toBe(0);
    expect(r.faltaMeta).toBe(0);
  });

  it('passar de 18 não inverte o que falta', () => {
    const r = calcularDobraComissao(feitos(25), 'maria', { 'setor-A': 0.25 }, '2026-07', META_BATIDA);
    expect(r.feitos).toBe(25);
    expect(r.faltam).toBe(0);
    expect(r.pctAcordos).toBe(100);
    expect(r.atingiu).toBe(true);
  });

  it('pendente conta para os 18; desaprovado não', () => {
    const itens = [
      ...feitos(10),
      ...feitos(8, { status: 'pendente', pct_comissao: null }),
      ...feitos(5, { status: 'desaprovado', pct_comissao: null }),
    ];
    const r = calcularDobraComissao(itens, 'maria', { 'setor-A': 0.25 }, '2026-07', META_BATIDA);
    expect(r.feitos).toBe(18);
    expect(r.atingiu).toBe(true);
    // A dobra incide só sobre o APROVADO: 10 × 25 = 250 → 500.
    expect(r.comissao).toBeCloseTo(250, 2);
    expect(r.comissaoFinal).toBeCloseTo(500, 2);
  });

  it('ignora acordo de outro operador e de outro mês', () => {
    const itens = [
      ...feitos(18, { operador_id: 'joao' }),
      ...feitos(18, { criado_em: '2026-06-10T10:00:00Z' }),
      ...feitos(3),
    ];
    const r = calcularDobraComissao(itens, 'maria', { 'setor-A': 0.25 }, '2026-07', META_BATIDA);
    expect(r.feitos).toBe(3);
    expect(r.atingiu).toBe(false);
  });

  it('sem operador devolve zerado, não quebra', () => {
    const r = calcularDobraComissao(feitos(18), null, { 'setor-A': 0.25 }, '2026-07', META_BATIDA);
    expect(r.feitos).toBe(0);
    expect(r.comissaoFinal).toBe(0);
    expect(r.atingiu).toBe(false);
  });
});

// ── Prazo dos desaprovados ──────────────────────────────────────────────────

describe('prazo do desaprovado', () => {
  it('dois dias úteis pulam o fim de semana', () => {
    // Sexta 10h → segunda (1º útil) → terça (2º útil)
    const prazo = prazoExpurgoDesaprovado('2026-08-07T10:00:00Z');
    expect(prazo?.toISOString().slice(0, 10)).toBe('2026-08-11');
  });

  it('no meio da semana são dois dias corridos mesmo', () => {
    // Segunda → terça → quarta
    const prazo = prazoExpurgoDesaprovado('2026-08-03T10:00:00Z');
    expect(prazo?.toISOString().slice(0, 10)).toBe('2026-08-05');
  });

  it('linha sem avaliação não tem prazo', () => {
    expect(prazoExpurgoDesaprovado(null)).toBeNull();
    expect(textoPrazoExpurgo(undefined)).toBeNull();
  });

  it('o texto vira horas perto do fim e dias antes disso', () => {
    const avaliado = '2026-08-03T10:00:00Z';           // prazo: 05/08 10h
    expect(textoPrazoExpurgo(avaliado, new Date('2026-08-04T20:00:00Z'))).toBe('exclusão em 14h');
    expect(textoPrazoExpurgo(avaliado, new Date('2026-08-03T11:00:00Z'))).toBe('exclusão em 2 dias');
    expect(textoPrazoExpurgo(avaliado, new Date('2026-08-06T00:00:00Z')))
      .toBe('exclusão a qualquer momento');
  });
});

// ── Ranking do setor ────────────────────────────────────────────────────────

describe('rankingPixSetor', () => {
  it('ordena por acordos feitos no mês', () => {
    const itens = [
      ...feitos(3, { operador_id: 'maria', operador_nome: 'Maria Silva' }),
      ...feitos(7, { operador_id: 'joao',  operador_nome: 'Joao Souza' }),
      ...feitos(5, { operador_id: 'ana',   operador_nome: 'Ana Dias' }),
    ];
    const r = rankingPixSetor(itens, { 'setor-A': 0.25 }, '2026-07');
    expect(r.map(l => l.operadorId)).toEqual(['joao', 'ana', 'maria']);
    expect(r[0].acordos).toBe(7);
  });

  it('empate em acordos desempata por comissão', () => {
    const itens = [
      ...feitos(2, { operador_id: 'maria', operador_nome: 'Maria Silva', valor: 1000 }),
      ...feitos(2, { operador_id: 'joao',  operador_nome: 'Joao Souza',  valor: 90000 }),
    ];
    const r = rankingPixSetor(itens, { 'setor-A': 0.25 }, '2026-07');
    expect(r[0].operadorId).toBe('joao');
  });

  it('marca quem cumpriu os 18 e soma valor e comissão', () => {
    const itens = [
      ...feitos(18, { operador_id: 'maria', operador_nome: 'Maria Silva' }),
      ...feitos(2,  { operador_id: 'joao',  operador_nome: 'Joao Souza' }),
    ];
    const r = rankingPixSetor(itens, { 'setor-A': 0.25 }, '2026-07');
    // O selo é do REQUISITO de acordos, não da dobra: a dobra depende também da
    // meta de recebimento de cada um, que o ranking do setor não conhece.
    expect(r[0].requisitoAcordosOk).toBe(true);
    expect(r[0].valor).toBeCloseTo(180000, 2);
    expect(r[0].comissao).toBeCloseTo(450, 2);
    expect(r[1].requisitoAcordosOk).toBe(false);
  });

  it('prefere o nome atual do perfil ao carimbado na linha', () => {
    const itens = feitos(1, { operador_id: 'maria', operador_nome: 'Nome Antigo' });
    const r = rankingPixSetor(itens, { 'setor-A': 0.25 }, '2026-07', { maria: 'Maria Silva' });
    expect(r[0].nome).toBe('Maria Silva');
  });

  it('desaprovado e outro mês ficam de fora', () => {
    const itens = [
      ...feitos(4, { operador_id: 'maria' }),
      ...feitos(9, { operador_id: 'maria', status: 'desaprovado' }),
      ...feitos(9, { operador_id: 'maria', criado_em: '2026-06-01T10:00:00Z' }),
    ];
    const r = rankingPixSetor(itens, { 'setor-A': 0.25 }, '2026-07');
    expect(r).toHaveLength(1);
    expect(r[0].acordos).toBe(4);
  });
});

// ── Meta de Pix do setor ────────────────────────────────────────────────────

const BASE_META_PIX = {
  itens: feitos(4, { valor: 10000 }),   // realizado = 40.000
  metaValor: 100_000,
  metaAcordos: 10,
  configMes: CONFIG_MES,
  mes: '2026-07',
  hojeISO: '2026-07-15',
};

describe('calcularMetaPix', () => {
  it('mostra realizado e o que falta em valor e em quantidade', () => {
    const r = calcularMetaPix(BASE_META_PIX)!;
    expect(r.realizado).toBeCloseTo(40000, 2);
    expect(r.acordos).toBe(4);
    expect(r.faltaValor).toBeCloseTo(60000, 2);
    expect(r.faltaAcordos).toBe(6);
    expect(r.pctValor).toBe(40);
    expect(r.metaBatida).toBe(false);
  });

  it('não devolve falta negativa depois de bater', () => {
    const r = calcularMetaPix({
      ...BASE_META_PIX,
      itens: feitos(20, { valor: 10000 }),   // 200.000 e 20 acordos
    })!;
    expect(r.faltaValor).toBe(0);
    expect(r.faltaAcordos).toBe(0);
    expect(r.metaBatida).toBe(true);
  });

  it('só considera batida quando as DUAS metas saem', () => {
    // Valor bate (200.000 ≥ 100.000), quantidade não (2 < 10).
    const r = calcularMetaPix({ ...BASE_META_PIX, itens: feitos(2, { valor: 100000 }) })!;
    expect(r.faltaValor).toBe(0);
    expect(r.faltaAcordos).toBe(8);
    expect(r.metaBatida).toBe(false);
  });

  it('projeta pelo ritmo de dias úteis decorridos', () => {
    // A projeção compara o realizado com o esperado até hoje; 100% é estar
    // exatamente no ritmo de bater a meta.
    const r = calcularMetaPix(BASE_META_PIX)!;
    expect(r.projecao).toBeGreaterThan(0);
    expect(r.projecao).toBeLessThanOrEqual(999);
  });

  it('desaprovado não conta como realizado', () => {
    const r = calcularMetaPix({
      ...BASE_META_PIX,
      itens: [...feitos(2, { valor: 10000 }), ...feitos(8, { valor: 10000, status: 'desaprovado' })],
    })!;
    expect(r.realizado).toBeCloseTo(20000, 2);
    expect(r.acordos).toBe(2);
  });

  it('sem meta nenhuma devolve null em vez de "faltam R$ 0,00"', () => {
    expect(calcularMetaPix({ ...BASE_META_PIX, metaValor: 0, metaAcordos: 0 })).toBeNull();
    expect(calcularMetaPix({ ...BASE_META_PIX, metaValor: null, metaAcordos: null })).toBeNull();
  });

  it('meta só de quantidade funciona sem meta de valor', () => {
    const r = calcularMetaPix({ ...BASE_META_PIX, metaValor: 0 })!;
    expect(r.faltaAcordos).toBe(6);
    expect(r.faltaValor).toBe(0);
    expect(r.pctValor).toBe(0);
    expect(r.projecao).toBe(0);   // projeção é sobre valor
  });

  it('sem config do mês ainda mostra falta, só não projeta', () => {
    const r = calcularMetaPix({ ...BASE_META_PIX, configMes: null })!;
    expect(r.faltaValor).toBeCloseTo(60000, 2);
    expect(r.projecao).toBe(0);
    expect(r.ritmo).toBeNull();
  });
});

// ── Projeção do setor: onde fecha e quanto falta para projetar ──────────────

describe('calcularMetaPix — projeção de fechamento', () => {
  // Julho/2026 sem feriado, contando o dia 15: as contas saem do calendário
  // de verdade, não de números decorados aqui.
  const total = diasUteisDoMes(2026, 7, []);
  const decorridos = diasUteisDecorridos(2026, 7, [], '2026-07-15', undefined, true);

  it('fecha o mês na média por dia útil de até agora', () => {
    const r = calcularMetaPix(BASE_META_PIX)!;   // 40.000 de 100.000
    const media = 40000 / decorridos;
    expect(r.ritmo!.diasUteis).toBe(total);
    expect(r.ritmo!.diasRestantes).toBe(total - decorridos);
    expect(r.ritmo!.mediaDiaria).toBeCloseTo(media, 2);
    expect(r.ritmo!.projecaoFechamento).toBeCloseTo(40000 + media * (total - decorridos), 2);
    expect(r.ritmo!.sobraProjetada).toBeCloseTo(r.ritmo!.projecaoFechamento - 100000, 2);
  });

  it('falta para projetar = o esperado até hoje menos o realizado', () => {
    const r = calcularMetaPix(BASE_META_PIX)!;
    const esperado = (100000 / total) * decorridos;
    expect(r.ritmo!.esperadoHoje).toBeCloseTo(esperado, 2);
    expect(r.ritmo!.faltaParaProjetar).toBeCloseTo(Math.max(0, esperado - 40000), 2);
  });

  it('por dia útil divide o que falta pelos dias que sobram', () => {
    const r = calcularMetaPix(BASE_META_PIX)!;
    expect(r.ritmo!.porDiaUtil).toBeCloseTo(60000 / (total - decorridos), 2);
  });

  it('acima do ritmo: nada falta para projetar e fecha acima da meta', () => {
    const r = calcularMetaPix({ ...BASE_META_PIX, itens: feitos(9, { valor: 10000 }) })!;   // 90.000
    expect(r.ritmo!.faltaParaProjetar).toBe(0);
    expect(r.ritmo!.sobraProjetada).toBeGreaterThan(0);
    expect(r.ritmo!.pctProjetado).toBeGreaterThan(100);
  });

  it('meta batida não pede nada por dia', () => {
    const r = calcularMetaPix({ ...BASE_META_PIX, itens: feitos(20, { valor: 10000 }) })!;
    expect(r.metaBatida).toBe(true);
    expect(r.ritmo!.porDiaUtil).toBeNull();
    expect(r.ritmo!.faltaParaProjetar).toBe(0);
  });

  it('% projetado é cortado, não arredondado para 100', () => {
    // Fecha a 99,9x% da meta: tem que aparecer abaixo de 100.
    const media = 99_950 / total;
    const r = calcularMetaPix({
      ...BASE_META_PIX,
      itens: [item({ status: 'aprovado', valor: media * decorridos })],
    })!;
    expect(r.ritmo!.pctProjetado).toBeLessThan(100);
  });

  it('em quantidade, conta acordos inteiros', () => {
    const r = calcularMetaPix({ ...BASE_META_PIX, modo: 'quantidade', metaAcordos: 30 })!;   // 4 de 30
    expect(Number.isInteger(r.ritmo!.projecaoFechamento)).toBe(true);
    expect(Number.isInteger(r.ritmo!.faltaParaProjetar)).toBe(true);
    expect(r.ritmo!.projecaoFechamento).toBe(Math.floor(4 + (4 / decorridos) * (total - decorridos) + 1e-9));
    expect(r.ritmo!.faltaParaProjetar).toBe(Math.ceil((30 / total) * decorridos - 4 - 1e-9));
  });

  it('o setor das equipes também projeta', () => {
    const r = calcularMetaPixPorEquipe({
      itens: feitos(4, { valor: 10000 }),
      metas: [{ equipeId: 'eq-1', equipeNome: 'Bryan', metaValor: 100000, metaAcordos: 0 }],
      equipePorOperador: { maria: 'eq-1' },
      configMes: CONFIG_MES, mes: '2026-07', hojeISO: '2026-07-15',
    });
    expect(r.setor!.ritmo!.projecaoFechamento).toBeCloseTo(r.equipes[0].resumo!.ritmo!.projecaoFechamento, 2);
  });
});

// ── Meta de Pix por equipe ──────────────────────────────────────────────────

describe('calcularMetaPixPorEquipe', () => {
  const equipePorOperador = { bryan1: 'eq-bryan', bryan2: 'eq-bryan', luci1: 'eq-luci' };
  const metas = [
    { equipeId: 'eq-bryan', equipeNome: 'Bryan',   metaValor: 100000, metaAcordos: 10 },
    { equipeId: 'eq-luci',  equipeNome: 'Luciana', metaValor:  50000, metaAcordos:  5 },
  ];
  const base = { equipePorOperador, configMes: null, mes: '2026-07', hojeISO: '2026-07-15' };

  it('separa o realizado de cada equipe pelos operadores dela', () => {
    const r = calcularMetaPixPorEquipe({
      ...base,
      metas,
      itens: [
        item({ operador_id: 'bryan1', valor: 30000 }),
        item({ operador_id: 'bryan2', valor: 20000 }),
        item({ operador_id: 'luci1',  valor: 15000 }),
      ],
    });
    const bryan = r.equipes.find(e => e.equipeId === 'eq-bryan')!;
    const luci  = r.equipes.find(e => e.equipeId === 'eq-luci')!;
    expect(bryan.resumo!.realizado).toBe(50000);
    expect(bryan.resumo!.acordos).toBe(2);
    expect(luci.resumo!.realizado).toBe(15000);
  });

  it('a meta do setor é a soma das metas das equipes', () => {
    const r = calcularMetaPixPorEquipe({ ...base, metas, itens: [] });
    expect(r.setor!.metaValor).toBe(150000);    // 100.000 + 50.000
    expect(r.setor!.metaAcordos).toBe(15);      // 10 + 5
  });

  it('o realizado do setor inclui quem está fora de equipe', () => {
    // Sem isto, as equipes não fechariam com o setor e ninguém saberia por quê.
    const r = calcularMetaPixPorEquipe({
      ...base,
      metas,
      itens: [
        item({ operador_id: 'bryan1', valor: 30000 }),
        item({ operador_id: 'avulso', valor:  7000 }),   // sem equipe no mapa
      ],
    });
    expect(r.setor!.realizado).toBe(37000);
    expect(r.equipes.find(e => e.equipeId === 'eq-bryan')!.resumo!.realizado).toBe(30000);
  });

  it('desaprovado não conta, no setor nem na equipe', () => {
    const r = calcularMetaPixPorEquipe({
      ...base,
      metas,
      itens: [
        item({ operador_id: 'bryan1', valor: 30000, status: 'aprovado' }),
        item({ operador_id: 'bryan1', valor: 99000, status: 'desaprovado' }),
      ],
    });
    expect(r.setor!.realizado).toBe(30000);
    expect(r.equipes.find(e => e.equipeId === 'eq-bryan')!.resumo!.realizado).toBe(30000);
  });

  it('equipe sem meta fica de fora da lista', () => {
    const r = calcularMetaPixPorEquipe({
      ...base,
      metas: [{ equipeId: 'eq-bryan', equipeNome: 'Bryan', metaValor: 0, metaAcordos: 0 }],
      itens: [item({ operador_id: 'bryan1', valor: 30000 })],
    });
    expect(r.equipes).toHaveLength(0);
    expect(r.setor).toBeNull();   // sem meta nenhuma, não há o que acompanhar
  });

  it('ordena as equipes da maior meta para a menor', () => {
    const r = calcularMetaPixPorEquipe({ ...base, metas, itens: [] });
    expect(r.equipes.map(e => e.equipeNome)).toEqual(['Bryan', 'Luciana']);
  });

  it('conta só os acordos do mês de referência', () => {
    const r = calcularMetaPixPorEquipe({
      ...base,
      metas,
      itens: [
        item({ operador_id: 'bryan1', valor: 30000, criado_em: '2026-07-10T10:00:00Z' }),
        item({ operador_id: 'bryan1', valor: 80000, criado_em: '2026-06-28T10:00:00Z' }),
      ],
    });
    expect(r.equipes.find(e => e.equipeId === 'eq-bryan')!.resumo!.realizado).toBe(30000);
  });
});

// ── O recorte por setor ─────────────────────────────────────────

/** Um pedido de NR duplicado, reduzido ao que o recorte olha. */
function pedido(id: string, setorId: string | null) {
  return { id, setor_id: setorId };
}

describe('setorDaLinhaPix', () => {
  it('o carimbo da linha manda sobre o setor atual do operador', () => {
    // Quem mudou de setor não leva embora a comissão do setor anterior: a linha
    // continua contando onde ela nasceu.
    const linha = item({ operador_id: 'maria', setor_id: 'setor-A' });
    expect(setorDaLinhaPix(linha, { maria: 'setor-B' })).toBe('setor-A');
  });

  it('sem carimbo, cai no setor atual do operador', () => {
    const linha = item({ operador_id: 'maria', setor_id: null });
    expect(setorDaLinhaPix(linha, { maria: 'setor-B' })).toBe('setor-B');
  });

  it('sem carimbo e sem operador conhecido, null', () => {
    // Entrar no setor errado seria pior que ficar de fora de todo recorte.
    const linha = item({ operador_id: 'fantasma', setor_id: null });
    expect(setorDaLinhaPix(linha, {})).toBeNull();
  });
});

describe('pedidosDoSetor', () => {
  const fila = [
    pedido('do-A', 'setor-A'),
    pedido('do-B', 'setor-B'),
    pedido('sem-setor', null),
  ];

  /**
   * O defeito relatado em 05/09/2026: o líder do Play 3 recebia para autorizar
   * a duplicidade de um NR do Receptivo — caso que ele não acompanhou, entre
   * duas pessoas que ele não gerencia.
   */
  it('pedido de outro setor não aparece', () => {
    expect(pedidosDoSetor(fila, 'setor-A').map(p => p.id)).toEqual(['do-A']);
  });

  it('pedido sem setor só aparece em «todos os setores»', () => {
    // Escondido de todos, ele viraria fila órfã: ninguém decide, e o segundo
    // registro nunca entra. Quem enxerga a empresa inteira é o dono do caso.
    expect(pedidosDoSetor(fila, 'setor-A').map(p => p.id)).not.toContain('sem-setor');
    expect(pedidosDoSetor(fila, null).map(p => p.id)).toContain('sem-setor');
  });

  it('sem foco devolve a fila inteira', () => {
    expect(pedidosDoSetor(fila, null)).toHaveLength(3);
  });

  /**
   * O NR 13052205 (21/10/2026): o Receptivo pediu um NR registrado no Play 2.
   * O líder do Play 2 assina o lado dele — e não via o pedido.
   */
  it('pedido entre setores aparece para os DOIS lados', () => {
    const entre = [{ id: 'nr-13052205', setor_id: 'receptivo', conflito_setor_id: 'play-2' }];
    expect(pedidosDoSetor(entre, 'play-2').map(p => p.id)).toEqual(['nr-13052205']);
    expect(pedidosDoSetor(entre, 'receptivo').map(p => p.id)).toEqual(['nr-13052205']);
    expect(pedidosDoSetor(entre, 'play-3')).toEqual([]);
  });
});

describe('setoresComAcordosPix', () => {
  const setores = [
    { id: 'setor-A', nome: 'Receptivo' },
    { id: 'setor-B', nome: 'Play 1' },
    { id: 'setor-C', nome: 'Digital' },
  ];

  it('setor parado não vira aba', () => {
    // Uma aba que abre num pódio vazio faz procurar defeito onde só faltou
    // volume.
    const itens = [
      ...feitos(2, { operador_id: 'maria', setor_id: 'setor-A' }),
      ...feitos(1, { operador_id: 'joao',  setor_id: 'setor-B' }),
    ];
    expect(setoresComAcordosPix(itens, setores, '2026-07').map(s => s.id))
      .toEqual(['setor-A', 'setor-B']);
  });

  it('acordo sem carimbo conta pelo setor atual do operador', () => {
    const itens = feitos(2, { operador_id: 'joao', setor_id: null });
    expect(setoresComAcordosPix(itens, setores, '2026-07', { joao: 'setor-C' }).map(s => s.id))
      .toEqual(['setor-C']);
  });

  it('desaprovado e mês de fora não abrem aba', () => {
    const itens = [
      ...feitos(3, { operador_id: 'maria', setor_id: 'setor-A', status: 'desaprovado' }),
      ...feitos(3, { operador_id: 'joao',  setor_id: 'setor-B', criado_em: '2026-06-10T10:00:00Z' }),
    ];
    expect(setoresComAcordosPix(itens, setores, '2026-07')).toEqual([]);
  });
});

describe('escolherSetorInicial', () => {
  const disponiveis = [{ id: 'setor-A' }, { id: 'setor-B' }];

  it('o próprio setor ganha quando está disponível', () => {
    expect(escolherSetorInicial(disponiveis, 'setor-B')).toBe('setor-B');
  });

  it('sem setor próprio, cai no primeiro', () => {
    expect(escolherSetorInicial(disponiveis, null)).toBe('setor-A');
  });

  it('setor próprio fora da lista não é escolhido', () => {
    // O super admin cujo setor não teve movimento abriria num painel vazio.
    expect(escolherSetorInicial(disponiveis, 'setor-Z')).toBe('setor-A');
  });

  it('sem setor nenhum, null', () => {
    expect(escolherSetorInicial([], 'setor-A')).toBeNull();
  });
});

describe('itensDoSetorPix', () => {
  it('recorta pelo setor da linha', () => {
    const itens = [
      ...feitos(2, { operador_id: 'maria', setor_id: 'setor-A' }),
      ...feitos(3, { operador_id: 'joao',  setor_id: 'setor-B' }),
    ];
    expect(itensDoSetorPix(itens, 'setor-B')).toHaveLength(3);
  });

  /**
   * O líder preso a um setor passa `null`: a consulta dele JÁ veio recortada, e
   * filtrar de novo por `setor_id` tiraria as linhas de carimbo vazio —
   * dinheiro que sempre contou, sumindo do ranking por um recorte que não era
   * sobre ele. Mesmo cuidado de `blocosMetaPix`.
   */
  it('sem setor devolve tudo, inclusive linha de carimbo vazio', () => {
    const itens = [
      ...feitos(2, { operador_id: 'maria', setor_id: 'setor-A' }),
      ...feitos(1, { operador_id: 'maria', setor_id: null }),
    ];
    expect(itensDoSetorPix(itens, null)).toHaveLength(3);
  });

  it('linha sem carimbo entra pelo setor atual do operador', () => {
    const itens = feitos(2, { operador_id: 'joao', setor_id: null });
    expect(itensDoSetorPix(itens, 'setor-B', { joao: 'setor-B' })).toHaveLength(2);
    expect(itensDoSetorPix(itens, 'setor-A', { joao: 'setor-B' })).toHaveLength(0);
  });
});

describe('ranking por setor — nunca entre setores', () => {
  /**
   * O defeito de 05/09/2026: o super admin sem filtro via um pódio só somando
   * a empresa inteira, com o nome de UM setor no cabeçalho. Comparar operadores
   * de setores diferentes não responde pergunta nenhuma — a meta de acordos e o
   * percentual de comissão são por setor.
   */
  it('operador de outro setor não entra no ranking do setor', () => {
    const itens = [
      ...feitos(3, { operador_id: 'maria', operador_nome: 'Maria Silva', setor_id: 'setor-A' }),
      ...feitos(9, { operador_id: 'joao',  operador_nome: 'Joao Souza',  setor_id: 'setor-B' }),
    ];
    const doA = rankingPixSetor(
      itensDoSetorPix(itens, 'setor-A'), { 'setor-A': 0.25 }, '2026-07',
    );
    expect(doA.map(l => l.operadorId)).toEqual(['maria']);
    expect(doA[0].acordos).toBe(3);
  });
});

describe('clones no Pix (setor alternativo)', () => {
  // Treinamento vive de clones: Ana e Beto têm o cadastro no Play 5 e aparecem
  // na equipe TreiPlay 5, do setor Treinamento.
  const EQUIPES = [
    { id: 'eq-play5', setor_id: 'play5' },
    { id: 'eq-trei',  setor_id: 'trein' },
    { id: 'eq-solta', setor_id: null },
  ];
  const CLONES = [
    { operador_id: 'ana',  equipe_id: 'eq-trei' },
    { operador_id: 'beto', equipe_id: 'eq-trei' },
    { operador_id: 'ana',  equipe_id: 'eq-solta' },
    { operador_id: 'cris', equipe_id: 'eq-de-outro-escopo' },
  ];
  const ana:  OperadorInfo = { id: 'ana',  nome: 'Ana',  equipe_id: 'eq-play5', setor_id: 'play5', perfil: 'operador' };
  const beto: OperadorInfo = { id: 'beto', nome: 'Beto', equipe_id: 'eq-play5', setor_id: 'play5', perfil: 'operador' };
  const lider: OperadorInfo = { id: 'lia', nome: 'Lia', equipe_id: 'eq-trei', setor_id: 'trein', perfil: 'lider' };

  it('mapeia cada clone ao setor da equipe, ignorando equipe sem setor ou fora do escopo', () => {
    expect(clonesPorOperador(CLONES, EQUIPES)).toEqual({
      ana:  [{ setor_id: 'trein', equipe_id: 'eq-trei' }],
      beto: [{ setor_id: 'trein', equipe_id: 'eq-trei' }],
    });
  });

  it('o líder do Treinamento passa a ter os clones no vínculo, com setor e equipe do clone', () => {
    const clones = clonesPorOperador(CLONES, EQUIPES);
    const lista = incluirClonesDoSetor([lider], [beto, ana], clones, 'trein');
    expect(lista.map(o => o.id)).toEqual(['ana', 'beto', 'lia']);
    expect(lista.find(o => o.id === 'ana')).toMatchObject({ setor_id: 'trein', equipe_id: 'eq-trei' });
    // Antes da correção a lista era só o líder. Desde 04/12/2026 o líder fica
    // nela também (ele faz Pix em nome próprio).
    expect(apenasOperadores(lista).map(o => o.id)).toEqual(['ana', 'beto', 'lia']);
  });

  it('não repete quem já veio pela consulta do setor', () => {
    const clones = clonesPorOperador(CLONES, EQUIPES);
    const lista = incluirClonesDoSetor([lider, ana], [ana], clones, 'trein');
    expect(lista.filter(o => o.id === 'ana')).toHaveLength(1);
  });

  it('o registro em nome de um clone cai no setor olhado', () => {
    const clones = clonesPorOperador(CLONES, EQUIPES);
    expect(setorDoRegistroPix(ana, 'trein', clones)).toBe('trein');
    // Olhando a origem, ou todos os setores, vale o cadastro.
    expect(setorDoRegistroPix(ana, 'play5', clones)).toBe('play5');
    expect(setorDoRegistroPix(ana, null, clones)).toBe('play5');
    // Quem não foi clonado no setor olhado não muda de setor.
    const joao: OperadorInfo = { id: 'joao', nome: 'João', equipe_id: null, setor_id: 'play5', perfil: 'operador' };
    expect(setorDoRegistroPix(joao, 'trein', clones)).toBe('play5');
  });
});

// ── Linha compartilhada entre origem e clone ────────────────────────────────
//
// Queixa de 29/09/2026: o Pix da Cibele (Receptivo, clonada no Treinamento) não
// aparecia para a líder do Treinamento. Agora aparece nos dois setores dela.

describe('linha compartilhada entre origem e clone', () => {
  const VINCULOS: VinculoDeClone[] = [
    { operador_id: 'cibele', equipe_id: 'eq-t1', setor_da_equipe: 'trein', setor_do_cadastro: 'recep' },
    // Clonada numa equipe do PRÓPRIO setor: não compartilha com ninguém.
    { operador_id: 'bia', equipe_id: 'eq-r2', setor_da_equipe: 'recep', setor_do_cadastro: 'recep' },
    // Equipe sem setor não leva a lugar nenhum.
    { operador_id: 'davi', equipe_id: 'eq-x', setor_da_equipe: null, setor_do_cadastro: 'play3' },
  ];
  const m = setoresPorPessoaClonada(VINCULOS);

  it('setores da pessoa clonada: cadastro + clone, só de quem tem dois', () => {
    expect(m).toEqual({ cibele: ['recep', 'trein'] });
  });

  it('a pessoa compartilhada aparece para os DOIS setores', () => {
    expect(pessoasCompartilhadasCom(m, 'trein')).toEqual(['cibele']);
    expect(pessoasCompartilhadasCom(m, 'recep')).toEqual(['cibele']);
    expect(pessoasCompartilhadasCom(m, 'play3')).toEqual([]);
  });

  it('carimbo da origem aparece no clone, e vice-versa', () => {
    const daOrigem = item({ operador_id: 'cibele', setor_id: 'recep' });
    const doClone  = item({ operador_id: 'cibele', setor_id: 'trein' });
    expect(linhaVisivelNoSetor(daOrigem, 'trein', {}, m)).toBe(true);
    expect(linhaVisivelNoSetor(doClone,  'recep', {}, m)).toBe(true);
    expect(linhaVisivelNoSetor(daOrigem, 'play3', {}, m)).toBe(false);
  });

  it('Pix feito num setor de onde a pessoa já saiu não segue para o novo', () => {
    const antigo = item({ operador_id: 'cibele', setor_id: 'play3' });
    expect(linhaVisivelNoSetor(antigo, 'trein', {}, m)).toBe(false);
    expect(linhaVisivelNoSetor(antigo, 'recep', {}, m)).toBe(false);
  });

  it('quem não é clonado segue só pelo carimbo', () => {
    const daMaria = item({ operador_id: 'maria', setor_id: 'recep' });
    expect(linhaVisivelNoSetor(daMaria, 'recep', {}, m)).toBe(true);
    expect(linhaVisivelNoSetor(daMaria, 'trein', {}, m)).toBe(false);
  });

  it('filtrarItensPix usa a mesma regra no recorte de setor', () => {
    const daOrigem = item({ operador_id: 'cibele', setor_id: 'recep' });
    const daMaria  = item({ operador_id: 'maria',  setor_id: 'recep' });
    const r = filtrarItensPix([daOrigem, daMaria], { setorId: 'trein' },
      { porEquipe: {}, porSetor: {}, setoresDaPessoa: m });
    expect(r).toEqual([daOrigem]);
  });

  it('junta sem repetir, ordena e descarta o que não é do setor', () => {
    const doSetor = [item({ id: 'a', operador_id: 'cibele', setor_id: 'trein', criado_em: '2026-09-10T10:00:00Z' })];
    const dasPessoas = [
      doSetor[0],
      item({ id: 'b', operador_id: 'cibele', setor_id: 'recep', criado_em: '2026-09-12T10:00:00Z' }),
      item({ id: 'c', operador_id: 'cibele', setor_id: 'play3', criado_em: '2026-09-11T10:00:00Z' }),
    ];
    const r = juntarLinhasCompartilhadas(doSetor, dasPessoas, 'trein', m);
    expect(r.map(i => i.id)).toEqual(['b', 'a']);
  });
});

// ── Ranking por equipe ──────────────────────────────────────────────────────

describe('equipeDoOperadorNoSetor', () => {
  const porEquipe = { maria: 'eq-1', joao: 'eq-2', ana: null };
  const setorDaEquipe = { 'eq-1': 'setor-A', 'eq-2': 'setor-B', 'eq-t': 'trein' };

  it('usa a equipe do cadastro quando ela é do setor', () => {
    expect(equipeDoOperadorNoSetor('maria', 'setor-A', porEquipe, setorDaEquipe)).toBe('eq-1');
  });

  it('equipe de outro setor não entra — cai em sem equipe', () => {
    expect(equipeDoOperadorNoSetor('joao', 'setor-A', porEquipe, setorDaEquipe)).toBeNull();
    expect(equipeDoOperadorNoSetor('ana', 'setor-A', porEquipe, setorDaEquipe)).toBeNull();
  });

  it('no setor do clone, conta na equipe do clone', () => {
    const clones = { maria: [{ setor_id: 'trein', equipe_id: 'eq-t' }] };
    expect(equipeDoOperadorNoSetor('maria', 'trein', porEquipe, setorDaEquipe, clones)).toBe('eq-t');
    // No setor de origem continua na equipe do cadastro.
    expect(equipeDoOperadorNoSetor('maria', 'setor-A', porEquipe, setorDaEquipe, clones)).toBe('eq-1');
  });
});

describe('rankingPixPorEquipe', () => {
  const equipes = [
    { id: 'eq-1', nome: 'Luciana' },
    { id: 'eq-2', nome: 'Matheus' },
    { id: 'eq-3', nome: 'Parada' },
  ];
  const linhas = rankingPixSetor([
    ...feitos(18, { operador_id: 'maria', operador_nome: 'Maria' }),
    ...feitos(4,  { operador_id: 'joao',  operador_nome: 'Joao' }),
    ...feitos(10, { operador_id: 'ana',   operador_nome: 'Ana' }),
    ...feitos(2,  { operador_id: 'bia',   operador_nome: 'Bia' }),
  ], { 'setor-A': 0.25 }, '2026-07');
  const equipeDe = { maria: 'eq-1', joao: 'eq-1', ana: 'eq-2', bia: null };

  it('soma os operadores de cada equipe e fecha com o setor', () => {
    const r = rankingPixPorEquipe(linhas, equipeDe, equipes);
    const luciana = r.find(e => e.equipeId === 'eq-1')!;
    expect(luciana.acordos).toBe(22);
    expect(luciana.operadores).toBe(2);
    expect(luciana.mediaAcordos).toBe(11);
    expect(luciana.noRequisito).toBe(1);
    expect(r.reduce((s, e) => s + e.acordos, 0)).toBe(34);
  });

  it('equipe parada entra zerada; sem equipe vai para o fim', () => {
    const r = rankingPixPorEquipe(linhas, equipeDe, equipes);
    expect(r.map(e => e.nome)).toEqual(['Luciana', 'Matheus', 'Parada', 'Sem equipe']);
    expect(r[2].acordos).toBe(0);
    expect(r[3].equipeId).toBeNull();
  });

  it('sem equipe some quando ninguém está fora de equipe', () => {
    const r = rankingPixPorEquipe(linhas, { ...equipeDe, bia: 'eq-3' }, equipes);
    expect(r.some(e => e.equipeId === null)).toBe(false);
  });

  it('ordena pela média por operador', () => {
    const r = rankingPixPorEquipe(linhas, equipeDe, equipes, {}, 'media');
    // Luciana 22/2 = 11; Matheus 10/1 = 10.
    expect(r[0].nome).toBe('Luciana');
    const so = rankingPixPorEquipe(linhas, { ...equipeDe, maria: 'eq-3' }, equipes, {}, 'media');
    // Parada agora tem só a Maria (18), à frente de Matheus (10) e Luciana (4).
    expect(so.map(e => e.nome).slice(0, 3)).toEqual(['Parada', 'Matheus', 'Luciana']);
  });

  it('ordena pela % da meta; equipe sem meta fica atrás', () => {
    const metas = {
      'eq-2': { pct: 120, metaBatida: true },
      'eq-1': { pct: 80,  metaBatida: false },
    };
    const r = rankingPixPorEquipe(linhas, equipeDe, equipes, metas, 'meta');
    expect(r.map(e => e.nome)).toEqual(['Matheus', 'Luciana', 'Parada', 'Sem equipe']);
    expect(r[0].metaBatida).toBe(true);
    expect(r[2].pctMeta).toBeNull();
  });
});
