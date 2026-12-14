/**
 * calcularDesafio.test.ts
 *
 * O motor de gincanas, sem banco.
 *
 * Os casos aqui são os do pedido: a conta individual, o ranking por critério, a
 * ultrapassagem, a disputa entre equipes, o desafio que atravessa a virada do
 * mês e — o mais importante — a prova de que trocar de campanha é trocar de
 * CONFIGURAÇÃO, não de código.
 */
import { describe, it, expect } from 'vitest';
import {
  calcularDesafio, diasRestantes, faltaParaMeta, participaDaCampanha,
  progressoDaMeta, situacaoDoPeriodo, somarPorOperador, chaveDeLogin,
} from './calcularDesafio';
import type {
  Desafio, LinhaDesafio, PessoaDesafio, RegraDesafio, VisualDesafio,
} from './types';

/**
 * Sobrescrita parcial do desafio.
 *
 * `regra` e `visual` entram como fragmentos: um teste que só quer trocar o
 * critério nao deveria ter de repetir os outros sete campos da regra.
 */
type OverDesafio = Partial<Omit<Desafio, 'regra' | 'visual'>> & {
  regra?: Partial<RegraDesafio>;
  visual?: Partial<VisualDesafio>;
};

// ── Fixtures ────────────────────────────────────────────────────────────────

function pessoa(over: Partial<PessoaDesafio> & { id: string; nome: string }): PessoaDesafio {
  return {
    usuario: over.nome.toLowerCase(),
    fotoUrl: null,
    equipeId: 'eq1',
    equipeNome: 'PLAY 1',
    equipesLideradas: [],
    setorId: 'setorA',
    situacao: 'ativo',
    setores: ['setorA'],
    equipes: ['eq1'],
    perfil: 'operador',
    convidado: false,
    empresaId: 'emp1',
    ...over,
  };
}

function linha(operadorId: string, total: number, qtd = 1, setorId = 'setorA'): LinhaDesafio {
  return { operador_id: operadorId, setor_id: setorId, total, total_ho: 0, qtd };
}

function desafio(over: OverDesafio = {}): Desafio {
  return {
    id: 'd1',
    empresaId: 'emp1',
    empresas: [],
    nome: 'Campanha',
    descricao: null,
    premio: null,
    dataInicio: '2026-08-21',
    dataFim: '2026-08-28',
    tipo: 'bater_meta',
    setorId: null,
    status: 'ativo',
    midiaUrl: null,
    midiaCaminho: null,
    arteUrl: null,
    arteCaminho: null,
    visibilidade: 'alcance',
    criadoPor: null,
    criadoPorNome: null,
    criadoEm: '',
    atualizadoEm: '',
    ...over,
    regra: {
      versao: 1,
      metrica: 'valor_recebido',
      modo: ['individual', 'equipe'],
      criterioRanking: 'menor_falta',
      escopoDisputa: 'empresa',
      premiacao: 'melhor_colocado',
      metaIndividual: 20000,
      metasPorOperador: {},
      metaEquipe: 80000,
      metaColetiva: null,
      participantes: {
        setores: [], equipes: [], operadores: [], cargos: [], excluidos: [],
        convidados: [],
      },
      premios: [],
      condicaoPremio: null,
      fonteResultado: 'proprio',
      fonteMeta: 'individual',
      agregacaoLider: 'equipe_unica',
      ...(over.regra ?? {}),
    },
    visual: {
      tema: 'padrao', icone: 'trophy', mostrarFotos: true,
      animarUltrapassagem: true, comemorarMeta: true,
      acento: null, midiaNoCard: true, fixarNoMenu: true,
      ajusteMidia: 'cobrir', ajusteArte: 'conter',
      ...(over.visual ?? {}),
    },
  };
}

// ── Peças ───────────────────────────────────────────────────────────────────

describe('faltaParaMeta e progressoDaMeta', () => {
  it('falta é MAX(meta - recebido, 0)', () => {
    expect(faltaParaMeta(17_420, 20_000)).toBe(2_580);
    expect(faltaParaMeta(20_184, 20_000)).toBe(0);
  });

  it('sem meta não falta nada e o progresso é zero', () => {
    expect(faltaParaMeta(5_000, null)).toBe(0);
    expect(progressoDaMeta(5_000, null)).toBe(0);
    expect(progressoDaMeta(5_000, 0)).toBe(0);
  });

  it('passar de 100% é resultado, não erro', () => {
    expect(progressoDaMeta(17_420, 20_000)).toBeCloseTo(87.1, 1);
    expect(progressoDaMeta(24_000, 20_000)).toBe(120);
  });
});

describe('somarPorOperador', () => {
  it('junta as linhas do mesmo operador vindas de setores diferentes', () => {
    const somas = somarPorOperador([
      linha('a', 1_000, 2, 'setorA'),
      linha('a', 500, 1, 'setorB'),
      linha('b', 300, 1),
    ]);
    expect(somas.get('a')).toEqual({ total: 1_500, qtd: 3 });
    expect(somas.get('b')).toEqual({ total: 300, qtd: 1 });
  });
});

describe('participaDaCampanha', () => {
  const p = pessoa({ id: 'a', nome: 'Ana', setores: ['setorA'], equipes: ['eq1'] });

  it('lista vazia significa SEM recorte, não «ninguém»', () => {
    expect(participaDaCampanha(p, desafio())).toBe(true);
  });

  it('campanha de líderes: quem não lidera equipe nenhuma fica fora (06/10/2026)', () => {
    const lideres = desafio({ regra: { fonteResultado: 'equipe_liderada', agregacaoLider: 'media_das_equipes' } });
    const semEquipe = pessoa({ id: 'l1', nome: 'Laysa', perfil: 'lider', equipeId: null, equipes: [], equipesLideradas: [] });
    const comEquipe = pessoa({ id: 'l2', nome: 'Elis', perfil: 'lider', equipeId: null, equipes: [], equipesLideradas: ['eq9'] });
    expect(participaDaCampanha(semEquipe, lideres)).toBe(false);
    expect(participaDaCampanha(comEquipe, lideres)).toBe(true);
    // Campanha de operação não muda: ninguém ali precisa liderar nada.
    expect(participaDaCampanha(semEquipe, desafio())).toBe(true);
  });

  it('respeita o recorte por setor, equipe e operador', () => {
    expect(participaDaCampanha(p, desafio({
      regra: { participantes: { setores: ['setorB'], equipes: [], operadores: [] } },
    }))).toBe(false);

    expect(participaDaCampanha(p, desafio({
      regra: { participantes: { setores: [], equipes: ['eq1'], operadores: [] } },
    }))).toBe(true);

    expect(participaDaCampanha(p, desafio({
      regra: { participantes: { setores: [], equipes: [], operadores: ['outro'] } },
    }))).toBe(false);
  });

  it('conta o setor em que a pessoa é clone, não só o do cadastro', () => {
    const clonada = pessoa({ id: 'c', nome: 'Cleber', setores: ['setorA', 'digital'] });
    expect(participaDaCampanha(clonada, desafio({
      regra: { participantes: { setores: ['digital'], equipes: [], operadores: [] } },
    }))).toBe(true);
  });
});

// ── O cálculo ───────────────────────────────────────────────────────────────

describe('calcularDesafio — individual', () => {
  const participantes = [
    pessoa({ id: 'a', nome: 'Ana' }),
    pessoa({ id: 'b', nome: 'Bruno' }),
    pessoa({ id: 'k', nome: 'Kauan' }),
  ];

  it('calcula recebido, falta, progresso e posição', () => {
    const r = calcularDesafio({
      desafio: desafio(),
      dados: {
        participantes,
        linhas: [linha('a', 19_000, 5), linha('k', 17_420, 4), linha('b', 12_000, 3)],
      },
    });

    expect(r.individual.map(i => i.pessoa.nome)).toEqual(['Ana', 'Kauan', 'Bruno']);
    const kauan = r.individual[1];
    expect(kauan.posicao).toBe(2);
    expect(kauan.recebido).toBe(17_420);
    expect(kauan.falta).toBe(2_580);
    expect(kauan.progresso).toBeCloseTo(87.1, 1);
    // A distância é em dinheiro, para quem está imediatamente acima.
    expect(kauan.paraUltrapassar).toBe(1_580);
    expect(kauan.nomeAcima).toBe('Ana');
    expect(r.individual[0].paraUltrapassar).toBeNull();
  });

  it('participante sem nenhuma linha entra zerado, não some', () => {
    const r = calcularDesafio({
      desafio: desafio(),
      dados: { participantes, linhas: [linha('a', 1_000)] },
    });
    expect(r.totalParticipantes).toBe(3);
    expect(r.individual.find(i => i.pessoa.id === 'b')?.recebido).toBe(0);
  });

  it('férias e desligamento somem do ranking', () => {
    const r = calcularDesafio({
      desafio: desafio(),
      dados: { participantes, linhas: [linha('a', 1_000)] },
      ocultos: new Set(['b']),
    });
    expect(r.individual.map(i => i.pessoa.id)).not.toContain('b');
    expect(r.totalParticipantes).toBe(2);
  });

  it('bater a meta é marcado, e passar dela não é erro', () => {
    const r = calcularDesafio({
      desafio: desafio(),
      dados: { participantes, linhas: [linha('a', 24_000)] },
    });
    const ana = r.individual.find(i => i.pessoa.id === 'a')!;
    expect(ana.bateuMeta).toBe(true);
    expect(ana.falta).toBe(0);
    expect(ana.progresso).toBe(120);
  });
});

