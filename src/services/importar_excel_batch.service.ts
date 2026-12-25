/**
 * Processamento em lote da importação de Excel.
 *
 * Recebe a lista de registros já classificados + metadados do operador
 * e empresa, e aplica para cada NR a persistência correspondente à
 * categoria (novo/disponivel/extra/direto/duplicado-autorizado).
 *
 * Espelha os Casos A/B/C já implementados em `AcordoNovoInline` mas em
 * modo não-interativo (batch).
 *
 * O acordo do colega só é tocado pelas MESMAS funções do banco que a tela usa
 * (25/12/2026): `fn_vincular_extra_ao_direto` (A), `fn_converter_para_extra`
 * (B) e `fn_transferir_acordo_nr` com a sessão do líder que autorizou (C). Até
 * então a planilha escrevia direto na tabela; o banco recusa escrita no acordo
 * alheio devolvendo zero linhas, sem erro, e o NR acabava em duas mãos ou o
 * acordo antigo sumia sem cópia na Lixeira.
 *
 * NÃO importa NRs 'duplicado' sem autorização — eles permanecem bloqueados
 * e são devolvidos em `bloqueados` para o caller exibir.
 */

import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';
import { ufDoAcordo } from '@/lib/index';
import { acordoTemCpf } from '@/lib/cpf';
import { criarNotificacao } from './notificacoes.service';
import { mensagemErroTransferencia, transferirAcordoNoServidor } from './desligamento.service';
import { converterParaExtra, vincularExtraAoDireto } from './diretoExtraRpc';
import { registrarLog } from './logs.service';
import type { ClassificacaoNR } from './classificar_nrs_import.service';

/** `registro` é montado dinamicamente (planilha) — não dá pra tipar como literal. */
type AcordoInsert = Database['public']['Tables']['acordos']['Insert'];

/** Registro pronto para ser inserido (payload básico de `acordos`). */
export interface PayloadAcordoImport {
  /** Linha original na planilha (para casar com a classificação). */
  linhaOriginal:  number;
  /** Campos do acordo — omitimos `tipo_vinculo` e `vinculo_*` porque são
   *  definidos pelo fluxo de classificação (extra/direto). */
  registro:       Record<string, unknown>;
  /** NR (valor do campo-chave: nr_cliente ou instituicao). */
  nr:             string;
  /** Nome do cliente (para mensagens de notificação). */
  nomeCliente:    string;
}

export interface ProcessarBatchParams {
  payloads:          PayloadAcordoImport[];
  classificacao:     ClassificacaoNR[];
  /** Conjunto de linhas cuja autorização de líder foi concedida pelo usuário. */
  linhasAutorizadas: Set<number>;
  /** Dados do líder que autorizou (presente se houver qualquer linha autorizada). */
  autorizador?: {
    uid:    string;
    nome:   string;
    perfil: string;
    /** Sessão do líder: é com ela que o banco aceita a transferência. */
    token?: string;
  } | null;
  /** Operador que está importando. */
  operadorAtual: { id: string; nome: string };
  empresaId:     string;
  /** Label do campo NR ('NR' ou 'Inscrição') para as mensagens. */
  labelNr:       string;
  /** É PaguePlay? Serve para montar a mensagem de notificação. */
  isPaguePlay:   boolean;
  /** Tamanho de batch para o insert padrão. */
  batchSize?:    number;
}

export interface ResultadoBatchImport {
  /** Qtd de registros efetivamente inseridos no banco. */
  inseridos: number;
  /** Registros bloqueados por ausência de autorização. */
  bloqueados: Array<{ linhaOriginal: number; nr: string; motivo: string }>;
  /** Mensagens de erro (por lote ou por operação crítica). */
  erros: string[];
}

/**
 * Executa a persistência seguindo a classificação.
 *
 * Ordem de processamento:
 *   1. Processa individualmente os NRs 'extra', 'direto' e 'duplicado
 *      autorizado' (esses não podem ir em lote simples porque precisam de
 *      updates/deletes auxiliares).
 *   2. Processa em lote (batches de BATCH) os NRs 'novo'/'disponivel' e
 *      aqueles do próprio operador (que são pulados) — insert direto.
 */
