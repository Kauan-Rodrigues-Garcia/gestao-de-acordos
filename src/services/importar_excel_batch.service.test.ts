import { describe, it, expect, vi, beforeEach } from 'vitest';

// SUT
import { processarImportacaoEmLote, type ProcessarBatchParams } from './importar_excel_batch.service';
import { criarNotificacao } from './notificacoes.service';
import { transferirAcordoNoServidor } from './desligamento.service';
import { converterParaExtra, vincularExtraAoDireto } from './diretoExtraRpc';
import { registrarLog } from './logs.service';

// ── Mock do Supabase (estilo builder thenable) ──────────────────────────
/** O que o `insert`/`update` recebe: uma linha, ou um lote delas. */
type PayloadMock = Record<string, unknown> | Record<string, unknown>[];

/** Uma resposta que o builder devolve no lugar da do Supabase. */
interface ResultadoMock { data: unknown; error: { message: string; code?: string } | null }

/** O registro de uma chamada, para as asserções lerem depois. */
interface ChamadaMock {
  table:      string;
  operation:  'select' | 'insert' | 'update' | 'delete' | null;
  selectArg?: string;
  payload?:   PayloadMock;
  filters:    [string, string, unknown][];
}

/** O encadeamento do supabase-js, no pedaço que este teste usa. */
interface BuilderMock {
  select:      (arg?: string) => BuilderMock;
  insert:      (p: PayloadMock) => BuilderMock;
  update:      (p: PayloadMock) => BuilderMock;
  delete:      () => BuilderMock;
  eq:          (col: string, val: unknown) => BuilderMock;
  maybeSingle: () => BuilderMock;
  single:      () => BuilderMock;
  then:        (ok: (v: ResultadoMock) => unknown, erro?: (e: unknown) => unknown) => Promise<unknown>;
}

/**
 * Lê o payload como objeto único.
 *
 * `PayloadMock` é união (linha ou lote) porque o serviço manda os dois casos.
 * As asserções que olham UM campo sabem qual delas estão vendo; esta função é
 * onde esse conhecimento fica escrito, em vez de espalhar asserção de tipo.
 */
const comoObjeto = (p: PayloadMock | undefined): Record<string, unknown> =>
  (p ?? {}) as Record<string, unknown>;

const calls: ChamadaMock[] = [];
let defaultResult: ResultadoMock = { data: null, error: null };
const resultsByTable: Record<string, ResultadoMock[]> = {};

function nextResultFor(table: string) {
  const queue = resultsByTable[table];
  if (queue && queue.length > 0) return queue.shift()!;
  return defaultResult;
}

function createBuilder(table: string) {
  const call: ChamadaMock = { table, operation: null, filters: [] };
  calls.push(call);
  const builder: BuilderMock = {
    select: vi.fn((arg?: string) => { call.operation ??= 'select'; call.selectArg = arg; return builder; }),
    insert: vi.fn((p: PayloadMock) => { call.operation = 'insert'; call.payload = p; return builder; }),
    update: vi.fn((p: PayloadMock) => { call.operation = 'update'; call.payload = p; return builder; }),
    delete: vi.fn(() => { call.operation = 'delete'; return builder; }),
    eq:     vi.fn((col: string, val: unknown) => { call.filters.push(['eq', col, val]); return builder; }),
    maybeSingle: vi.fn(() => builder),
    single: vi.fn(() => builder),
    then: (resolve: (v: ResultadoMock) => unknown, reject?: (e: unknown) => unknown) => {
      try {
        return Promise.resolve(nextResultFor(table)).then(resolve, reject);
      } catch (e) {
        return reject ? reject(e) : Promise.reject(e);
      }
    },
  };
  return builder;
}

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn((t: string) => createBuilder(t)) },
}));

// Mocks de serviços auxiliares
vi.mock('@/services/notificacoes.service', () => ({
  criarNotificacao: vi.fn().mockResolvedValue(undefined)
}));
vi.mock('@/services/diretoExtraRpc', () => ({
  vincularExtraAoDireto: vi.fn().mockResolvedValue(null),
  converterParaExtra:    vi.fn().mockResolvedValue(null),
}));
vi.mock('@/services/desligamento.service', () => ({
  transferirAcordoNoServidor: vi.fn(),
  mensagemErroTransferencia:  (c?: string) => `erro:${c}`,
}));
// Trilha de auditoria (Logs 2.0, migration 20260812a). O serviço não escreve
// mais na tabela `logs_sistema`: chama `registrarLog`, que fala com a RPC.
vi.mock('@/services/logs.service', () => ({
  registrarLog: vi.fn().mockResolvedValue('log-id')
}));