describe('calcularDesafio — critério do ranking', () => {
  const participantes = [
    pessoa({ id: 'a', nome: 'Ana' }),
    pessoa({ id: 'b', nome: 'Bruno' }),
  ];
  const linhas = [linha('a', 10_000), linha('b', 9_500)];

  it('«maior recebido» ordena pelo valor', () => {
    const r = calcularDesafio({
      desafio: desafio({ regra: { criterioRanking: 'maior_recebido' } }),
      dados: { participantes, linhas },
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['a', 'b']);
  });

  it('«maior percentual» concorda com o valor quando a meta é a mesma', () => {
    const r = calcularDesafio({
      desafio: desafio({ regra: { criterioRanking: 'maior_percentual' } }),
      dados: { participantes, linhas },
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['a', 'b']);
  });

  it('sem meta, «menor falta» não trava tudo em zero — cai no valor', () => {
    const r = calcularDesafio({
      desafio: desafio({
        regra: { criterioRanking: 'menor_falta', metaIndividual: null },
      }),
      dados: { participantes, linhas },
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['a', 'b']);
  });

  it('empate é desfeito pelo nome, para a ordem não oscilar entre leituras', () => {
    const r1 = calcularDesafio({
      desafio: desafio(),
      dados: { participantes, linhas: [linha('a', 5_000), linha('b', 5_000)] },
    });
    const r2 = calcularDesafio({
      desafio: desafio(),
      dados: { participantes: [...participantes].reverse(), linhas: [linha('b', 5_000), linha('a', 5_000)] },
    });
    expect(r1.individual.map(i => i.pessoa.id)).toEqual(r2.individual.map(i => i.pessoa.id));
  });
});

describe('calcularDesafio — a ultrapassagem', () => {
  it('B passa A quando o recebimento de B cresce', () => {
    const participantes = [pessoa({ id: 'a', nome: 'Ana' }), pessoa({ id: 'b', nome: 'Bruno' })];

    const antes = calcularDesafio({
      desafio: desafio(),
      dados: { participantes, linhas: [linha('a', 10_000), linha('b', 9_500)] },
    });
    expect(antes.individual.map(i => i.pessoa.id)).toEqual(['a', 'b']);
    expect(antes.individual[1].paraUltrapassar).toBe(500);

    const depois = calcularDesafio({
      desafio: desafio(),
      dados: { participantes, linhas: [linha('a', 10_000), linha('b', 10_500)] },
    });
    expect(depois.individual.map(i => i.pessoa.id)).toEqual(['b', 'a']);
    expect(depois.individual[0].posicao).toBe(1);
    expect(depois.individual[1].paraUltrapassar).toBe(500);
  });
});

describe('calcularDesafio — equipes', () => {
  const participantes = [
    pessoa({ id: 'a', nome: 'Ana',    equipeId: 'eq1', equipeNome: 'PLAY 1' }),
    pessoa({ id: 'b', nome: 'Bruno',  equipeId: 'eq1', equipeNome: 'PLAY 1' }),
    pessoa({ id: 'c', nome: 'Carla',  equipeId: 'eq2', equipeNome: 'PLAY 2' }),
  ];

  it('consolida por equipe do cadastro e ordena pelo mesmo critério', () => {
    const r = calcularDesafio({
      desafio: desafio(),
      dados: {
        participantes,
        linhas: [linha('a', 40_000), linha('b', 32_450), linha('c', 50_000)],
      },
    });

    expect(r.equipes.map(e => e.equipeNome)).toEqual(['PLAY 1', 'PLAY 2']);
    const play1 = r.equipes[0];
    expect(play1.recebido).toBe(72_450);
    expect(play1.falta).toBe(7_550);
    expect(play1.integrantes.map(i => i.pessoa.id)).toEqual(['a', 'b']);
    expect(r.equipes[1].paraUltrapassar).toBe(22_450);
  });

  it('a mesma pessoa entra numa equipe só, mesmo sendo clone de outra', () => {
    const clonada = pessoa({
      id: 'd', nome: 'Diego', equipeId: 'eq1', equipeNome: 'PLAY 1',
      equipes: ['eq1', 'eq2'],
    });
    const r = calcularDesafio({
      desafio: desafio(),
      dados: { participantes: [clonada], linhas: [linha('d', 1_000)] },
    });
    expect(r.equipes).toHaveLength(1);
    expect(r.totalRecebido).toBe(1_000);
  });

  it('quem não tem equipe cai num card «Sem equipe» em vez de sumir', () => {
    const solto = pessoa({ id: 'e', nome: 'Eva', equipeId: null, equipeNome: 'Sem equipe' });
    const r = calcularDesafio({
      desafio: desafio(),
      dados: { participantes: [solto], linhas: [linha('e', 2_000)] },
    });
    expect(r.equipes[0].equipeNome).toBe('Sem equipe');
  });
});

describe('calcularDesafio — filtro de setor da tela', () => {
  it('recorta os participantes pelo setor escolhido', () => {
    const r = calcularDesafio({
      desafio: desafio(),
      dados: {
        participantes: [
          pessoa({ id: 'a', nome: 'Ana',   setores: ['setorA'] }),
          pessoa({ id: 'z', nome: 'Zeca',  setores: ['setorB'] }),
        ],
        linhas: [linha('a', 1_000), linha('z', 9_000)],
      },
      filtroSetorId: 'setorA',
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['a']);
    expect(r.totalRecebido).toBe(1_000);
  });
});

describe('calcularDesafio — meta coletiva', () => {
  it('soma a operação inteira contra a meta única', () => {
    const r = calcularDesafio({
      desafio: desafio({
        tipo: 'meta_coletiva',
        regra: {
          criterioRanking: 'maior_recebido', metaIndividual: null,
          metaEquipe: null, metaColetiva: 100_000,
        },
      }),
      dados: {
        participantes: [pessoa({ id: 'a', nome: 'Ana' }), pessoa({ id: 'b', nome: 'Bruno' })],
        linhas: [linha('a', 40_000), linha('b', 35_000)],
      },
    });
    expect(r.totalRecebido).toBe(75_000);
    expect(r.faltaColetiva).toBe(25_000);
    expect(r.progressoColetivo).toBe(75);
  });
});

describe('calcularDesafio — trocar de campanha é trocar de configuração', () => {
  /*
   * O teste que o pedido §45 descreve: outra campanha, com outro nome, outras
   * datas, outra meta, outro critério e outro tema — e NENHUMA linha de código
   * diferente para calculá-la.
   */
  it('a mesma função atende uma campanha completamente diferente', () => {
    const corrida = desafio({
      id: 'd2',
      nome: 'Corrida dos 30K',
      dataInicio: '2026-09-01',
      dataFim: '2026-09-30',
      tipo: 'corrida',
      visual: { tema: 'corrida' },
      regra: {
        criterioRanking: 'maior_recebido',
        metaIndividual: 30_000,
        metaEquipe: null,
        modo: ['individual'],
      },
    });

    const r = calcularDesafio({
      desafio: corrida,
      dados: {
        participantes: [pessoa({ id: 'a', nome: 'Ana' }), pessoa({ id: 'b', nome: 'Bruno' })],
        linhas: [linha('a', 12_000), linha('b', 31_000)],
      },
    });

    expect(r.individual[0].pessoa.id).toBe('b');
    expect(r.individual[0].bateuMeta).toBe(true);
    expect(r.individual[1].falta).toBe(18_000);
  });
});

// ── Período ─────────────────────────────────────────────────────────────────

describe('situacaoDoPeriodo e diasRestantes', () => {
  it('compara ISO como texto — sem fuso para andar um dia', () => {
    const d = { dataInicio: '2026-08-21', dataFim: '2026-08-28' };
    expect(situacaoDoPeriodo(d, '2026-08-20')).toBe('antes');
    expect(situacaoDoPeriodo(d, '2026-08-21')).toBe('durante');
    expect(situacaoDoPeriodo(d, '2026-08-28')).toBe('durante');
    expect(situacaoDoPeriodo(d, '2026-08-29')).toBe('depois');
  });

  it('funciona igual numa campanha que atravessa a virada do mês', () => {
    const d = { dataInicio: '2026-08-27', dataFim: '2026-09-05' };
    expect(situacaoDoPeriodo(d, '2026-08-31')).toBe('durante');
    expect(situacaoDoPeriodo(d, '2026-09-01')).toBe('durante');
    expect(situacaoDoPeriodo(d, '2026-09-06')).toBe('depois');
    expect(diasRestantes('2026-09-05', '2026-08-31')).toBe(5);
  });

  it('o último dia mostra zero, não um número negativo', () => {
    expect(diasRestantes('2026-08-28', '2026-08-28')).toBe(0);
    expect(diasRestantes('2026-08-28', '2026-09-10')).toBe(0);
  });
});

// ── Meta por operador, disputa por setor e regra do prêmio ──────────────────

describe('calcularDesafio — meta por operador', () => {
  const participantes = [
    pessoa({ id: 'k', nome: 'Kauan',  usuario: 'kauan_teixeira' }),
    pessoa({ id: 't', nome: 'Thiago', usuario: 'THIAGO_ALVES' }),
  ];

  const comMetas = desafio({
    regra: {
      criterioRanking: 'maior_percentual',
      premiacao: 'todos_que_batem',
      metaIndividual: null,
      metaEquipe: null,
      metasPorOperador: { kauan_teixeira: 40857.14, thiago_alves: 15714.29 },
    },
  });

  it('usa a meta da pessoa, achando pelo login como a planilha manda', () => {
    const r = calcularDesafio({
      desafio: comMetas,
      dados: { participantes, linhas: [linha('k', 20_000), linha('t', 15_714.29)] },
    });
    expect(r.individual.find(i => i.pessoa.id === 'k')?.meta).toBeCloseTo(40857.14, 2);
    expect(r.individual.find(i => i.pessoa.id === 't')?.meta).toBeCloseTo(15714.29, 2);
  });

  it('login com caixa alta e sujeira ainda casa com a meta', () => {
    const sujo = pessoa({ id: 'd', nome: 'Debora', usuario: 'debora_portela  |' });
    const r = calcularDesafio({
      desafio: desafio({
        regra: { metaIndividual: null, metasPorOperador: { debora_portela: 9428.57 } },
      }),
      dados: { participantes: [sujo], linhas: [linha('d', 1_000)] },
    });
    expect(r.individual[0].meta).toBeCloseTo(9428.57, 2);
  });

  it('a chave por id do perfil tem prioridade sobre o login', () => {
    const r = calcularDesafio({
      desafio: desafio({
        regra: { metaIndividual: null, metasPorOperador: { k: 1_000, kauan_teixeira: 40_857 } },
      }),
      dados: { participantes, linhas: [] },
    });
    expect(r.individual.find(i => i.pessoa.id === 'k')?.meta).toBe(1_000);
  });

  it('mapa preenchido É a convocação: quem não está nele fica fora', () => {
    const forasteiro = pessoa({ id: 'x', nome: 'Xavier', usuario: 'xavier' });
    const r = calcularDesafio({
      desafio: comMetas,
      dados: {
        participantes: [...participantes, forasteiro],
        linhas: [linha('x', 90_000)],
      },
    });
    expect(r.individual.map(i => i.pessoa.id)).not.toContain('x');
    expect(r.totalParticipantes).toBe(2);
    // E o recebimento de quem não disputa não infla o total da campanha.
    expect(r.totalRecebido).toBe(0);
  });

  it('quem tem meta menor pode liderar recebendo menos — é o percentual que ordena', () => {
    const r = calcularDesafio({
      desafio: comMetas,
      // Thiago bate a dele; Kauan recebe mais em dinheiro e fica em 49%.
      dados: { participantes, linhas: [linha('k', 20_000), linha('t', 15_800)] },
    });
    expect(r.individual[0].pessoa.id).toBe('t');
    expect(r.individual[0].bateuMeta).toBe(true);
    expect(r.individual[1].pessoa.id).toBe('k');
    expect(r.individual[1].bateuMeta).toBe(false);
  });

  it('a distância para ultrapassar é o dinheiro que ESTE participante precisa', () => {
    const r = calcularDesafio({
      desafio: comMetas,
      dados: { participantes, linhas: [linha('k', 20_000), linha('t', 15_800)] },
    });
    // Thiago está em 100,54%; Kauan precisa de 100,54% da meta DELE.
    const kauan = r.individual[1];
    const alvo = (r.individual[0].progresso / 100) * 40857.14;
    expect(kauan.paraUltrapassar).toBeCloseTo(alvo - 20_000, 2);
  });

  it('meta de equipe não fixada vira a soma das metas dos integrantes', () => {
    const r = calcularDesafio({
      desafio: comMetas,
      dados: { participantes, linhas: [linha('k', 10_000), linha('t', 5_000)] },
    });
    expect(r.equipes).toHaveLength(1);
    expect(r.equipes[0].meta).toBeCloseTo(40857.14 + 15714.29, 2);
    expect(r.equipes[0].falta).toBeCloseTo(40857.14 + 15714.29 - 15_000, 2);
  });

  it('meta de equipe fixada continua mandando', () => {
    const r = calcularDesafio({
      desafio: desafio({
        regra: {
          metaIndividual: null, metaEquipe: 80_000,
          metasPorOperador: { kauan_teixeira: 40857.14, thiago_alves: 15714.29 },
        },
      }),
      dados: { participantes, linhas: [linha('k', 10_000)] },
    });
    expect(r.equipes[0].meta).toBe(80_000);
  });
});

describe('calcularDesafio — escopo da disputa', () => {
  const participantes = [
    pessoa({ id: 'a', nome: 'Ana',  setores: ['setorA'] }),
    pessoa({ id: 'z', nome: 'Zeca', setores: ['setorB'] }),
  ];
  const linhas = [linha('a', 1_000), linha('z', 9_000)];

  it('«empresa» junta todo mundo num placar só', () => {
    const r = calcularDesafio({
      desafio: desafio({ regra: { escopoDisputa: 'empresa' } }),
      dados: { participantes, linhas },
      setorDoUsuario: 'setorA',
    });
    expect(r.individual).toHaveLength(2);
  });

  it('«setor» recorta pelo setor de quem está olhando', () => {
    const r = calcularDesafio({
      desafio: desafio({ regra: { escopoDisputa: 'setor' } }),
      dados: { participantes, linhas },
      setorDoUsuario: 'setorA',
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['a']);
    expect(r.totalRecebido).toBe(1_000);
  });

  it('o filtro de setor da tela manda sobre o setor de quem olha', () => {
    const r = calcularDesafio({
      desafio: desafio({ regra: { escopoDisputa: 'setor' } }),
      dados: { participantes, linhas },
      setorDoUsuario: 'setorA',
      filtroSetorId: 'setorB',
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['z']);
  });

  it('sem setor conhecido, mostra o placar inteiro em vez de uma tela vazia', () => {
    const r = calcularDesafio({
      desafio: desafio({ regra: { escopoDisputa: 'setor' } }),
      dados: { participantes, linhas },
    });
    expect(r.individual).toHaveLength(2);
  });

  it('conta o setor em que a pessoa é clone', () => {
    const clonada = pessoa({ id: 'c', nome: 'Cleber', setores: ['setorB', 'setorA'] });
    const r = calcularDesafio({
      desafio: desafio({ regra: { escopoDisputa: 'setor' } }),
      dados: { participantes: [clonada], linhas: [linha('c', 500)] },
      setorDoUsuario: 'setorA',
    });
    expect(r.individual).toHaveLength(1);
  });
});

describe('campanha com dono (setorId)', () => {
  const participantes = [
    pessoa({ id: 'a', nome: 'Ana',  setores: ['setorA'] }),
    pessoa({ id: 'z', nome: 'Zeca', setores: ['setorB'] }),
  ];
  const linhas = [linha('a', 1_000), linha('z', 9_000)];

  it('recorta pelo setor dono, sem depender de quem olha', () => {
    const r = calcularDesafio({
      desafio: desafio({ setorId: 'setorA' }),
      dados: { participantes, linhas },
      setorDoUsuario: 'setorB',
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['a']);
  });

  it('o dono vence o filtro de tela — ninguém alarga a campanha de outro setor', () => {
    const r = calcularDesafio({
      desafio: desafio({ setorId: 'setorA' }),
      dados: { participantes, linhas },
      filtroSetorId: 'setorB',
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['a']);
  });

  it('sem dono, nada muda em relação ao comportamento de antes', () => {
    const r = calcularDesafio({
      desafio: desafio({ setorId: null }),
      dados: { participantes, linhas },
    });
    expect(r.individual).toHaveLength(2);
  });
});

describe('chaveDeLogin', () => {
  it('normaliza o que vem da planilha', () => {
    expect(chaveDeLogin('NAYARA_CRUZ')).toBe('nayara_cruz');
    expect(chaveDeLogin('debora_portela  |')).toBe('debora_portela');
    expect(chaveDeLogin(null)).toBe('');
  });
});

// ── Desafios 2.0 ────────────────────────────────────────────────────────────

describe('recorte por cargo', () => {
  const lider    = pessoa({ id: 'l1', nome: 'Lider Um',    perfil: 'lider'    });
  const operador = pessoa({ id: 'o1', nome: 'Operador Um', perfil: 'operador' });

  it('cargo vazio nao recorta nada — a campanha vale para todo mundo', () => {
    const d = desafio();
    expect(participaDaCampanha(lider, d)).toBe(true);
    expect(participaDaCampanha(operador, d)).toBe(true);
  });

  it('marcar «lider» deixa so a lideranca no placar', () => {
    const d = desafio({
      regra: {
        participantes: {
          setores: [], equipes: [], operadores: [], cargos: ['lider'], excluidos: [],
        },
      },
    });
    expect(participaDaCampanha(lider, d)).toBe(true);
    expect(participaDaCampanha(operador, d)).toBe(false);
  });
});

describe('exclusao nominal', () => {
  const p1 = pessoa({ id: 'p1', nome: 'Fulana' });
  const p2 = pessoa({ id: 'p2', nome: 'Beltrano' });

  it('quem esta em `excluidos` sai, mesmo estando no setor da campanha', () => {
    const d = desafio({
      regra: {
        participantes: {
          setores: ['setorA'], equipes: [], operadores: [], cargos: [], excluidos: ['p1'],
        },
      },
    });
    expect(participaDaCampanha(p1, d)).toBe(false);
    expect(participaDaCampanha(p2, d)).toBe(true);
  });

  /*
   * A ordem importa: a exclusao e avaliada ANTES do mapa de metas.
   *
   * Sem isso, uma meta nominal deixada na planilha reviveria quem a gerencia
   * acabou de remover pela tela — e o defeito so apareceria no dia do premio.
   */
  it('a exclusao vence a meta nominal', () => {
    const d = desafio({
      regra: {
        metasPorOperador: { p1: 10_000, p2: 10_000 },
        participantes: {
          setores: [], equipes: [], operadores: [], cargos: [], excluidos: ['p1'],
        },
      },
    });
    expect(participaDaCampanha(p1, d)).toBe(false);
    expect(participaDaCampanha(p2, d)).toBe(true);
  });
});

describe('resultado vindo da equipe liderada', () => {
  /*
   * O caso do pedido: cinco setores, so os lideres disputam, e o numero de
   * cada lider e o total da equipe dele. O lider nao tabula — pelo caminho
   * `proprio` ele entraria zerado num ranking que deveria liderar.
   */
  const lider1 = pessoa({
    id: 'l1', nome: 'Lider A', perfil: 'lider', equipeId: 'eq1', equipes: ['eq1'],
  });
  const lider2 = pessoa({
    id: 'l2', nome: 'Lider B', perfil: 'lider', equipeId: 'eq2', equipes: ['eq2'],
    equipeNome: 'PLAY 2',
  });
  const membro1 = pessoa({ id: 'm1', nome: 'Membro A1', equipeId: 'eq1', equipes: ['eq1'] });
  const membro2 = pessoa({ id: 'm2', nome: 'Membro A2', equipeId: 'eq1', equipes: ['eq1'] });
  const membro3 = pessoa({
    id: 'm3', nome: 'Membro B1', equipeId: 'eq2', equipes: ['eq2'], equipeNome: 'PLAY 2',
  });

  const participantes = [lider1, lider2, membro1, membro2, membro3];
  const linhas = [
    linha('m1', 30_000), linha('m2', 20_000),  // equipe 1 = 50.000
    linha('m3', 70_000),                        // equipe 2 = 70.000
  ];

  const campanhaDeLideres = desafio({
    regra: {
      criterioRanking: 'maior_recebido',
      metaIndividual: null,
      metaEquipe: null,
      fonteResultado: 'equipe_liderada',
      participantes: {
        setores: [], equipes: [], operadores: [], cargos: ['lider'], excluidos: [],
      },
      premios: [
        { posicao: 1, premio: 'Tablet' },
        { posicao: 2, premio: 'Rodizio + acompanhante' },
      ],
    },
  });

  it('cada lider recebe o total da equipe dele, e so os lideres disputam', () => {
    const r = calcularDesafio({
      desafio: campanhaDeLideres,
      dados: { participantes, linhas },
    });

    expect(r.individual.map(i => i.pessoa.id)).toEqual(['l2', 'l1']);
    expect(r.individual[0].recebido).toBe(70_000);
    expect(r.individual[1].recebido).toBe(50_000);
    expect(r.totalParticipantes).toBe(2);
  });

  it('`proprio` deixaria os dois lideres zerados — e por isso o modo existe', () => {
    const r = calcularDesafio({
      desafio: desafio({
        regra: {
          ...campanhaDeLideres.regra,
          fonteResultado: 'proprio',
        },
      }),
      dados: { participantes, linhas },
    });

    expect(r.individual.every(i => i.recebido === 0)).toBe(true);
  });

  it('lider sem equipe nenhuma fica fora do placar, e nao com o total de ninguem', () => {
    // Era «entra zerado»; desde 06/10/2026 nem entra — só volta quando é posto
    // numa equipe pela tela de Equipes.
    const solto = pessoa({
      id: 'l3', nome: 'Lider Sem Equipe', perfil: 'lider',
      equipeId: null, equipes: [],
    });
    const r = calcularDesafio({
      desafio: campanhaDeLideres,
      dados: { participantes: [...participantes, solto], linhas },
    });
    expect(r.individual.find(i => i.pessoa.id === 'l3')).toBeUndefined();
  });
});

describe('meta vinda da equipe', () => {
  /*
   * A outra metade da disputa entre lideres.
   *
   * `equipe_liderada` ja fazia o RECEBIMENTO do lider ser o da equipe, mas a
   * meta dele continuava sendo a de uma pessoa: equipe com 50.000 contra meta
   * de 20.000 dava 250%, e o ranking por falta ou por percentual comparava
   * equipes de tamanhos diferentes com reguas diferentes.
   */
  const lider1 = pessoa({
    id: 'l1', nome: 'Lider A', perfil: 'lider', equipeId: 'eq1', equipes: ['eq1'],
  });
  const lider2 = pessoa({
    id: 'l2', nome: 'Lider B', perfil: 'lider', equipeId: 'eq2', equipes: ['eq2'],
    equipeNome: 'PLAY 2',
  });
  const membro1 = pessoa({ id: 'm1', nome: 'Membro A1', equipeId: 'eq1', equipes: ['eq1'] });
  const membro2 = pessoa({
    id: 'm2', nome: 'Membro B1', equipeId: 'eq2', equipes: ['eq2'], equipeNome: 'PLAY 2',
  });

  const participantes = [lider1, lider2, membro1, membro2];
  const linhas = [
    linha('m1', 30_000),   // equipe 1
    linha('m2', 60_000),   // equipe 2
  ];

  /** 20 dias uteis no mes, 10 corridos: a projecao e METADE da meta. */
  const contextoEquipe = {
    metaPorEquipe: { eq1: 100_000, eq2: 200_000 },
    totalUteis: 20,
    decorridos: 10,
    mes: 8,
    ano: 2026,
  };

  function campanha(fonteMeta: 'meta_equipe' | 'projecao_equipe') {
    return desafio({
      regra: {
        criterioRanking: 'maior_percentual',
        metaIndividual: 20_000,       // fica para tras de proposito
        metaEquipe: null,
        fonteResultado: 'equipe_liderada',
        fonteMeta,
        participantes: {
          setores: [], equipes: [], operadores: [], cargos: ['lider'], excluidos: [],
          convidados: [],
        },
      },
    });
  }

  it('`meta_equipe` usa a meta MENSAL da equipe, e nao a meta individual', () => {
    const r = calcularDesafio({
      desafio: campanha('meta_equipe'),
      dados: { participantes, linhas },
      contextoEquipe,
    });

    const a = r.individual.find(i => i.pessoa.id === 'l1');
    const b = r.individual.find(i => i.pessoa.id === 'l2');
    expect(a?.meta).toBe(100_000);
    expect(b?.meta).toBe(200_000);
    // 30.000/100.000 e 60.000/200.000 — a meta individual de 20.000 nao entrou.
    expect(a?.progresso).toBeCloseTo(30, 5);
    expect(b?.progresso).toBeCloseTo(30, 5);
  });

  it('`projecao_equipe` cobra so a parte do mes que ja correu', () => {
    const r = calcularDesafio({
      desafio: campanha('projecao_equipe'),
      dados: { participantes, linhas },
      contextoEquipe,
    });

    // Metade dos dias uteis corridos = metade da meta como alvo de hoje.
    expect(r.individual.find(i => i.pessoa.id === 'l1')?.meta).toBeCloseTo(50_000, 5);
    expect(r.individual.find(i => i.pessoa.id === 'l2')?.meta).toBeCloseTo(100_000, 5);
  });

  it('a projecao empata quem esta no mesmo ritmo, com equipes de tamanhos diferentes', () => {
    const r = calcularDesafio({
      desafio: campanha('projecao_equipe'),
      dados: { participantes, linhas },
      contextoEquipe,
    });
    // 30.000/50.000 e 60.000/100.000 — os dois a 60% do ritmo.
    expect(r.individual[0].progresso).toBeCloseTo(60, 5);
    expect(r.individual[1].progresso).toBeCloseTo(60, 5);
  });

  it('num mes ja fechado a projecao vira a meta cheia', () => {
    // `diasUteisDecorridos` num mes passado devolve o mes inteiro.
    const r = calcularDesafio({
      desafio: campanha('projecao_equipe'),
      dados: { participantes, linhas },
      contextoEquipe: { ...contextoEquipe, decorridos: 20 },
    });
    expect(r.individual.find(i => i.pessoa.id === 'l1')?.meta).toBeCloseTo(100_000, 5);
  });

  it('equipe sem meta no mes fica SEM meta — e nao com meta zero', () => {
    const r = calcularDesafio({
      desafio: campanha('meta_equipe'),
      dados: { participantes, linhas },
      contextoEquipe: { ...contextoEquipe, metaPorEquipe: { eq1: 100_000 } },
    });
    const b = r.individual.find(i => i.pessoa.id === 'l2');
    expect(b?.meta).toBeNull();
    // Sem meta nao ha meta batida: um zero aqui anunciaria conquista.
    expect(b?.bateuMeta).toBe(false);
    expect(b?.falta).toBe(0);
  });

  it('sem o contexto carregado ninguem ganha meta inventada', () => {
    const r = calcularDesafio({
      desafio: campanha('meta_equipe'),
      dados: { participantes, linhas },
    });
    expect(r.individual.every(i => i.meta === null)).toBe(true);
    expect(r.individual.every(i => i.bateuMeta === false)).toBe(true);
  });

  it('o mapa de metas deixa de ser convocacao quando a meta vem da equipe', () => {
    /*
     * Nenhum lider tem meta individual. Se o mapa continuasse valendo como
     * convocacao, ele esvaziaria justamente o ranking de lideres que o modo
     * existe para montar.
     */
    const comMapa = desafio({
      regra: {
        ...campanha('meta_equipe').regra,
        metasPorOperador: { m1: 5_000 },
      },
    });
    const r = calcularDesafio({
      desafio: comMapa,
      dados: { participantes, linhas },
      contextoEquipe,
    });
    expect(r.individual.map(i => i.pessoa.id).sort()).toEqual(['l1', 'l2']);
  });

  it('com meta individual o mapa volta a convocar, como sempre convocou', () => {
    const r = calcularDesafio({
      desafio: desafio({
        regra: {
          fonteResultado: 'equipe_liderada',
          fonteMeta: 'individual',
          metasPorOperador: { l1: 40_000 },
          participantes: {
            setores: [], equipes: [], operadores: [], cargos: ['lider'], excluidos: [],
            convidados: [],
          },
        },
      }),
      dados: { participantes, linhas },
      contextoEquipe,
    });
    expect(r.individual.map(i => i.pessoa.id)).toEqual(['l1']);
    expect(r.individual[0].meta).toBe(40_000);
  });

  it('campanha gravada antes deste campo continua na meta individual', () => {
    /*
     * `fonteMeta` ausente e o caso de toda campanha anterior — e tambem o da
     * pre-visualizacao montada em memoria. `!== 'individual'` daria verdadeiro
     * para `undefined` e mandaria todas elas para o caminho da equipe.
     */
    const antiga = desafio({ regra: { metaIndividual: 20_000 } });
    delete (antiga.regra as Partial<RegraDesafio>).fonteMeta;

    const r = calcularDesafio({
      desafio: antiga,
      dados: { participantes: [membro1], linhas: [linha('m1', 30_000)] },
      contextoEquipe,
    });
    expect(r.individual[0].meta).toBe(20_000);
  });
});

describe('listas ausentes na regra', () => {
  /*
   * A campanha montada em memoria — previa da tela de configuracao, fixture de
   * teste — pode nao ter as listas novas. Uma chave nova no tipo nao pode
   * derrubar o ranking de quem ainda nao a tem.
   */
  it('participantes sem `cargos`/`excluidos` nao quebram o calculo', () => {
    const d = desafio();
    (d.regra.participantes as Record<string, unknown>).cargos = undefined;
    (d.regra.participantes as Record<string, unknown>).excluidos = undefined;

    expect(() => participaDaCampanha(pessoa({ id: 'p1', nome: 'Fulana' }), d)).not.toThrow();
    expect(participaDaCampanha(pessoa({ id: 'p1', nome: 'Fulana' }), d)).toBe(true);
  });
});

describe('convidado de teste', () => {
  /*
   * O super admin nao tem setor de operacao, nao esta em equipe nenhuma e o
   * cargo dele nunca casa com o recorte. Se passasse pelas mesmas peneiras,
   * seria convidado e deixado de fora no passo seguinte.
   */
  const admin = pessoa({
    id: 'sa1', nome: 'Super Admin', perfil: 'super_admin',
    equipeId: null, equipes: [], setorId: null, setores: [],
    convidado: true,
  });

  const campanhaDeSetor = (convidados: string[]) => desafio({
    regra: {
      participantes: {
        setores: ['setorA'], equipes: [], operadores: [],
        cargos: ['lider'], excluidos: [], convidados,
      },
    },
  });

  it('sem convite, o super admin fica de fora do recorte', () => {
    expect(participaDaCampanha(admin, campanhaDeSetor([]))).toBe(false);
  });

  it('convidado, entra por cima de setor, equipe e cargo', () => {
    expect(participaDaCampanha(admin, campanhaDeSetor(['sa1']))).toBe(true);
  });

  it('entra mesmo com o mapa de metas preenchido — ele nunca teria meta', () => {
    const d = desafio({
      regra: {
        metasPorOperador: { outro: 10_000 },
        participantes: {
          setores: [], equipes: [], operadores: [], cargos: [],
          excluidos: [], convidados: ['sa1'],
        },
      },
    });
    expect(participaDaCampanha(admin, d)).toBe(true);
  });

  it('a exclusao vence o convite — quem tira alguem quer que ele saia', () => {
    const d = desafio({
      regra: {
        participantes: {
          setores: [], equipes: [], operadores: [], cargos: [],
          excluidos: ['sa1'], convidados: ['sa1'],
        },
      },
    });
    expect(participaDaCampanha(admin, d)).toBe(false);
  });

  /*
   * O ponto do modo teste: um convidado FECHA a campanha.
   *
   * Conferir a campanha com a operacao inteira no placar nao confere nada —
   * quem se convida quer ver a tela funcionando com ele dentro, e so.
   */
  it('com convidado, so os convidados disputam — a operacao fica de fora', () => {
    const operador = pessoa({ id: 'o1', nome: 'Operadora' });
    const r = calcularDesafio({
      desafio: desafio({
        regra: {
          criterioRanking: 'maior_recebido',
          metaIndividual: null,
          participantes: {
            setores: [], equipes: [], operadores: [], cargos: [],
            excluidos: [], convidados: ['sa1'],
          },
        },
      }),
      dados: {
        participantes: [operador, admin],
        linhas: [linha('o1', 5_000), linha('sa1', 9_000)],
      },
    });

    expect(r.individual.map(i => i.pessoa.id)).toEqual(['sa1']);
    expect(r.totalParticipantes).toBe(1);
  });

  it('o recorte nao vale em modo teste — mas continua gravado', () => {
    const doSetor = pessoa({ id: 'o1', nome: 'Operadora' });
    const d = desafio({
      regra: {
        metaIndividual: null,
        participantes: {
          setores: ['setorA'], equipes: [], operadores: [],
          cargos: [], excluidos: [], convidados: ['sa1'],
        },
      },
    });

    // A pessoa casa com o recorte e mesmo assim fica de fora.
    expect(participaDaCampanha(doSetor, d)).toBe(false);
    expect(participaDaCampanha(admin, d)).toBe(true);
    // E o recorte segue na regra, para voltar a valer quando a lista esvaziar.
    expect(d.regra.participantes.setores).toEqual(['setorA']);
  });

  it('esvaziar a lista devolve a campanha ao recorte de sempre', () => {
    const doSetor = pessoa({ id: 'o1', nome: 'Operadora' });
    const d = desafio({
      regra: {
        metaIndividual: null,
        participantes: {
          setores: ['setorA'], equipes: [], operadores: [],
          cargos: [], excluidos: [], convidados: [],
        },
      },
    });
    expect(participaDaCampanha(doSetor, d)).toBe(true);
    expect(participaDaCampanha(admin, d)).toBe(false);
  });
});

/*
 * O líder de VÁRIAS equipes — o setor montado por clones.
 *
 * Caso real (BookPlay, 04/09/2026): Brunno Piccolo lidera seis equipes. Três
 * são as "reais", cada uma no seu setor — Digital Bruno no Play 4, Digital -
 * Brunno no Play 5, Equipe Digital no Play Mix. As outras três são os espelhos
 * delas no setor DELE, o Marília Digital, formados só por clones das mesmas
 * pessoas e com as mesmas metas.
 *
 * Somar as seis contaria o mesmo dinheiro duas vezes. Somar só as reais tiraria
 * o líder do setor dele. A regra: as equipes que ele lidera DENTRO do setor
 * dele — que a RPC já entrega em `equipesLideradas`.
 *
 * E a nota é a MÉDIA das porcentagens, não a soma sobre a soma: as metas de
 * setembro são 210.000, 50.000 e 40.000, e a maior decidiria sozinha.
 */
describe('líder de várias equipes: média das porcentagens', () => {
  // Espelhos no setor do líder. Ninguém tem `equipeId` neles — as pessoas estão
  // cadastradas no setor de origem e aparecem aqui como CLONES, em `equipes`.
  const bru = pessoa({
    id: 'bru', nome: 'Brunno', perfil: 'lider', setorId: 'digital',
    equipeId: null, equipeNome: 'Sem equipe',
    equipesLideradas: ['esp4', 'esp5', 'espmix'],
    setores: ['digital'], equipes: [],
  });
  // Controle: lidera uma equipe só, no próprio setor.
  const lay = pessoa({
    id: 'lay', nome: 'Layane', perfil: 'lider', setorId: 'play5',
    equipeId: 'eqLay', equipeNome: 'Layane', equipesLideradas: ['eqLay'],
    setores: ['play5'], equipes: ['eqLay'],
  });

  // Os operadores: cadastrados na equipe real, clonados no espelho.
  const p4  = pessoa({ id: 'p4',  nome: 'Do Play 4',   equipeId: 'real4',   equipes: ['real4', 'esp4'] });
  const p5  = pessoa({ id: 'p5',  nome: 'Do Play 5',   equipeId: 'real5',   equipes: ['real5', 'esp5'] });
  const pmx = pessoa({ id: 'pmx', nome: 'Do Play Mix', equipeId: 'realmix', equipes: ['realmix', 'espmix'] });
  const play = pessoa({ id: 'plyA', nome: 'Da Layane', equipeId: 'eqLay',   equipes: ['eqLay'] });

  const participantes = [bru, lay, p4, p5, pmx, play];

  /** 20 dias úteis, 10 corridos: a projeção é METADE da meta. */
  const contextoEquipe = {
    metaPorEquipe: { esp4: 50_000, esp5: 210_000, espmix: 40_000, eqLay: 100_000 },
    totalUteis: 20, decorridos: 10, mes: 9, ano: 2026,
  };

  // Projeções: esp4 = 25.000 · esp5 = 105.000 · espmix = 20.000 · eqLay = 50.000
  const linhas = [
    linha('p4',   25_000),   //  100% da projeção de esp4
    linha('p5',   52_500),   //   50% da projeção de esp5
    linha('pmx',  30_000),   //  150% da projeção de espmix
    linha('plyA', 40_000),   //   80% da projeção de eqLay
  ];

  function campanha(agregacaoLider: 'equipe_unica' | 'media_das_equipes') {
    return desafio({
      regra: {
        criterioRanking: 'maior_percentual',
        metaIndividual: null, metaEquipe: null,
        fonteResultado: 'equipe_liderada',
        fonteMeta: 'projecao_equipe',
        agregacaoLider,
        participantes: {
          setores: [], equipes: [], operadores: [], cargos: ['lider'], excluidos: [],
          convidados: [],
        },
      },
    });
  }

  it('a nota é a média das porcentagens, uma por equipe', () => {
    const r = calcularDesafio({
      desafio: campanha('media_das_equipes'),
      dados: { participantes, linhas },
      contextoEquipe,
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    // (100 + 50 + 150) / 3
    expect(b?.progresso).toBeCloseTo(100, 5);
  });

  it('o recebido e a meta são a SOMA — e por isso não explicam a nota', () => {
    const r = calcularDesafio({
      desafio: campanha('media_das_equipes'),
      dados: { participantes, linhas },
      contextoEquipe,
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    expect(b?.recebido).toBe(107_500);          // 25.000 + 52.500 + 30.000
    expect(b?.meta).toBe(150_000);              // 25.000 + 105.000 + 20.000
    // 107.500 / 150.000 = 71,7% — e a nota é 100%. Os dois estão certos: a
    // nota trata as três equipes como três responsabilidades; o caixa é caixa.
    expect(b?.progresso).not.toBeCloseTo(71.67, 1);
  });

  it('a equipe de maior meta NÃO decide sozinha', () => {
    // Pela soma, esp5 (210.000 de meta) responderia por 70% do resultado e
    // arrastaria a nota para perto dos 50% dela. Pela média, não.
    const r = calcularDesafio({
      desafio: campanha('media_das_equipes'),
      dados: { participantes, linhas },
      contextoEquipe,
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    expect(b.progresso).toBeGreaterThan(90);
  });

  it('quem lidera uma equipe só não muda de resultado', () => {
    const um = calcularDesafio({
      desafio: campanha('equipe_unica'),
      dados: { participantes, linhas }, contextoEquipe,
    }).individual.find(i => i.pessoa.id === 'lay');
    const media = calcularDesafio({
      desafio: campanha('media_das_equipes'),
      dados: { participantes, linhas }, contextoEquipe,
    }).individual.find(i => i.pessoa.id === 'lay');

    expect(um?.progresso).toBeCloseTo(80, 5);
    expect(media?.progresso).toBeCloseTo(80, 5);
    expect(media?.recebido).toBe(um?.recebido);
    expect(media?.meta).toBe(um?.meta);
  });

  it('com `equipe_unica` o líder de várias continua zerado — o de antes', () => {
    // A garantia de que nenhuma campanha existente muda de número: o padrão
    // preserva exatamente o comportamento anterior a este campo.
    const r = calcularDesafio({
      desafio: campanha('equipe_unica'),
      dados: { participantes, linhas },
      contextoEquipe,
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    expect(b?.recebido).toBe(0);
    expect(b?.progresso).toBe(0);
  });

  it('conta o clone: quem está no espelho só por `equipes` entra na soma', () => {
    // Nenhum dos três operadores tem `equipeId` de espelho — eles são clones.
    // Se a soma olhasse só `equipeId`, as três equipes viriam zeradas.
    const r = calcularDesafio({
      desafio: campanha('media_das_equipes'),
      dados: { participantes, linhas },
      contextoEquipe,
    });
    expect(r.individual.find(i => i.pessoa.id === 'bru')?.recebido).toBeGreaterThan(0);
  });

  it('equipe sem meta fica fora da média, e não a zera', () => {
    const semMetaEmUma = {
      ...contextoEquipe,
      metaPorEquipe: { esp4: 50_000, espmix: 40_000, eqLay: 100_000 },
    };
    const r = calcularDesafio({
      desafio: campanha('media_das_equipes'),
      dados: { participantes, linhas },
      contextoEquipe: semMetaEmUma,
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    // Só esp4 (100%) e espmix (150%) entram: média 125.
    expect(b?.progresso).toBeCloseTo(125, 5);
    expect(b?.meta).toBe(45_000);      // 25.000 + 20.000, sem a esp5
    expect(b?.recebido).toBe(55_000);  // 25.000 + 30.000, idem
  });

  it('sem nenhuma equipe com meta, é «sem meta» e não «meta zerada»', () => {
    const r = calcularDesafio({
      desafio: campanha('media_das_equipes'),
      dados: { participantes, linhas },
      contextoEquipe: { ...contextoEquipe, metaPorEquipe: { eqLay: 100_000 } },
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    expect(b?.meta).toBeNull();
    expect(b?.bateuMeta).toBe(false);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Líder de SETOR ALTERNATIVO: a nota é a do setor, não a média das equipes
// ══════════════════════════════════════════════════════════════════════════

/*
 * O caso é o do Brunno no Digital (17/09/2026).
 *
 * Setor alternativo é o que não tem relatório próprio: o Digital existe porque
 * operadores do Play 4 e do Play 5 são clonados para dentro dele. Quem lidera
 * um setor desses responde por UM número — o do setor, que tem meta própria —,
 * e a média das equipes dele dizia outra coisa.
 *
 * Os números abaixo são os mesmos do bloco anterior de propósito: é a mesma
 * campanha, e o que muda é só o quadro do setor chegar junto.
 */
describe('líder de setor alternativo: a nota é a do setor', () => {
  const bru = pessoa({
    id: 'bru', nome: 'Brunno', perfil: 'lider', setorId: 'digital',
    equipeId: null, equipeNome: 'Sem equipe',
    equipesLideradas: ['esp4', 'esp5', 'espmix'],
    setores: ['digital'], equipes: [],
  });
  const lay = pessoa({
    id: 'lay', nome: 'Layane', perfil: 'lider', setorId: 'play5',
    equipeId: 'eqLay', equipeNome: 'Layane', equipesLideradas: ['eqLay'],
    setores: ['play5'], equipes: ['eqLay'],
  });
  const p4  = pessoa({ id: 'p4',  nome: 'Do Play 4',   equipeId: 'real4',   equipes: ['real4', 'esp4'] });
  const p5  = pessoa({ id: 'p5',  nome: 'Do Play 5',   equipeId: 'real5',   equipes: ['real5', 'esp5'] });
  const pmx = pessoa({ id: 'pmx', nome: 'Do Play Mix', equipeId: 'realmix', equipes: ['realmix', 'espmix'] });
  const play = pessoa({ id: 'plyA', nome: 'Da Layane', equipeId: 'eqLay',   equipes: ['eqLay'] });
  const participantes = [bru, lay, p4, p5, pmx, play];

  const linhas = [
    linha('p4',   25_000),
    linha('p5',   52_500),
    linha('pmx',  30_000),
    linha('plyA', 40_000),
  ];

  /** 20 dias úteis, 10 corridos: a projeção é METADE da meta. */
  const base = {
    metaPorEquipe: { esp4: 50_000, esp5: 210_000, espmix: 40_000, eqLay: 100_000 },
    totalUteis: 20, decorridos: 10, mes: 9, ano: 2026,
  };

  /*
   * O Digital tem meta de 300.000 (projeção 150.000) e recebeu 120.000 no mês:
   * 80% da projeção. A média das equipes do Brunno é 100% — os dois números
   * existem, e o que a tela tem de mostrar é o primeiro.
   */
  const comSetor = {
    ...base,
    setoresAlternativos: ['digital'],
    metaPorSetor: { digital: 300_000, play5: 400_000 },
    recebidoMesPorSetor: {
      digital: { total: 120_000, qtd: 9 },
      play5:   { total: 100_000, qtd: 4 },
    },
  };

  function campanha() {
    return desafio({
      regra: {
        criterioRanking: 'maior_percentual',
        metaIndividual: null, metaEquipe: null,
        fonteResultado: 'equipe_liderada',
        fonteMeta: 'projecao_equipe',
        agregacaoLider: 'media_das_equipes',
        participantes: {
          setores: [], equipes: [], operadores: [], cargos: ['lider'], excluidos: [],
          convidados: [],
        },
      },
    });
  }

  it('usa a porcentagem do setor, e não a média das equipes', () => {
    const r = calcularDesafio({
      desafio: campanha(), dados: { participantes, linhas }, contextoEquipe: comSetor,
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    expect(b?.progresso).toBeCloseTo(80, 5);   // 120.000 ÷ 150.000
    expect(b?.recebido).toBe(120_000);
    expect(b?.meta).toBe(150_000);
    expect(b?.notaDoSetor).toBe(true);
  });

  it('a média das equipes deixa de aparecer — era ela que se pediu para tirar', () => {
    const semSetor = calcularDesafio({
      desafio: campanha(), dados: { participantes, linhas }, contextoEquipe: base,
    }).individual.find(i => i.pessoa.id === 'bru');
    const comSetorR = calcularDesafio({
      desafio: campanha(), dados: { participantes, linhas }, contextoEquipe: comSetor,
    }).individual.find(i => i.pessoa.id === 'bru');

    expect(semSetor?.progresso).toBeCloseTo(100, 5);   // a média das três
    expect(comSetorR?.progresso).toBeCloseTo(80, 5);   // a do setor
    expect(semSetor?.notaDoSetor).toBe(false);
  });

  it('líder de setor NORMAL continua pela equipe dele', () => {
    const r = calcularDesafio({
      desafio: campanha(), dados: { participantes, linhas }, contextoEquipe: comSetor,
    });
    const l = r.individual.find(i => i.pessoa.id === 'lay');
    expect(l?.progresso).toBeCloseTo(80, 5);   // 40.000 ÷ 50.000, da equipe
    expect(l?.recebido).toBe(40_000);
    expect(l?.notaDoSetor).toBe(false);
  });

  it('setor alternativo sem meta é «sem meta» — e não volta à média', () => {
    const r = calcularDesafio({
      desafio: campanha(),
      dados: { participantes, linhas },
      contextoEquipe: { ...comSetor, metaPorSetor: { play5: 400_000 } },
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    expect(b?.meta).toBeNull();
    expect(b?.progresso).toBe(0);
    expect(b?.bateuMeta).toBe(false);
    expect(b?.notaDoSetor).toBe(true);
  });

  it('base sem a migration 20260917180000 mantém o comportamento anterior', () => {
    // `recebidoMesPorSetor` ausente = quadro de setor não veio. Cair na média
    // é o certo aqui: é o número que a tela mostrava antes.
    const r = calcularDesafio({
      desafio: campanha(),
      dados: { participantes, linhas },
      contextoEquipe: { ...base, setoresAlternativos: ['digital'], metaPorSetor: { digital: 300_000 } },
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    expect(b?.progresso).toBeCloseTo(100, 5);
    expect(b?.notaDoSetor).toBe(false);
  });

  it('a campanha por QUANTIDADE lê a contagem do setor', () => {
    const r = calcularDesafio({
      desafio: desafio({
        regra: {
          metrica: 'quantidade',
          criterioRanking: 'maior_valor',
          metaIndividual: null, metaEquipe: null,
          fonteResultado: 'equipe_liderada',
          fonteMeta: 'meta_equipe',
          agregacaoLider: 'media_das_equipes',
          participantes: {
            setores: [], equipes: [], operadores: [], cargos: ['lider'], excluidos: [],
            convidados: [],
          },
        },
      }),
      dados: { participantes, linhas },
      contextoEquipe: comSetor,
    });
    const b = r.individual.find(i => i.pessoa.id === 'bru');
    expect(b?.recebido).toBe(9);
    expect(b?.qtd).toBe(9);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Campanha ENTRE EMPRESAS: a projeção atravessa, e cada uma com a régua dela
// ══════════════════════════════════════════════════════════════════════════

/*
 * O caso é o «DESAFIO DOS LÍDERES — RUMO AO PÓDIO»: líderes das duas empresas
 * disputando por percentual da projeção da equipe.
 *
 * Antes, `buscarContextoEquipe` lia `metas` com a empresa de QUEM OLHA, e a
 * RLS (`metas_select` = `fn_can_access_empresa`) impedia o resto. Metade do
 * ranking aparecia sem meta — logo sem nota — para cada lado.
 *
 * O que estes testes seguram é o contrato do cálculo depois da correção: com
 * as metas das duas empresas em mãos, os dois lados pontuam; e a projeção de
 * cada equipe usa os dias úteis DA EMPRESA DELA.
 */
describe('desafio entre empresas', () => {
  const liderA = pessoa({
    id: 'lidA', nome: 'Líder A', perfil: 'lider',
    equipeId: 'eqA', equipesLideradas: ['eqA'], setorId: 'setorA', setores: ['setorA'],
    empresaId: 'empA',
  });
  const liderB = pessoa({
    id: 'lidB', nome: 'Líder B', perfil: 'lider',
    equipeId: 'eqB', equipesLideradas: ['eqB'], setorId: 'setorB', setores: ['setorB'],
    empresaId: 'empB',
  });
  const opA = pessoa({
    id: 'opA', nome: 'Op A', equipeId: 'eqA', equipes: ['eqA'],
    setorId: 'setorA', setores: ['setorA'], empresaId: 'empA',
  });
  const opB = pessoa({
    id: 'opB', nome: 'Op B', equipeId: 'eqB', equipes: ['eqB'],
    setorId: 'setorB', setores: ['setorB'], empresaId: 'empB',
  });

  const participantes = [liderA, liderB, opA, opB];
  const linhas = [
    linha('opA', 50_000, 1, 'setorA'),
    linha('opB', 50_000, 1, 'setorB'),
  ];

  function campanhaEntreEmpresas() {
    return desafio({
      regra: {
        criterioRanking: 'maior_percentual',
        fonteResultado:  'equipe_liderada',
        fonteMeta:       'projecao_equipe',
        agregacaoLider:  'media_das_equipes',
        escopoDisputa:   'empresa',
        participantes: {
          setores: [], equipes: [], operadores: [],
          cargos: ['lider'], excluidos: [], convidados: [],
        },
      },
    });
  }

  it('os dois lados pontuam quando as metas das duas empresas chegam', () => {
    // 20 dias úteis, 10 corridos nas DUAS: projeção = metade da meta.
    const r = calcularDesafio({
      desafio: campanhaEntreEmpresas(),
      dados: { participantes, linhas },
      contextoEquipe: {
        metaPorEquipe: { eqA: 100_000, eqB: 100_000 },
        totalUteis: 20, decorridos: 10, mes: 9, ano: 2026,
      },
    });

    const a = r.individual.find(i => i.pessoa.id === 'lidA');
    const b = r.individual.find(i => i.pessoa.id === 'lidB');
    // Projeção de cada uma = 50.000; recebido = 50.000 → 100%.
    expect(a?.progresso).toBeCloseTo(100, 5);
    expect(b?.progresso).toBeCloseTo(100, 5);
    // O ponto da correção: NENHUM dos dois fica sem meta.
    expect(a?.meta).toBe(50_000);
    expect(b?.meta).toBe(50_000);
  });

  it('sem a meta da outra empresa, o líder de lá fica sem nota — o defeito antigo', () => {
    // Reproduz o que acontecia: o contexto só trazia a empresa de quem olha.
    const r = calcularDesafio({
      desafio: campanhaEntreEmpresas(),
      dados: { participantes, linhas },
      contextoEquipe: {
        metaPorEquipe: { eqA: 100_000 },   // eqB ausente
        totalUteis: 20, decorridos: 10, mes: 9, ano: 2026,
      },
    });

    expect(r.individual.find(i => i.pessoa.id === 'lidA')?.meta).toBe(50_000);
    expect(r.individual.find(i => i.pessoa.id === 'lidB')?.meta).toBeNull();
  });

  it('cada equipe usa os dias úteis DA EMPRESA DELA', () => {
    /*
     * Mesma meta nas duas (100.000), mesmo recebido (50.000), e calendários
     * diferentes: empA tem 20 dias úteis com 10 corridos (projeção 50.000, ou
     * seja 100%); empB tem 20 com 5 corridos (projeção 25.000, ou seja 200%).
     *
     * Se a régua fosse uma só, os dois dariam a mesma nota — que é justamente
     * o erro silencioso que `uteisPorEmpresa` evita.
     */
    const r = calcularDesafio({
      desafio: campanhaEntreEmpresas(),
      dados: { participantes, linhas },
      contextoEquipe: {
        metaPorEquipe: { eqA: 100_000, eqB: 100_000 },
        empresaPorEquipe: { eqA: 'empA', eqB: 'empB' },
        uteisPorEmpresa: {
          empA: { totalUteis: 20, decorridos: 10 },
          empB: { totalUteis: 20, decorridos: 5  },
        },
        totalUteis: 20, decorridos: 10, mes: 9, ano: 2026,
      },
    });

    expect(r.individual.find(i => i.pessoa.id === 'lidA')?.meta).toBe(50_000);
    expect(r.individual.find(i => i.pessoa.id === 'lidB')?.meta).toBe(25_000);
    expect(r.individual.find(i => i.pessoa.id === 'lidB')?.progresso).toBeCloseTo(200, 5);
  });

  it('equipe sem empresa mapeada cai no par do topo — o comportamento de antes', () => {
    const r = calcularDesafio({
      desafio: campanhaEntreEmpresas(),
      dados: { participantes, linhas },
      contextoEquipe: {
        metaPorEquipe: { eqA: 100_000, eqB: 100_000 },
        // eqB fora do mapa de propósito: campanha de empresa só, ou empresa
        // sem linha em `metas_config_mes`.
        empresaPorEquipe: { eqA: 'empA' },
        uteisPorEmpresa: { empA: { totalUteis: 20, decorridos: 5 } },
        totalUteis: 20, decorridos: 10, mes: 9, ano: 2026,
      },
    });

    expect(r.individual.find(i => i.pessoa.id === 'lidA')?.meta).toBe(25_000); // régua de empA
    expect(r.individual.find(i => i.pessoa.id === 'lidB')?.meta).toBe(50_000); // reserva do topo
  });

  it('empresa VAZIA no mapa também cai no par do topo (não some com a meta)', () => {
    /*
     * `(empresa && mapa[empresa]) ?? padrão` devolvia '' quando a empresa era
     * texto vazio — o `??` só troca null/undefined — e a projeção saía sem
     * dias úteis. Achado ao ligar o `strict` (14/12/2026).
     */
    const r = calcularDesafio({
      desafio: campanhaEntreEmpresas(),
      dados: { participantes, linhas },
      contextoEquipe: {
        metaPorEquipe: { eqA: 100_000, eqB: 100_000 },
        empresaPorEquipe: { eqA: 'empA', eqB: '' },
        uteisPorEmpresa: { empA: { totalUteis: 20, decorridos: 5 } },
        totalUteis: 20, decorridos: 10, mes: 9, ano: 2026,
      },
    });

    expect(r.individual.find(i => i.pessoa.id === 'lidA')?.meta).toBe(25_000);
    expect(r.individual.find(i => i.pessoa.id === 'lidB')?.meta).toBe(50_000);
  });
});

/**
 * O recebido de uma meta MENSAL é o do MÊS, e vem somado POR EQUIPE.
 *
 * Duas coisas estavam erradas, e a segunda só apareceu depois da primeira:
 *
 *   1. a campanha recorta `analitico_recebimentos` pelo período dela, mas
 *      `meta_equipe` e `projecao_equipe` medem contra a meta do MÊS;
 *
 *   2. somar o elenco do desafio não reproduz o card de Desempenho Equipes:
 *      lá o cargo `lider` credita a equipe que LIDERA, o transferido credita a
 *      de ORIGEM no mês, e o clone que conta credita também a clonada. Medido
 *      em 09/09/2026 na equipe Digital da PaguePlay, as três valiam 17,5
 *      pontos — 109,5% contra 127%.
 *
 * `fn_desafio_contexto_equipe` devolve `recebido_mes_equipe` já com as três
 * regras aplicadas, e é ele que manda.
 */
describe('a meta mensal é medida contra o recebido do mês da equipe', () => {
  const lider1 = pessoa({
    id: 'l1', nome: 'Lider A', perfil: 'lider', equipeId: 'eq1', equipes: ['eq1'],
  });
  const membro1 = pessoa({ id: 'm1', nome: 'Membro A1', equipeId: 'eq1', equipes: ['eq1'] });
  const participantes = [lider1, membro1];

  /** O recorte da campanha: só o que entrou depois que ela abriu. */
  const linhas = [linha('m1', 30_000)];

  /** 20 dias úteis, 10 corridos: a projeção cobra metade da meta. */
  const contextoEquipe = {
    metaPorEquipe: { eq1: 100_000 },
    totalUteis: 20,
    decorridos: 10,
    mes: 9,
    ano: 2026,
    /**
     * O mês inteiro da equipe, com a régua do painel: inclui o que entrou
     * antes da campanha e o de quem o elenco do desafio credita noutra equipe.
     */
    recebidoMesPorEquipe: { eq1: { total: 50_000, qtd: 3 } },
  };

  function campanha(fonteMeta: 'individual' | 'meta_equipe' | 'projecao_equipe') {
    return desafio({
      regra: {
        criterioRanking: 'maior_percentual',
        metaIndividual: 20_000,
        metaEquipe: null,
        fonteResultado: fonteMeta === 'individual' ? 'proprio' : 'equipe_liderada',
        fonteMeta,
        participantes: {
          setores: [], equipes: [], operadores: [], cargos: [], excluidos: [],
          convidados: [],
        },
      },
    });
  }

  it('a corrida de projecao usa o total do mes da equipe, e nao a soma do elenco', () => {
    const r = calcularDesafio({
      desafio: campanha('projecao_equipe'),
      dados: { participantes, linhas },
      contextoEquipe,
    });

    const a = r.individual.find(i => i.pessoa.id === 'l1');
    // Alvo: metade de 100.000. Recebido: os 50.000 do mapa, e não os 30.000
    // que o elenco soma — 100% de projeção, o mesmo que Desempenho Equipes.
    expect(a?.meta).toBeCloseTo(50_000, 5);
    expect(a?.recebido).toBe(50_000);
    expect(a?.progresso).toBeCloseTo(100, 5);
  });

  it('meta_equipe tambem: a meta e mensal, o caixa tambem', () => {
    const r = calcularDesafio({
      desafio: campanha('meta_equipe'),
      dados: { participantes, linhas },
      contextoEquipe,
    });

    const a = r.individual.find(i => i.pessoa.id === 'l1');
    expect(a?.meta).toBe(100_000);
    expect(a?.recebido).toBe(50_000);
  });

  it('equipe fora do mapa recebeu zero no mes — o mapa e a resposta inteira', () => {
    const r = calcularDesafio({
      desafio: campanha('projecao_equipe'),
      dados: { participantes, linhas },
      contextoEquipe: { ...contextoEquipe, recebidoMesPorEquipe: { outra: { total: 9, qtd: 1 } } },
    });

    expect(r.individual.find(i => i.pessoa.id === 'l1')?.recebido).toBe(0);
  });

  it('sem o mapa cai no elenco sobre o recorte da campanha — a base sem a migration', () => {
    const r = calcularDesafio({
      desafio: campanha('projecao_equipe'),
      dados: { participantes, linhas },
      contextoEquipe: { ...contextoEquipe, recebidoMesPorEquipe: undefined },
    });

    expect(r.individual.find(i => i.pessoa.id === 'l1')?.recebido).toBe(30_000);
  });

  it('campanha de operacao nao e tocada: ela mede o periodo dela', () => {
    const r = calcularDesafio({
      desafio: campanha('individual'),
      dados: { participantes, linhas },
      contextoEquipe,
    });

    // O operador continua com os 30.000 do recorte, contra a meta da campanha.
    const m = r.individual.find(i => i.pessoa.id === 'm1');
    expect(m?.recebido).toBe(30_000);
    expect(m?.meta).toBe(20_000);
  });

  it('a quantidade segue a mesma regua do valor', () => {
    const r = calcularDesafio({
      desafio: desafio({
        regra: {
          criterioRanking: 'maior_percentual',
          metrica: 'quantidade',
          metaIndividual: 20_000,
          metaEquipe: null,
          fonteResultado: 'equipe_liderada',
          fonteMeta: 'projecao_equipe',
          participantes: {
            setores: [], equipes: [], operadores: [], cargos: [], excluidos: [],
            convidados: [],
          },
        },
      }),
      dados: { participantes, linhas },
      contextoEquipe,
    });

    // 3 pagamentos no mês, e não 1 no recorte.
    expect(r.individual.find(i => i.pessoa.id === 'l1')?.qtd).toBe(3);
  });
});