export async function processarImportacaoEmLote(
  params: ProcessarBatchParams,
): Promise<ResultadoBatchImport> {
  const BATCH = params.batchSize ?? 50;
  const resultado: ResultadoBatchImport = {
    inseridos:  0,
    bloqueados: [],
    erros:      [],
  };

  // Indexa classificação por linha.
  const classifPorLinha = new Map<number, ClassificacaoNR>();
  for (const c of params.classificacao) classifPorLinha.set(c.linhaOriginal, c);

  const paraInserirSimples: PayloadAcordoImport[] = [];

  /**
   * PaguePlay: linha sem estado (UF) não entra.
   *
   * O gatilho `trg_acordos_exige_estado` (migration 20260802c) recusaria de
   * qualquer forma — mas o insert é EM LOTE, e um erro aborta a instrução
   * inteira: uma linha sem UF derrubaria as outras 49 do bloco. Peneirar antes
   * transforma isso num aviso por linha, com o número dela, e o resto do
   * arquivo importa normalmente.
   */
  const comEstado = params.isPaguePlay
    ? params.payloads.filter(p => {
        const reg = p.registro as { estado_uf?: string | null; observacoes?: string | null };
        if (ufDoAcordo(reg)) return true;
        resultado.erros.push(
          `Linha ${p.linhaOriginal} (${p.nr}): sem estado (UF) — obrigatório na PaguePlay. Preencha a coluna de estado na planilha e reimporte.`,
        );
        return false;
      })
    : params.payloads;

  /**
   * CPF no campo de código não entra — nas duas empresas.
   *
   * Mesmo motivo da peneira acima: o `trg_acordos_recusa_cpf` recusaria, mas o
   * insert é em lote e o erro aborta a instrução inteira. Uma linha com CPF
   * levaria junto as outras 49 do bloco.
   */
  const payloads = comEstado.filter(p => {
    if (!acordoTemCpf(p.registro)) return true;
    resultado.erros.push(
      `Linha ${p.linhaOriginal}: há um CPF no arquivo (código, NR, nome ou observações). ` +
      'Use o código do cliente no ERP — CPF não pode ser gravado no sistema.',
    );
    return false;
  });

  for (const p of payloads) {
    const classif = classifPorLinha.get(p.linhaOriginal);
    // Fallback defensivo: se não achou classificação, trata como novo.
    const categoria = classif?.categoria ?? 'novo';

    if (categoria === 'novo' || categoria === 'disponivel') {
      paraInserirSimples.push(p);
      continue;
    }

    if (categoria === 'duplicado') {
      // Duplicado do próprio operador → pula silenciosamente.
      if (classif && classif.donoAtual?.operadorId === params.operadorAtual.id) {
        resultado.bloqueados.push({
          linhaOriginal: p.linhaOriginal,
          nr: p.nr,
          motivo: `${params.labelNr} já pertence ao operador atual`,
        });
        continue;
      }
      if (!classif) {
        paraInserirSimples.push(p);
        continue;
      }
      // Duplicado bloqueado: só processa se autorizado.
      if (!params.linhasAutorizadas.has(p.linhaOriginal) || !params.autorizador) {
        resultado.bloqueados.push({
          linhaOriginal: p.linhaOriginal,
          nr: p.nr,
          motivo: 'Sem autorização de líder',
        });
        continue;
      }
      // Caso C — transferência autorizada por líder.
      const ok = await aplicarCasoC(p, classif, params, resultado.erros);
      if (ok) resultado.inseridos += 1;
      continue;
    }

    if (categoria === 'extra') {
      // Caso A — insere como EXTRA vinculado ao acordo do outro operador.
      const ok = await aplicarCasoA(p, classif!, params, resultado.erros);
      if (ok) resultado.inseridos += 1;
      continue;
    }

    if (categoria === 'direto') {
      // Caso B cruzado — insere como DIRETO e rebaixa o acordo anterior para EXTRA.
      const ok = await aplicarCasoBCruzado(p, classif!, params, resultado.erros);
      if (ok) resultado.inseridos += 1;
      continue;
    }
  }

  // Insert em lote dos 'novo'/'disponivel'.
  //
  // Se o lote inteiro falhar, reinsere LINHA A LINHA. Desde a trava do NR no
  // banco (migration 20260809d), uma única linha cujo NR foi tabulado por
  // outro operador entre a classificação e a gravação derruba o INSERT
  // inteiro — e sem este retry as outras 49 linhas boas iriam junto. Assim só
  // a linha conflitante é reportada, com o número da linha da planilha.
  for (let i = 0; i < paraInserirSimples.length; i += BATCH) {
    const fatia = paraInserirSimples.slice(i, i + BATCH);
    const lote  = fatia.map(p => p.registro) as AcordoInsert[];
    const { error, data } = await supabase.from('acordos').insert(lote).select('id');
    if (!error) {
      resultado.inseridos += data?.length ?? lote.length;
      continue;
    }

    for (const p of fatia) {
      const { error: errLinha } = await supabase
        .from('acordos')
        .insert(p.registro as AcordoInsert);
      if (errLinha) {
        resultado.erros.push(`Linha ${p.linhaOriginal}: ${errLinha.message}`);
      } else {
        resultado.inseridos += 1;
      }
    }
  }

  // ── Resumo da importação ───────────────────────────────────────────────────
  //
  // Cada acordo inserido gera seu próprio log pela trigger do banco. O que
  // nenhuma trigger consegue enxergar é a IMPORTAÇÃO como evento: quantas linhas
  // o arquivo tinha, quantas entraram, quantas foram barradas e por quê. É esse
  // resumo que responde "por que só 380 dos 500 acordos apareceram" — a pergunta
  // que hoje só se responde repetindo a importação.
  await registrarLog({
    acao: resultado.erros.length > 0 ? 'importacao_falhou' : 'importacao_concluida',
    categoria: 'importacao',
    severidade: resultado.erros.length > 0 ? 'aviso' : 'info',
    descricao:
      `Importou planilha de acordos: ${resultado.inseridos} de ${params.payloads.length} linha(s) `
      + `gravada(s)`
      + (resultado.bloqueados.length > 0 ? `, ${resultado.bloqueados.length} bloqueada(s)` : '')
      + (resultado.erros.length > 0 ? `, ${resultado.erros.length} com erro` : ''),
    empresaId: params.empresaId,
    tabela: 'acordos',
    alvoTipo: 'acordo',
    origem: 'importacao',
    detalhes: {
      linhas_no_arquivo: params.payloads.length,
      inseridos: resultado.inseridos,
      bloqueados: resultado.bloqueados.length,
      erros: resultado.erros.length,
      // Só as 20 primeiras de cada: a lista completa pode ter centenas de itens,
      // e quem investiga precisa do padrão, não do despejo.
      motivos_bloqueio: resultado.bloqueados.slice(0, 20)
        .map(b => `Linha ${b.linhaOriginal} (${b.nr}): ${b.motivo}`),
      primeiros_erros: resultado.erros.slice(0, 20),
      autorizacoes_de_lider: params.linhasAutorizadas.size,
      autorizado_por: params.autorizador?.nome ?? null,
      operador: params.operadorAtual.nome,
    },
  });

  return resultado;
}