describe('processarImportacaoEmLote', () => {
  const opAtual = { id: 'op-1', nome: 'Operador 1' };
  const empresaId = 'emp-1';

  beforeEach(() => {
    calls.length = 0;
    defaultResult = { data: null, error: null };
    for (const k of Object.keys(resultsByTable)) delete resultsByTable[k];
    vi.clearAllMocks();
  });

  it('apenas novos: classificação com apenas "novo" → chama insert uma vez', async () => {
    resultsByTable['acordos'] = [{ data: [{ id: 'a1' }], error: null }];

    const params: ProcessarBatchParams = {
      payloads: [{ linhaOriginal: 1, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{ linhaOriginal: 1, nr: 'NR1', categoria: 'novo' }],
      linhasAutorizadas: new Set(),
      operadorAtual: opAtual,
      empresaId,
      labelNr: 'NR',
      isPaguePlay: false
    };

    const res = await processarImportacaoEmLote(params);

    expect(res.inseridos).toBe(1);
    expect(calls[0].table).toBe('acordos');
    expect(calls[0].operation).toBe('insert');
    expect(calls[0].payload).toEqual([{ nr_cliente: 'NR1' }]);
  });

  it('extra (Caso A): insere como extra + update no original + notificação', async () => {
    resultsByTable['acordos'] = [
      { data: { id: 'novo' }, error: null }, // insert novo
    ];

    const params: ProcessarBatchParams = {
      payloads: [{ linhaOriginal: 1, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{ 
        linhaOriginal: 1, nr: 'NR1', categoria: 'extra', 
        donoAtual: { acordoId: 'old-a', operadorId: 'op-old', operadorNome: 'Antigo' } 
      }],
      linhasAutorizadas: new Set(),
      operadorAtual: opAtual,
      empresaId,
      labelNr: 'NR',
      isPaguePlay: false
    };

    const res = await processarImportacaoEmLote(params);

    expect(res.inseridos).toBe(1);
    
    // Insert do novo acordo como EXTRA
    const callInsert = calls.find(c => c.operation === 'insert' && c.table === 'acordos');
    expect(comoObjeto(callInsert?.payload).tipo_vinculo).toBe('extra');
    expect(comoObjeto(callInsert?.payload).vinculo_operador_id).toBe('op-old');

    // O acordo do colega só muda pela função do banco, nunca por update direto.
    expect(vincularExtraAoDireto).toHaveBeenCalledWith(expect.objectContaining({
      diretoId: 'old-a', extraOperadorId: opAtual.id, nrCliente: 'NR1',
    }));
    expect(calls.find(c => c.operation === 'update')).toBeUndefined();

    expect(criarNotificacao).toHaveBeenCalled();
  });

  it('extra (Caso A) com vínculo recusado: desfaz o insert e avisa', async () => {
    resultsByTable['acordos'] = [{ data: { id: 'novo' }, error: null }];
    vi.mocked(vincularExtraAoDireto).mockResolvedValueOnce({ message: 'VINCULO_INVALIDO' });

    const res = await processarImportacaoEmLote({
      payloads: [{ linhaOriginal: 7, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{
        linhaOriginal: 7, nr: 'NR1', categoria: 'extra',
        donoAtual: { acordoId: 'old-a', operadorId: 'op-old', operadorNome: 'Antigo' },
      }],
      linhasAutorizadas: new Set(), operadorAtual: opAtual, empresaId, labelNr: 'NR', isPaguePlay: false,
    });

    expect(res.inseridos).toBe(0);
    expect(res.erros[0]).toContain('VINCULO_INVALIDO');
    expect(calls.find(c => c.operation === 'delete')?.filters).toEqual([['eq', 'id', 'novo']]);
    expect(criarNotificacao).not.toHaveBeenCalled();
  });

  it('extra órfão (aba EXTRA sem dono): insere como extra com vínculo nulo, sem update/notificação', async () => {
    resultsByTable['acordos'] = [
      { data: { id: 'novo' }, error: null }, // insert novo (extra órfão)
    ];

    const params: ProcessarBatchParams = {
      payloads: [{ linhaOriginal: 1000001, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{ linhaOriginal: 1000001, nr: 'NR1', categoria: 'extra' }], // sem donoAtual
      linhasAutorizadas: new Set(),
      operadorAtual: opAtual,
      empresaId,
      labelNr: 'NR',
      isPaguePlay: false
    };

    const res = await processarImportacaoEmLote(params);

    expect(res.inseridos).toBe(1);

    const callInsert = calls.find(c => c.operation === 'insert' && c.table === 'acordos');
    expect(comoObjeto(callInsert?.payload).tipo_vinculo).toBe('extra');
    expect(comoObjeto(callInsert?.payload).vinculo_operador_id).toBeNull();
    expect(comoObjeto(callInsert?.payload).vinculo_operador_nome).toBeNull();

    // Não deve haver update (nada a vincular) nem notificação.
    expect(calls.find(c => c.operation === 'update')).toBeUndefined();
    expect(criarNotificacao).not.toHaveBeenCalled();
  });

  it('direto cruzado (Caso B): rebaixa o antigo pelo banco + insert novo + notificação', async () => {
    resultsByTable['acordos'] = [
      { data: null, error: null }, // insert novo
    ];

    const params: ProcessarBatchParams = {
      payloads: [{ linhaOriginal: 1, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{ 
        linhaOriginal: 1, nr: 'NR1', categoria: 'direto', 
        donoAtual: { acordoId: 'old-a', operadorId: 'op-old', operadorNome: 'Antigo' } 
      }],
      linhasAutorizadas: new Set(),
      operadorAtual: opAtual,
      empresaId,
      labelNr: 'NR',
      isPaguePlay: false
    };

    const res = await processarImportacaoEmLote(params);

    expect(res.inseridos).toBe(1);

    expect(converterParaExtra).toHaveBeenCalledWith(expect.objectContaining({
      acordoId: 'old-a', novoDiretoOperadorId: opAtual.id, nrCliente: 'NR1',
    }));
    expect(calls.filter(c => c.table === 'nr_registros')).toEqual([]);

    // Inserir novo DIRETO
    const callInsert = calls.find(c => c.operation === 'insert' && c.table === 'acordos');
    expect(comoObjeto(callInsert?.payload).tipo_vinculo).toBe('direto');

    expect(criarNotificacao).toHaveBeenCalled();
  });

  it('direto cruzado (Caso B) recusado pelo banco: o novo não entra', async () => {
    vi.mocked(converterParaExtra).mockResolvedValueOnce({ message: 'VINCULO_INVALIDO' });
    const res = await processarImportacaoEmLote({
      payloads: [{ linhaOriginal: 3, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{
        linhaOriginal: 3, nr: 'NR1', categoria: 'direto',
        donoAtual: { acordoId: 'old-a', operadorId: 'op-old', operadorNome: 'Antigo' },
      }],
      linhasAutorizadas: new Set(), operadorAtual: opAtual, empresaId, labelNr: 'NR', isPaguePlay: false,
    });
    expect(res.inseridos).toBe(0);
    expect(res.erros[0]).toContain('VINCULO_INVALIDO');
    expect(calls).toHaveLength(0);
  });

  it('duplicado não autorizado: categoria "duplicado" sem autorização → fica em bloqueados', async () => {
    const params: ProcessarBatchParams = {
      payloads: [{ linhaOriginal: 1, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{ 
        linhaOriginal: 1, nr: 'NR1', categoria: 'duplicado', 
        donoAtual: { acordoId: 'old-a', operadorId: 'op-old', operadorNome: 'Antigo' } 
      }],
      linhasAutorizadas: new Set(),
      operadorAtual: opAtual,
      empresaId,
      labelNr: 'NR',
      isPaguePlay: false
    };

    const res = await processarImportacaoEmLote(params);

    expect(res.inseridos).toBe(0);
    expect(res.bloqueados).toHaveLength(1);
    expect(res.bloqueados[0].motivo).toMatch(/autorização/i);
    expect(calls).toHaveLength(0);
  });

  it('duplicado autorizado (Caso C): transferência completa', async () => {
    vi.mocked(transferirAcordoNoServidor).mockResolvedValueOnce({ ok: true, nome_cliente: 'C1', valor: 10 });

    const params: ProcessarBatchParams = {
      payloads: [{ linhaOriginal: 1, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{ 
        linhaOriginal: 1, nr: 'NR1', categoria: 'duplicado', 
        donoAtual: { acordoId: 'old-a', operadorId: 'op-old', operadorNome: 'Antigo' } 
      }],
      linhasAutorizadas: new Set([1]),
      autorizador: { uid: 'lider-1', nome: 'Lider', perfil: 'lider', token: 'tk-lider' },
      operadorAtual: opAtual,
      empresaId,
      labelNr: 'NR',
      isPaguePlay: false
    };

    const res = await processarImportacaoEmLote(params);

    expect(res.inseridos).toBe(1);
    // Cópia e exclusão são do banco, com a sessão do líder que autorizou.
    expect(transferirAcordoNoServidor).toHaveBeenCalledWith({
      acordoId: 'old-a', novoOperadorId: 'op-1', token: 'tk-lider',
    });
    expect(calls.find(c => c.operation === 'delete')).toBeUndefined();

    // Auditoria: a transferência de titularidade e o resumo da importação.
    // As duas coisas são eventos distintos e as duas precisam existir — o
    // primeiro explica de quem para quem o NR passou e quem autorizou; o segundo
    // explica quantas linhas do arquivo entraram.
    const logs = vi.mocked(registrarLog).mock.calls.map(c => c[0]);

    const logTransferencia = logs.find(l => l.acao === 'acordo_transferido');
    expect(logTransferencia).toBeDefined();
    expect(logTransferencia!.categoria).toBe('importacao');
    expect(logTransferencia!.registroId).toBe('old-a');
    expect(logTransferencia!.detalhes).toMatchObject({
      nr: 'NR1',
      aprovado_por: 'Lider',
      operador_anterior: 'op-old',
      operador_novo: 'op-1',
    });

    const logResumo = logs.find(l => l.acao === 'importacao_concluida');
    expect(logResumo).toBeDefined();
    expect(logResumo!.detalhes).toMatchObject({ linhas_no_arquivo: 1, inseridos: 1 });

    expect(criarNotificacao).toHaveBeenCalled();
  });

  describe('Caso C que não completa', () => {
    const autorizado: ProcessarBatchParams = {
      payloads: [{ linhaOriginal: 4, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{
        linhaOriginal: 4, nr: 'NR1', categoria: 'duplicado',
        donoAtual: { acordoId: 'old-a', operadorId: 'op-old', operadorNome: 'Antigo' },
      }],
      linhasAutorizadas: new Set([4]),
      autorizador: { uid: 'lider-1', nome: 'Lider', perfil: 'lider', token: 'tk-lider' },
      operadorAtual: opAtual, empresaId, labelNr: 'NR', isPaguePlay: false,
    };

    it('transferência recusada: não grava o novo', async () => {
      vi.mocked(transferirAcordoNoServidor).mockResolvedValueOnce({ ok: false, erro: 'nao_autorizado' });
      const res = await processarImportacaoEmLote(autorizado);
      expect(res.inseridos).toBe(0);
      expect(res.erros[0]).toContain('erro:nao_autorizado');
      expect(calls).toHaveLength(0);
    });

    it('o novo não gravou: diz que o antigo já saiu e onde está', async () => {
      vi.mocked(transferirAcordoNoServidor).mockResolvedValueOnce({ ok: true });
      resultsByTable['acordos'] = [{ data: null, error: { message: 'valor inválido' } }];
      const res = await processarImportacaoEmLote(autorizado);
      expect(res.inseridos).toBe(0);
      expect(res.erros[0]).toMatch(/já saiu de Antigo.*Lixeira.*valor inválido/);
      expect(criarNotificacao).not.toHaveBeenCalled();
    });
  });

  it('duplicado do próprio operador: pula e adiciona aos bloqueados', async () => {
    const params: ProcessarBatchParams = {
      payloads: [{ linhaOriginal: 1, nr: 'NR1', registro: { nr_cliente: 'NR1' }, nomeCliente: 'C1' }],
      classificacao: [{ 
        linhaOriginal: 1, nr: 'NR1', categoria: 'duplicado', 
        donoAtual: { acordoId: 'old-a', operadorId: opAtual.id, operadorNome: opAtual.nome } 
      }],
      linhasAutorizadas: new Set(),
      operadorAtual: opAtual,
      empresaId,
      labelNr: 'NR',
      isPaguePlay: false
    };

    const res = await processarImportacaoEmLote(params);

    expect(res.inseridos).toBe(0);
    expect(res.bloqueados).toHaveLength(1);
    expect(res.bloqueados[0].motivo).toMatch(/já pertence ao operador atual/i);
    expect(calls).toHaveLength(0);
  });
});