/** Os dados do acordo no formato das funções de vínculo do banco. */
function dadosDoVinculo(p: PayloadAcordoImport) {
  const r = p.registro;
  const texto = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    valor:       Number(r.valor) || 0,
    vencimento:  texto(r.vencimento),
    nomeCliente: texto(r.nome_cliente),
    tipo:        texto(r.tipo) || 'boleto',
    nrCliente:   texto(r.nr_cliente),
    instituicao: texto(r.instituicao),
    whatsapp:    texto(r.whatsapp) || null,
    parcelas:    Number(r.parcelas) || 1,
  };
}

/** ── CASO A: insere como EXTRA. ──────────────────────────────────────
 *  Com `donoAtual` → extra vinculado ao DIRETO do outro operador.
 *  Sem `donoAtual` (extra órfão, vindo da aba EXTRA) → extra sem vínculo;
 *  quando alguém tabular o direto correspondente, o fluxo padrão de
 *  autorização por líder cuida da vinculação. */
async function aplicarCasoA(
  p: PayloadAcordoImport,
  classif: ClassificacaoNR,
  params: ProcessarBatchParams,
  erros: string[],
): Promise<boolean> {
  const dono = classif.donoAtual;

  const registro = {
    ...p.registro,
    tipo_vinculo:          'extra',
    vinculo_operador_id:   dono?.operadorId   ?? null,
    vinculo_operador_nome: dono?.operadorNome ?? null,
  };

  const { data: novo, error: errInsert } = await supabase
    .from('acordos').insert(registro as AcordoInsert).select('id').single();
  if (errInsert || !novo) {
    erros.push(`Linha ${p.linhaOriginal} (EXTRA): ${errInsert?.message ?? 'o acordo não foi gravado'}`);
    return false;
  }

  // Extra órfão: nada a vincular/notificar ainda.
  if (!dono) return true;

  // Referencia o acordo EXTRA no DIRETO do outro operador.
  const errVinculo = await vincularExtraAoDireto({
    diretoId:          dono.acordoId,
    extraOperadorId:   params.operadorAtual.id,
    extraOperadorNome: params.operadorAtual.nome,
    ...dadosDoVinculo(p),
  });
  if (errVinculo) {
    // Igual à tela: sem o vínculo não fica meia dupla gravada.
    await supabase.from('acordos').delete().eq('id', novo.id);
    erros.push(`Linha ${p.linhaOriginal} (EXTRA, vínculo com ${dono.operadorNome}): ${errVinculo.message}`);
    return false;
  }
  await criarNotificacao({
    usuario_id: dono.operadorId,
    titulo:     '📎 Novo acordo EXTRA vinculado ao seu',
    mensagem:
      `O ${params.labelNr} "${p.nr}" (${p.nomeCliente || '—'}) ` +
      `agora possui um acordo EXTRA tabulado via importação por ${params.operadorAtual.nome}. ` +
      `O seu acordo (Direto) continua ativo normalmente.`,
    empresa_id: params.empresaId,
  });

  return true;
}

/** ── CASO B cruzado: operador atual NÃO tem lógica, dono TEM. ────────
 *  Novo acordo entra como DIRETO e o do outro operador é rebaixado a EXTRA. */
async function aplicarCasoBCruzado(
  p: PayloadAcordoImport,
  classif: ClassificacaoNR,
  params: ProcessarBatchParams,
  erros: string[],
): Promise<boolean> {
  const dono = classif.donoAtual;
  if (!dono) { erros.push(`Linha ${p.linhaOriginal}: dono ausente no Caso B`); return false; }

  // 1 e 2. O acordo anterior vira EXTRA e solta o NR, juntos, no banco.
  const errRebaixar = await converterParaExtra({
    acordoId:               dono.acordoId,
    novoDiretoOperadorId:   params.operadorAtual.id,
    novoDiretoOperadorNome: params.operadorAtual.nome,
    ...dadosDoVinculo(p),
  });
  if (errRebaixar) {
    erros.push(`Linha ${p.linhaOriginal} (rebaixar o acordo de ${dono.operadorNome}): ${errRebaixar.message}`);
    return false;
  }

  // 3. Inserir novo acordo como DIRETO vinculado ao antigo EXTRA.
  const registroDireto = {
    ...p.registro,
    tipo_vinculo:          'direto',
    vinculo_operador_id:   dono.operadorId,
    vinculo_operador_nome: dono.operadorNome,
  };
  const { error: errInsert } = await supabase.from('acordos').insert(registroDireto as AcordoInsert);
  if (errInsert) {
    erros.push(`Linha ${p.linhaOriginal} (DIRETO): ${errInsert.message}`);
    return false;
  }

  await criarNotificacao({
    usuario_id: dono.operadorId,
    titulo:     'Seu acordo foi convertido em EXTRA',
    mensagem:
      `O ${params.labelNr} "${p.nr}" (${p.nomeCliente || '—'}) ` +
      `foi tabulado como DIRETO via importação por ${params.operadorAtual.nome}. ` +
      `Seu acordo continua ativo, porém agora como EXTRA vinculado a ele.`,
    empresa_id: params.empresaId,
  });

  return true;
}

/** ── CASO C: duplicado autorizado por líder. Transferência completa. ── */
async function aplicarCasoC(
  p: PayloadAcordoImport,
  classif: ClassificacaoNR,
  params: ProcessarBatchParams,
  erros: string[],
): Promise<boolean> {
  const dono = classif.donoAtual;
  const autorizador = params.autorizador;
  if (!dono || !autorizador) {
    erros.push(`Linha ${p.linhaOriginal}: faltam dados para autorização`);
    return false;
  }

  // 1. Cópia na Lixeira e exclusão do anterior, juntas, no banco e com a sessão
  //    do líder. Deu errado: nada saiu do lugar, e a linha não entra.
  const anterior = await transferirAcordoNoServidor({
    acordoId:       dono.acordoId,
    novoOperadorId: params.operadorAtual.id,
    token:          autorizador.token,
  });
  if (!anterior.ok) {
    erros.push(`Linha ${p.linhaOriginal} (transferência): ${mensagemErroTransferencia(anterior.erro)}`);
    return false;
  }

  // 2. Inserir novo acordo.
  const { error: errInsert } = await supabase.from('acordos').insert(p.registro as AcordoInsert);
  if (errInsert) {
    erros.push(
      `Linha ${p.linhaOriginal}: o ${params.labelNr} ${p.nr} já saiu de ${dono.operadorNome} (cópia na Lixeira), `
      + `mas o acordo novo não foi gravado: ${errInsert.message}. Lance este acordo à mão.`,
    );
    return false;
  }

  // 3. Registro na trilha de auditoria.
  //
  // As triggers do banco registram o delete e o insert; o que só este ponto sabe
  // é que a troca de titularidade veio de uma PLANILHA e foi autorizada por um
  // líder — os dois fatos que alguém vai procurar quando contestar a comissão.
  await registrarLog({
    acao:       'acordo_transferido',
    categoria:  'importacao',
    severidade: 'aviso',
    descricao:
      `Transferiu o NR ${p.nr} de ${dono.operadorNome ?? 'outro operador'} para `
      + `${params.operadorAtual.nome} durante importação de planilha, autorizado por ${autorizador.nome}`,
    empresaId:  params.empresaId,
    tabela:     'acordos',
    registroId: dono.acordoId,
    alvoTipo:   'acordo',
    alvoRotulo: `NR ${p.nr} — ${anterior.nome_cliente ?? p.nomeCliente}`,
    origem:     'importacao',
    detalhes: {
      nr:                p.nr,
      nome_cliente:      anterior.nome_cliente ?? p.nomeCliente,
      valor:             anterior.valor ?? null,
      vencimento:        anterior.vencimento ?? null,
      status_anterior:   anterior.status ?? null,
      aprovado_por:      autorizador.nome,
      aprovado_por_id:   autorizador.uid,
      operador_anterior: dono.operadorId,
      operador_anterior_nome: dono.operadorNome,
      operador_novo:     params.operadorAtual.id,
      operador_novo_nome: params.operadorAtual.nome,
      linha_planilha:    p.linhaOriginal,
    },
  });

  // 4. Notificar operador anterior.
  await criarNotificacao({
    usuario_id: dono.operadorId,
    titulo:     'Acordo transferido pelo líder (importação)',
    mensagem:
      `O ${params.labelNr} "${p.nr}" (${anterior.nome_cliente ?? p.nomeCliente}) ` +
      `foi transferido para ${params.operadorAtual.nome} ` +
      `via importação de planilha com autorização de ${autorizador.nome}. ` +
      `Seu acordo foi movido para a lixeira.`,
    empresa_id: params.empresaId,
  });

  return true;
}
