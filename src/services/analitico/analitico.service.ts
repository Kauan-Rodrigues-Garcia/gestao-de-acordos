/**
 * analitico.service.ts
 * CRUD e lógica de negócio para analitico_recebimentos (PaguePlay).
 *
 * Responsabilidades:
 *  • Merge incremental ao confirmar importação
 *  • Busca com filtros (mes, operador)
 *  • Marcar visto
 *  • Verificar status de tabulação (nao_tabulado | tabulado | divergente)
 *  • Tabular caso divergente (remove do outro operador, notifica, loga)
 *  • Remover linhas individuais ou em lote (operadores não encontrados)
 */

import { supabase } from '@/lib/supabase';
import type { AnaliticoRecebimento, AnaliticoDashboardLinha, StatusTabulacaoAnalitico } from '@/lib/supabase';
import { registrarLog } from '@/services/logs.service';
import { mesReferencia } from './analiticoComum';
import {
  montarOrigens, totalLiquido, totalExcluido, origemDaLinha, origemConta,
  type ExclusoesPorSetor, type OrigemDoAcumulado,
} from './composicaoAcumulado';
import {
  aplicarFantasmas, creditosDeOrigem,
  type FantasmaTransferencia, type MarcaTransferido,
  type CreditoDeOrigem, type RecebidoForaDoSetor,
} from './fantasmaTransferencia';
import { chavePessoaSetor } from './escopoAnalitico';
import { equipesLideradasPorPessoa, equipesDaPessoa } from '@/services/equipes/equipeDoLider';
import { buscarEquipeMembros } from '@/services/equipes/equipeMembros';
import { liderNaoContaEmEquipeDeAlternativo } from './liderEmAlternativo';
// Ajuste manual não vem de relatório: o H.O. dele sai do percentual configurado.
import { ROTULO_AJUSTE } from '@/lib/formasPagamento';
import { getConfiguredTenantSlug } from '@/lib/tenant';
import { isPaguePlay } from '@/lib/index';
import {
  somasPorOperador, ajustesComoLinhas, ajustesComoRecebimentos, ajustesDoMes, ajustesSemPessoa,
} from './ajusteManual.service';
import { primeiroDiaDoMes, ultimoDiaDoMes, ehMesAtual } from '@/lib/mesReferencia';
import { ROTA_ANALITICO } from '@/lib/notificacoes-rota';
import { idsDaEmpresa } from '@/services/notificacoes.service';
import { tabelaSemTipo, rpcSemTipo } from '@/lib/supabaseSemTipo';
import type { LinhaRelatorio } from './analiticoComum';
import { invalidarCache, lerComCache } from '@/lib/cacheCurto';
import { prefixoCacheDoSinal } from '@/lib/sinais';
import { chaveComposicao, invalidarComposicaoEquipes, PREFIXO_COMPOSICAO, VALIDADE_COMPOSICAO_MS } from './composicaoCache';
import { buscarPessoasDoRetrato } from './pessoasDoMes';
import { alcanceDaRemocao, linhaNoAlcance, type DivisoesDaImportacao } from './remocaoPorDivisao';

// ── Helpers internos ──────────────────────────────────────────────────────────

/** Formata Date para 'yyyy-MM-dd' */
function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

/** Normaliza código (remove zeros à esquerda? Não — PaguePlay usa código como veio) */
function normCodigo(c: string): string {
  return c.trim();
}

// ── Paginação ────────────────────────────────────────────────────────────────

/** Limite padrão de linhas por resposta do PostgREST (`max_rows`). */
export const PAGE_SUPABASE = 1000;

/** Quantas páginas buscar simultaneamente por onda. */
const PAGINAS_EM_PARALELO = 4;

interface RespostaPagina<T> {
  data:  T[] | null;
  error: string | null;
}

/**
 * Busca todas as páginas de uma consulta, em ONDAS PARALELAS.
 *
 * A versão anterior era um `while (true)` estritamente serial: cada bloco de
 * 1000 linhas só era pedido depois que o anterior voltava. Com 20 mil linhas
 * isso são 20 idas e voltas em fila, e o tempo total é 20 × latência mesmo com
 * o banco respondendo rápido.
 *
 * Aqui a primeira página é buscada sozinha (o caso comum — mês pequeno — termina
 * em uma requisição) e, se ela vier cheia, as seguintes são pedidas em ondas de
 * `PAGINAS_EM_PARALELO`. Para 20 páginas: 1 + 5 ondas = 6 esperas em vez de 20.
 *
 * Não usa `count` de propósito: `count: 'exact'` faz o Postgres materializar o
 * conjunto inteiro só para informar o total (o mesmo agravante que a migration
 * 20260726a apontou), e `planned` é estimativa — arriscado quando o número é
 * usado para decidir se ainda falta página, porque errar para baixo PERDE
 * linhas e o total exibido fica menor que o relatório, sem nenhum sintoma.
 *
 * Detectar o fim por página incompleta é exato: com a paginação por range, se a
 * página k volta com menos de PAGE linhas, não existe página k+1 com dados.
 *
 * ## ⚠️ CONTRATO: `buscarPagina` TEM que ordenar por uma chave ÚNICA
 *
 * Cada página é uma consulta INDEPENDENTE. Sem `ORDER BY` — ou com um `ORDER BY`
 * que empata, como `data_pagamento` num mês em que centenas de linhas caem no
 * mesmo dia — o Postgres não promete a mesma ordem entre duas execuções. Duas
 * páginas então se sobrepõem e um pedaço do meio some: o total sai ora maior,
 * ora menor, e MUDA a cada carregamento da tela.
 *
 * Foi exatamente o que aconteceu na BookPlay em 12/08/2026: o card "Total
 * recebido" do Play 5 mostrou R$ 220.034,54, R$ 170.691,84 e R$ 93.772,00 em
 * carregamentos seguidos, para um relatório de R$ 143.114,70. Aqui em paralelo
 * é pior que serial, porque as 4 páginas da onda saem ao mesmo tempo.
 *
 * `.order('id')` no fim da consulta resolve: `id` é a PK, é única, e a ordem
 * total torna o range determinístico. Ordenar por qualquer outra coisa exige
 * `id` como último critério de desempate.
 */
export async function paginarParalelo<T>(
  buscarPagina: (de: number, ate: number) => Promise<RespostaPagina<T>>,
): Promise<{ data: T[]; error: string | null }> {
  const primeira = await buscarPagina(0, PAGE_SUPABASE - 1);
  if (primeira.error) return { data: [], error: primeira.error };

  const tudo: T[] = [...(primeira.data ?? [])];
  if (tudo.length < PAGE_SUPABASE) return { data: tudo, error: null };

  let proximo = PAGE_SUPABASE;
  for (;;) {
    const faixas: Array<[number, number]> = [];
    for (let i = 0; i < PAGINAS_EM_PARALELO; i++) {
      const de = proximo + i * PAGE_SUPABASE;
      faixas.push([de, de + PAGE_SUPABASE - 1]);
    }

    const lotes = await Promise.all(faixas.map(([de, ate]) => buscarPagina(de, ate)));

    const comErro = lotes.find(l => l.error);
    if (comErro) return { data: [], error: comErro.error };

    const paginas = lotes.map(l => l.data ?? []);
    for (const p of paginas) tudo.push(...p);

    // Qualquer página incompleta na onda significa que o conjunto acabou.
    if (paginas.some(p => p.length < PAGE_SUPABASE)) return { data: tudo, error: null };

    proximo += PAGINAS_EM_PARALELO * PAGE_SUPABASE;
  }
}

// ── Resolução de operadores ───────────────────────────────────────────────────

export interface OperadorResolvidoMap {
  [usuario: string]: string | null; // usuario → perfil.id ou null se não encontrado
}

export interface PerfilResumido {
  id: string;
  usuario: string;
  nome: string;
}

export interface OperadorMatchDetalhe {
  id: string;
  usuarioDB: string;  // username exato como está no banco
  nome: string;
}

export interface ResultadoResolucao {
  map: OperadorResolvidoMap;
  matches: Record<string, OperadorMatchDetalhe | null>;
  todosPerfis: PerfilResumido[];
}

/**
 * Busca perfis da empresa e resolve os operadores do arquivo de forma case-insensitive.
 * Retorna o mapa de ids, os detalhes de cada match (para exibição) e todos os perfis
 * ativos da empresa (para seleção manual dos não encontrados).
 */
export async function resolverOperadores(
  empresaId: string,
  usuarios: string[],
): Promise<ResultadoResolucao> {
  /*
   * Desligado ENTRA na resolução — 19/08/2026, mesma decisão de
   * `buscarComposicaoAoVivo`.
   *
   * `definirSituacao` zera `perfis.ativo` ao desligar. Com o filtro antigo, o
   * login de quem foi desligado no meio do mês deixava de casar com a linha do
   * relatório do ERP: o valor caía em "operador não encontrado" e só entrava na
   * equipe se alguém reparasse e vinculasse à mão. A regra combinada é que o
   * recebimento do desligado continua contando na equipe e no setor, inclusive
   * o que entra depois do desligamento.
   *
   * `arquivado` NAO filtra aqui.
   *
   * Esta funcao casa o nome do relatorio com o perfil na hora da IMPORTACAO, e
   * atribuicao nao e visibilidade: importar agosto em setembro tem de continuar
   * achando quem trabalhou em agosto, mesmo ja arquivado. Excluindo, as linhas
   * dessa pessoa viravam orfas e o dinheiro dela saia de qualquer equipe.
   *
   * Quem decide o que aparece na tela sao as consultas de composicao, que
   * conhecem o mes em foco. Esta aqui so precisa acertar a pessoa.
   */
  const [{ data }, { data: transferidos }] = await Promise.all([
    supabase
      .from('perfis')
      .select('id, usuario, nome, arquivado')
      .eq('empresa_id', empresaId)
      .order('nome'),
    /*
     * Quem trocou de EMPRESA no meio do mês — 08/09/2026, mesma decisão do
     * desligado e do arquivado logo acima, pelo mesmo motivo.
     *
     * O transferido continua cobrando a carteira da origem o mês inteiro e
     * continua saindo no relatório dela. Mas `perfis` filtra por empresa, então
     * o login dele parava de casar e as linhas viravam órfãs — sem operador,
     * sem equipe, e o líder da origem perdia o número da pessoa de vista.
     *
     * Não dá para pedir os dois pelo cliente: a policy `perfis_select` exige
     * `fn_can_access_empresa`, e quem importa na origem não alcança o perfil na
     * empresa nova. Daí a RPC (migration 20260908150000), que devolve só id,
     * usuario e nome, e só de quem esta empresa já registrou em
     * `perfis_transferencias` com fantasma de pé.
     *
     * Falha da RPC (migration pendente) devolve lista vazia: a importação volta
     * ao comportamento anterior em vez de quebrar.
     */
    rpcSemTipo<{ id: string; usuario: string | null; nome: string | null }[]>(
      'fn_operadores_transferidos', { p_empresa_id: empresaId },
    ),
  ]);

  const todosPerfis: PerfilResumido[] = (data ?? [])
    .map(p => ({
      id:      p.id,
      usuario: p.usuario ?? '',
      nome:    p.nome ?? '',
    }));

  // Índice lowercase → perfil completo para comparação case-insensitive
  const dbIndex: Record<string, PerfilResumido> = {};
  for (const p of todosPerfis) {
    if (p.usuario) dbIndex[p.usuario.toLowerCase()] = p;
  }

  /*
   * Os transferidos entram como ÚLTIMO recurso, nunca por cima.
   *
   * Um login reaproveitado por outra pessoa na empresa atual tem que continuar
   * casando com quem está aqui hoje — a origem é a exceção, não a regra.
   *
   * Eles ficam de fora de `todosPerfis` de propósito: aquela lista alimenta o
   * seletor manual de "operador não encontrado", e quem já casa sozinho não
   * precisa aparecer ali. Pôr gente de outra empresa naquele menu mudaria o que
   * a tela oferece, sem ninguém ter pedido.
   */
  for (const p of (transferidos ?? [])) {
    const login = (p.usuario ?? '').toLowerCase();
    if (!login || dbIndex[login]) continue;
    dbIndex[login] = { id: p.id, usuario: p.usuario ?? '', nome: p.nome ?? '' };
  }

  const map: OperadorResolvidoMap = {};
  const matches: Record<string, OperadorMatchDetalhe | null> = {};

  for (const u of usuarios) {
    const found = dbIndex[u.toLowerCase()] ?? null;
    map[u]     = found?.id ?? null;
    matches[u] = found ? { id: found.id, usuarioDB: found.usuario, nome: found.nome } : null;
  }

  return { map, matches, todosPerfis };
}

// ── Importação (merge incremental) ────────────────────────────────────────────

export interface ResultadoImportacao {
  inseridos: number;
  duplicados: number;
  /** Linhas já existentes cujo valor foi corrigido para cima (novas parcelas
   *  do mesmo NR desde a última importação). */
  atualizados: number;
  /** Linhas antigas que já não existem no relatório mensal completo. */
  removidos: number;
  /**
   * Linhas que já estavam no banco e ganharam o "Tipo comissão" agora.
   *
   * Opcional para não obrigar quem só monta um resultado vazio em teste. Ver o
   * bloco de preenchimento em `importarLoteAnalitico`.
   */
  tiposPreenchidos?: number;
  /**
   * Este setor/mês já é do relatório 59?
   *
   * Não muda nada do que foi gravado — o 58 alimenta igual. Serve para a tela
   * dizer que aqueles números ainda vão passar pela conferência do 59 na
   * próxima entrada dele, que é quando a diferença de data entre as duas fontes
   * se resolve. Ver `fn_analitico_fonte_do_setor`.
   */
  sincronizadoPelo59?: boolean;
  /**
   * Linhas do arquivo que NÃO foram gravadas porque o mês já é do 59: dias que
   * o 59 já cobriu, ou NR+dia que o 59 já trouxe. Ver `linhasDo58NoMesDo59`.
   */
  ignoradasPelo59?: number;
  /**
   * Linhas do arquivo que NÃO foram gravadas porque o OUTRO relatório do setor
   * já trouxe o mesmo NR no mesmo dia: o 994 diante do 58/59, ou o 58 diante do
   * 994. Ver `PROCEDENCIA_994`.
   */
  ignoradasPorOutroRelatorio?: number;
  erros: string[];
}

/**
 * A procedência do relatório 994 — a Retenção do Jornada (migration
 * 20261027210000).
 *
 * O Jornada tem dois relatórios no mesmo setor/mês: o 58 (os operadores) e o
 * 994 (a Retenção, que o 58 descarta). Cada um é o retrato completo do que é
 * dele, e por isso cada um só remove, reconcilia e sobrepõe a própria
 * procedência. E um confere o outro: NR+dia que um já gravou o outro não grava
 * de novo — os dois relatórios podem trazer o mesmo pagamento, e ele contaria
 * duas vezes.
 *
 * Desde 28/10/2026 (20261028150000) o 994 é DONO da Retenção: quem está no 994
 * do mês é lido só dele, no setor da importação, e a sincronização do 59 não
 * mexe nessas pessoas. Quem grava é `importarLote994`, não esta função. Aqui
 * a procedência continua servindo ao 58, que não grava NR+dia do 994.
 */
export const PROCEDENCIA_994 = 'relatorio_994';
export type ProcedenciaImportada = 'relatorio_58' | typeof PROCEDENCIA_994;

type GrupoRelatorioAnalitico = {
  operador_usuario: string;
  codigo: string;
  mes_referencia: string;
};

/**
 * A chave do GRUPO: uma pessoa, um NR, um mês.
 *
 * É o alvo da reconciliação de valor — ela compara o total do relatório com o
 * total do banco para o mesmo NR e ajusta a diferença. Aqui a data fica de fora
 * de propósito: o mesmo NR pode ser pago em vários dias, e a reconciliação
 * precisa enxergar o conjunto.
 */
const chaveGrupoAnalitico = (r: GrupoRelatorioAnalitico) =>
  `${r.operador_usuario}::${r.codigo}::${r.mes_referencia}`;

type LinhaRelatorioAnalitico = GrupoRelatorioAnalitico & {
  data_pagamento: string;
  forma_pagamento: string;
};

/**
 * A chave da LINHA, idêntica à de `idx_analitico_unicidade`.
 *
 * ⚠️ Esta e a chave de inserção têm de ser a mesma coisa. Quando divergiram,
 * dinheiro foi contado duas vezes.
 *
 * O que acontecia: a inserção era por LINHA (codigo, data, forma, operador) e a
 * remoção era por GRUPO (operador, codigo, mês). Uma linha cujo dia sumiu do
 * arquivo SOBREVIVIA — bastava outra linha do mesmo NR/mês estar presente — e a
 * linha nova, com a data nova, entrava do lado dela.
 *
 * Medido em agosto/2026, Receptivo: R$ 698,43 duplicados em três NRs
 * (12984182, 13000560, 13012299). Em todos, o ERP moveu uma parcela de dia entre
 * dois exports: 483,25 em 01/08 continuou lá, e 259,15 entrou em 03/08.
 *
 * O raio da mudança é pequeno — em agosto e setembro juntos, só 17 grupos têm
 * linhas em dias diferentes, e 3 deles são justamente os duplicados. Num arquivo
 * completo nada a mais é removido: toda linha do banco veio daquele arquivo.
 */
const chaveLinhaAnalitico = (r: LinhaRelatorioAnalitico) =>
  `${chaveGrupoAnalitico(r)}::${r.data_pagamento}::${r.forma_pagamento}`;

/**
 * IDs do mesmo empresa/setor/mês que sobraram fora do relatório completo.
 *
 * Compara por LINHA, e não por grupo — ver `chaveLinhaAnalitico` para o porquê
 * e para o que custou descobrir isso.
 *
 * ## O 58 só apaga o que o 58 trouxe
 *
 * Esta função trata o arquivo como retrato completo do mês: o que não está nele
 * é removido. Isso vale para o que veio do próprio 58 — e só.
 *
 * A partir do momento em que o 59 escrever nesta tabela (Fase 7) e em que
 * houver correção manual (Fase 4), uma linha de outra procedência ausente do
 * arquivo do 58 não significa «foi estornada»; significa que o 58 nunca soube
 * dela. Apagá-la seria perda de dado sem volta: o 58 não tem como reimportar o
 * que não é dele.
 *
 * O precedente existe e foi caro. Uma importação de um 58 antigo apagou 413
 * linhas e R$ 175.768,38 em silêncio — naquele caso deu para recuperar
 * reimportando o arquivo novo, porque tudo ali era do 58. Com linha do 59 no
 * meio, não daria.
 *
 * A guarda está em dois lugares de propósito: a consulta do banco já filtra
 * `procedencia = 'relatorio_58'`, e aqui a regra fica escrita e testada. Linha
 * sem o campo é tratada como do 58 — é o que toda linha era antes da coluna
 * existir (migration 20260914010002).
 */
export function idsAusentesDoRelatorioMensal(
  existentes: Array<LinhaRelatorioAnalitico & { id: string; procedencia?: string }>,
  relatorio: LinhaRelatorioAnalitico[],
  /** O 994 também é retrato completo — do que é dele. Ver `PROCEDENCIA_994`. */
  procedencia: ProcedenciaImportada = 'relatorio_58',
): string[] {
  const presentes = new Set(relatorio.map(chaveLinhaAnalitico));
  return existentes
    .filter(linha => (linha.procedencia ?? 'relatorio_58') === procedencia)
    .filter(linha => !presentes.has(chaveLinhaAnalitico(linha)))
    .map(linha => linha.id);
}

/** O dia (`yyyy-MM-dd`) em São Paulo, deslocado em dias. A sincronização do 59 usa o mesmo fuso. */
export function diaLocalSP(deslocamento = 0, agora: Date = new Date()): string {
  const hoje = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(agora);
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deslocamento);
  return d.toISOString().slice(0, 10);
}

/**
 * De que dia em diante o 58 grava num mês do 59.
 *
 * ## Pelo que o 59 trouxe, não pelo relógio (09/11/2026)
 *
 * Até aqui era sempre ONTEM. Isso supunha o 59 no máximo uma hora atrás — e o
 * robô parou em 06/11 às 13h30. O 58 de 09/11 já não gravava a tarde de 06/11
 * nem o sábado 07/11, que o 59 também não tinha: o Play 3 ficou R$ 42.288,99
 * abaixo do relatório (R$ 128.678,23 × R$ 170.967,22), exatamente esses dois
 * pedaços. A regra da casa é «o 58 entra tudo, o 59 sincroniza».
 *
 * Agora a janela começa no ÚLTIMO DIA QUE O 59 TROUXE, quando ele está atrás
 * de ontem. Com o robô em dia, o último dia é hoje e nada muda. O dia em que o
 * 59 parou entra também: ele pode ter vindo pela metade, e o NR+dia que o 59
 * já tem continua de fora.
 *
 * `ultimoDiaDo59` nulo (o 59 ainda não escreveu nada no mês, ou a leitura não
 * respondeu) = o mês todo — o 58 grava tudo e a sincronização acerta depois.
 */
export function inicioDaJanelaDo58(ontem: string, ultimoDiaDo59: string | null, mes: string): string {
  if (!ultimoDiaDo59) return mes;
  return ultimoDiaDo59 < ontem ? ultimoDiaDo59 : ontem;
}

/**
 * O que o 58 grava num mês que já é do 59.
 *
 * Mês do 58: tudo, como sempre. Mês do 59: só a linha da janela
 * (`inicioDaJanelaDo58`) cujo NR+dia o 59 ainda não tem — a mesma regra com
 * que a sincronização do 59 decide qual linha do 58 sobrevive (20260928200000,
 * e 20261109103000 para a janela). Qualquer outra seria apagada ou reescrita
 * por ela na entrada seguinte.
 *
 * `desde`: um dia para todos os meses, ou o dia de cada mês do 59. Mês do 59
 * fora do mapa entra inteiro — na dúvida, o 58 grava.
 *
 * `jaNo59` = chaves `codigo::data_pagamento` presentes no 59 a partir da janela.
 */
export function linhasDo58NoMesDo59<T extends { codigo: string; data_pagamento: string; mes_referencia: string }>(
  linhas: readonly T[],
  mesesDo59: ReadonlySet<string>,
  desde: string | ReadonlyMap<string, string>,
  jaNo59: ReadonlySet<string>,
): T[] {
  const inicio = (mes: string) => (typeof desde === 'string' ? desde : desde.get(mes) ?? mes);
  return linhas.filter(l =>
    !mesesDo59.has(l.mes_referencia)
    || (l.data_pagamento >= inicio(l.mes_referencia) && !jaNo59.has(`${l.codigo}::${l.data_pagamento}`)));
}

/**
 * O último dia de pagamento que o 59 escreveu no analítico neste mês.
 *
 * É a cobertura do lote vigente vista pelo analítico: o robô sobe o 59 de hora
 * em hora, e o maior `data_pagamento` dele é até onde o ERP foi. A leitura
 * respeita o RLS de quem importa — para um líder, o próprio setor —, o que no
 * máximo adianta a janela (grava mais), nunca a encurta.
 *
 * `null` = o 59 não tem linha no mês, ou a leitura falhou.
 */
async function ultimoDiaDo59(empresaId: string, mes: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('analitico_recebimentos')
    .select('data_pagamento')
    .eq('empresa_id', empresaId)
    .eq('mes_referencia', mes)
    .in('procedencia', ['relatorio_59', 'contribuicao_59'])
    .order('data_pagamento', { ascending: false })
    .limit(1);
  if (error) {
    console.warn('[analitico] último dia do 59 não lido:', error.message);
    return null;
  }
  return (data as { data_pagamento: string }[] | null)?.[0]?.data_pagamento ?? null;
}

/**
 * NR+dia que o 59 já gravou no analítico, de `desde` em diante, para estes NRs.
 * `null` = a leitura falhou (quem chama não recorta).
 */
async function nrDiaJaNo59(
  empresaId: string, codigos: readonly string[], desde: string,
): Promise<Set<string> | null> {
  const unicos = [...new Set(codigos)];
  const chaves = new Set<string>();
  const FATIA = 200;
  for (let i = 0; i < unicos.length; i += FATIA) {
    const fatia = unicos.slice(i, i + FATIA);
    const { data, error } = await paginarParalelo<{ codigo: string; data_pagamento: string }>(async (de, ate) => {
      const r = await supabase
        .from('analitico_recebimentos')
        .select('codigo, data_pagamento')
        .eq('empresa_id', empresaId)
        .in('procedencia', ['relatorio_59', 'contribuicao_59'])
        .gte('data_pagamento', desde)
        .in('codigo', fatia)
        .order('id', { ascending: true })
        .range(de, ate);
      return { data: (r.data as unknown as { codigo: string; data_pagamento: string }[]) ?? [], error: r.error?.message ?? null };
    });
    if (error) return null;
    for (const l of data) chaves.add(`${l.codigo}::${l.data_pagamento}`);
  }
  return chaves;
}

/**
 * `codigo` → "Tipo comissão" do relatório, só para os NRs que a resposta é ÚNICA.
 *
 * Existe para consertar um buraco do `ignoreDuplicates: true` do upsert: linha
 * que JÁ ESTÁ no banco é descartada inteira, então a coluna `tipo_comissao`
 * (migration 20260813a) nunca chegava nas linhas importadas antes dela. O
 * comentário do desenho dizia "reimportar o relatório preenche `tipo_comissao`
 * e a cobertura sobe sozinha" — não subia: reimportar não mudava nada.
 *
 * O efeito, medido no Receptivo em 2026-08: das 2.934 linhas do mês, 2.535
 * tinham sido importadas em 12/08 (antes da coluna existir) e ficaram `NULL`
 * para sempre. Para o operador da tela, 200 dos 231 pagamentos caíam em "Sem
 * vínculo definido" — R$ 60.637,66 de R$ 69.949,23 — enquanto o relatório de
 * origem sabia, linha a linha, quais eram Direto e quais eram Extra.
 *
 * NR ambíguo (o mesmo `codigo` aparecendo como Extra numa linha e Integral em
 * outra) fica de FORA do mapa: preencher com um dos dois seria escolher no
 * escuro, e "não sei" já tem representação própria na tela.
 */
export function mapearTipoComissaoPorCodigo(
  linhas: ReadonlyArray<{ codigo: string; tipo_comissao?: string | null }>,
): Map<string, string> {
  const porCodigo = new Map<string, string>();
  const ambiguos  = new Set<string>();

  for (const l of linhas) {
    const tipo = (l.tipo_comissao ?? '').trim();
    if (!tipo) continue;
    const codigo = normCodigo(l.codigo);
    if (!codigo) continue;

    const jaVisto = porCodigo.get(codigo);
    if (jaVisto === undefined) porCodigo.set(codigo, tipo);
    else if (jaVisto !== tipo) ambiguos.add(codigo);
  }

  for (const c of ambiguos) porCodigo.delete(c);
  return porCodigo;
}

export interface OpcoesImportacaoAnalitico {
  /**
   * BookPlay/Receptivo: remove do mesmo setor/mês registros antigos que não
   * aparecem mais no relatório 58 completo. Desligado por padrão para preservar
   * importações parciais, como as da PaguePlay.
   */
  sincronizarAusentesDoSetor?: boolean;
  /** De qual relatório vêm as linhas. Padrão: o 58. Ver `PROCEDENCIA_994`. */
  procedencia?: ProcedenciaImportada;
  /**
   * As divisões do setor da importação (`carregarDivisoesDaImportacao`). Com
   * elas, o 58 de uma divisão só remove ausentes da própria divisão — ver
   * `remocaoPorDivisao.ts`. Sem o campo, remove do setor inteiro, como antes.
   */
  divisoes?: DivisoesDaImportacao;
}

/**
 * Um relatório confere o outro: tira do lote o NR+dia que o outro já gravou.
 *
 * `jaGravadas` = chaves `codigo::data_pagamento` do outro relatório. Pura, para
 * o teste fixar a regra sem banco.
 */
export function semOQueOutroRelatorioTrouxe<T extends { codigo: string; data_pagamento: string }>(
  linhas: readonly T[],
  jaGravadas: ReadonlySet<string>,
): T[] {
  return linhas.filter(l => !jaGravadas.has(`${l.codigo}::${l.data_pagamento}`));
}

/**
 * NR+dia que o OUTRO relatório do setor já gravou nestes meses.
 *
 * Para o 994: tudo o que não é do 994 (58, 59, manual, contribuição) — o 59 é a
 * autoridade e o 58 chegou antes. Para o 58: só o que é do 994. `null` = a
 * leitura falhou (quem chama grava sem recortar, como antes).
 */
async function nrDiaDoOutroRelatorio(
  empresaId: string,
  procedencia: ProcedenciaImportada,
  meses: readonly string[],
  codigos: readonly string[],
): Promise<Set<string> | null> {
  const chaves = new Set<string>();
  if (!meses.length || !codigos.length) return chaves;
  const ler = async (fatia: readonly string[] | null) => paginarParalelo<{ codigo: string; data_pagamento: string }>(async (de, ate) => {
    let q = supabase
      .from('analitico_recebimentos')
      .select('codigo, data_pagamento')
      .eq('empresa_id', empresaId)
      .in('mes_referencia', [...meses]);
    q = procedencia === PROCEDENCIA_994
      ? q.neq('procedencia', PROCEDENCIA_994)
      : q.eq('procedencia', PROCEDENCIA_994);
    if (fatia) q = q.in('codigo', [...fatia]);
    const r = await q.order('id', { ascending: true }).range(de, ate);
    return { data: (r.data as unknown as { codigo: string; data_pagamento: string }[]) ?? [], error: r.error?.message ?? null };
  });

  // O 994 tem poucas linhas: lê pelos NRs dele. O 58 tem milhares, e as linhas
  // do 994 no mês são poucas: lê todas elas, sem filtro de NR.
  const fatias: (readonly string[] | null)[] = [];
  if (procedencia === PROCEDENCIA_994) {
    const unicos = [...new Set(codigos)];
    for (let i = 0; i < unicos.length; i += 200) fatias.push(unicos.slice(i, i + 200));
  } else {
    fatias.push(null);
  }
  for (const fatia of fatias) {
    const { data, error } = await ler(fatia);
    if (error) return null;
    for (const l of data) chaves.add(`${l.codigo}::${l.data_pagamento}`);
  }
  return chaves;
}

/**
 * Persiste linhas no banco usando INSERT ... ON CONFLICT DO NOTHING.
 * Chave de unicidade: (empresa_id, codigo, data_pagamento, forma_pagamento, operador_usuario).
 * Operadores não encontrados têm operador_id = null (visíveis só para líder+).
 *
 * Reconciliação: quando a linha já existe MAS o valor do relatório é MAIOR
 * (o NR recebeu novas parcelas e a consolidação cai na mesma chave), o valor
 * é atualizado — antes o ignoreDuplicates descartava a linha nova e a
 * diferença nunca entrava no sistema (card menor que o total do relatório).
 * Por padrão só aumenta: um relatório parcial não rebaixa o acumulado já
 * importado. O relatório 58 completo da BookPlay ativa explicitamente a
 * sincronização de ausentes no mesmo setor/mês.
 */
export function importarLoteAnalitico(...args: Parameters<typeof importarLoteAnaliticoNoBanco>) {
  return gravandoNoMes(() => importarLoteAnaliticoNoBanco(...args));
}

async function importarLoteAnaliticoNoBanco(
  empresaId: string,
  importadoPorId: string,
  loteId: string,
  linhas: LinhaRelatorio[],
  operadoresMap: OperadorResolvidoMap,
  /** BookPlay: setor da importação — dá dono às linhas SEM operador (órfãos),
   *  que passam a contar no card do setor. Requer a migration 20260712a. */
  setorImportacaoId?: string | null,
  opcoes: OpcoesImportacaoAnalitico = {},
): Promise<ResultadoImportacao> {
  if (!linhas.length) {
    return { inseridos: 0, duplicados: 0, atualizados: 0, removidos: 0, erros: [] };
  }

  const procedencia: ProcedenciaImportada = opcoes.procedencia ?? 'relatorio_58';
  const eh994 = procedencia === PROCEDENCIA_994;

  const todasAsLinhas = linhas.map(l => ({
    empresa_id:      empresaId,
    // Só o 994 manda a coluna: o 58 segue no padrão do banco ('relatorio_58'),
    // exatamente como antes da procedência nova.
    ...(eh994 ? { procedencia: PROCEDENCIA_994 } : {}),
    operador_id:     operadoresMap[l.operador_usuario] ?? null,
    operador_usuario: l.operador_usuario,
    codigo:          normCodigo(l.codigo),
    nome_cliente:    l.nome_cliente || null,
    // Só envia `instituicao`/`forma_detalhe` quando há valor (BookPlay). Assim a
    // PaguePlay não referencia as colunas — o import segue funcionando mesmo
    // antes da migration.
    ...(l.instituicao ? { instituicao: l.instituicao } : {}),
    ...(l.forma_detalhe ? { forma_detalhe: l.forma_detalhe } : {}),
    // "Tipo comissão" (20260813a). Mesmo padrão: só referencia a coluna quando
    // o relatório traz o valor, para o import não quebrar antes da migration
    // nem em relatório que não tem essa coluna.
    ...(l.tipo_comissao ? { tipo_comissao: l.tipo_comissao } : {}),
    forma_pagamento: l.forma_pagamento,
    valor_recebido:  l.valor_recebido,
    total_ho:        l.total_ho,
    data_pagamento:  toISO(l.data_pagamento),
    mes_referencia:  toISO(mesReferencia(l.data_pagamento)),
    status_tabulacao: 'nao_tabulado' as StatusTabulacaoAnalitico,
    visto:           false,
    importado_por_id: importadoPorId,
    lote_id:         loteId,
    pagamentos_detalhados: (l.pagamentos_detalhados && l.pagamentos_detalhados.length > 1)
      ? l.pagamentos_detalhados.map(p => ({
          tpdoc:    p.tpdoc,
          valor:    p.valor,
          total_ho: p.total_ho,
          data:     toISO(p.data),
        }))
      : null,
  }));

  /*
   * ## O 58 continua alimentando; o 59 reconcilia depois
   *
   * Houve uma versão em que o 58 virava prévia INERTE nos setores do 59 — lia o
   * arquivo e não gravava nada. Estava errado, e o pedido é explícito: «o 58 é
   * pra ir atualizando os valores também, igual é hoje, porém ao entrar o 59
   * sincroniza tudo».
   *
   * Então o 58 segue sendo a alimentação rápida do dia, importada por setor, e
   * o 59 é a autoridade que corrige tudo quando chega — pelo gatilho
   * `trg_mestre_aplicar_no_analitico` (migration 20260914…), que reaplica a
   * projeção sobre cada setor do 59 no instante em que o lote é promovido.
   *
   * ## O que isso custa, medido
   *
   * Entre uma importação do 58 e a sincronização seguinte pode nascer linha
   * dobrada: são os NRs em que as duas fontes discordam da DATA, porque aí a
   * chave de `idx_analitico_unicidade` é outra e o 58 insere ao lado em vez de
   * colidir.
   *
   *   grupos com data divergente ... 50
   *   valor exposto ................ R$ 40.903,78
   *   proporção dos grupos ......... 0,6%
   *
   * E some sozinho na próxima entrada do 59, que apaga e regrava. Por isso a
   * sincronização é gatilho e não botão: se dependesse de alguém lembrar de
   * clicar, esses R$ 40 mil virariam permanentes.
   *
   * ## Num mês do 59, o 58 grava só o que o 59 ainda não tem (19/10/2026)
   *
   * A sincronização do 59 guarda, das linhas do 58, só as de HOJE e de ONTEM
   * cujo NR+dia ela ainda não trouxe — o resto ela apaga ou reescreve na
   * entrada seguinte. Gravar o mês inteiro era trabalho jogado fora, e pior:
   * cada NR em que as duas fontes discordam da chave virava linha nova que a
   * reconciliação zerava. Medido no Play 1 em 19/10: 94 inseridas, 64 zeradas
   * na hora, ~4.700 linhas relidas para isso.
   *
   * Então, para o mês que é do 59, entram só as linhas de hoje e de ontem com
   * NR+dia que o 59 não tem — exatamente o conjunto que a sincronização
   * preserva (`fn_mestre_sincronizar_analitico_aplicar`, 20260928200000). A
   * remoção dos ausentes continua comparando com o ARQUIVO inteiro.
   *
   * ## «Ontem» virou «onde o 59 parou» (09/11/2026)
   *
   * Com o robô do 59 parado, «hoje e ontem» deixava dias inteiros sem fonte
   * nenhuma. A janela agora começa no último dia que o 59 trouxe, quando ele
   * está atrás de ontem (`inicioDaJanelaDo58`); a sincronização no banco usa a
   * mesma janela (20261109103000), para que o 59 atrasado não apague o que só o
   * 58 sabe.
   */
  const mesesDoArquivo = [...new Set(todasAsLinhas.map(r => r.mes_referencia))];
  let sincronizadoPelo59 = false;
  const mesesDo59 = new Set<string>();
  // O 994 passa por isto igual ao 58: o 59 traz a Retenção no Jornada
  // (conferido em 27/10/2026, R$ 49.071,25 em outubro) e a sincronização trata
  // a linha do 994 como a do 58 (20261027220000).
  if (setorImportacaoId) {
    for (const mes of mesesDoArquivo) {
      const { data, error } = await rpcSemTipo<string>('fn_analitico_fonte_do_setor', {
        p_empresa_id: empresaId,
        p_mes: String(mes).slice(0, 7),
        p_setor_id: setorImportacaoId,
      });
      /* Falha aqui não pode virar erro: sem resposta o mês é tratado como do
         58 e grava inteiro, que é o comportamento anterior. */
      if (error) console.warn('[analitico] fonte do setor não verificada:', error.message);
      else if (data === 'relatorio_59') { sincronizadoPelo59 = true; mesesDo59.add(mes); }
    }
  }

  let rows = todasAsLinhas;
  if (mesesDo59.size > 0) {
    // A janela de cada mês do 59 começa onde o 59 parou, se ele estiver atrás
    // de ontem — ver `inicioDaJanelaDo58` e o robô parado de 06/11/2026.
    const ontem = diaLocalSP(-1);
    const desdePorMes = new Map<string, string>();
    for (const mes of mesesDo59) {
      desdePorMes.set(mes, inicioDaJanelaDo58(ontem, await ultimoDiaDo59(empresaId, mes), mes));
    }
    const desde = [...desdePorMes.values()].sort()[0];
    const naJanela = todasAsLinhas.filter(r =>
      mesesDo59.has(r.mes_referencia) && r.data_pagamento >= (desdePorMes.get(r.mes_referencia) ?? r.mes_referencia));
    const jaNo59 = await nrDiaJaNo59(empresaId, naJanela.map(r => r.codigo), desde);
    if (jaNo59 === null) {
      // Sem saber o que o 59 tem, não dá para recortar com segurança: grava
      // como antes e a sincronização seguinte acerta.
      console.warn('[analitico] linhas do 59 não lidas; o 58 grava o mês inteiro.');
    } else {
      rows = linhasDo58NoMesDo59(todasAsLinhas, mesesDo59, desdePorMes, jaNo59);
    }
  }
  const ignoradasPelo59 = todasAsLinhas.length - rows.length;

  // Um relatório confere o outro (ver `PROCEDENCIA_994`). Falha de leitura não
  // trava a importação: grava como antes e a próxima importação confere.
  let ignoradasPorOutroRelatorio = 0;
  {
    const doOutro = await nrDiaDoOutroRelatorio(
      empresaId, procedencia, mesesDoArquivo, rows.map(r => r.codigo));
    if (doOutro === null) {
      console.warn('[analitico] linhas do outro relatório não lidas; o lote grava sem a conferência cruzada.');
    } else if (doOutro.size > 0) {
      const antes = rows.length;
      rows = semOQueOutroRelatorioTrouxe(rows, doOutro);
      ignoradasPorOutroRelatorio = antes - rows.length;
    }
  }

  const CHUNK = 200;
  let inseridos = 0;
  let duplicados = 0;
  let atualizados = 0;
  let removidos = 0;
  /** Linhas antigas que ganharam o "Tipo comissão" nesta reimportação. */
  let tiposPreenchidos = 0;
  const erros: string[] = [];

  /**
   * Resumo da importação na trilha de auditoria.
   *
   * `analitico_recebimentos` NÃO tem trigger de auditoria de propósito: são
   * milhares de linhas por arquivo, e auditar uma a uma encheria a trilha sem
   * responder nada. O evento que importa é este — quantas linhas entraram,
   * quantas o banco já tinha, quantas foram reconciliadas e quais erros
   * apareceram. É o que responde "por que o card do operador não bate com o
   * relatório" sem precisar reimportar para descobrir.
   *
   * Declarado como closure porque a função tem dois pontos de saída (a
   * reconciliação pode abortar), e os dois precisam registrar.
   */
  const registrarResumo = (reconciliou: boolean) => {
    const mesesDoLote = [...mesesDoArquivo].sort();
    void registrarLog({
      acao: erros.length > 0 ? 'importacao_falhou' : 'importacao_concluida',
      categoria: 'importacao',
      severidade: erros.length > 0 ? 'aviso' : 'info',
      descricao:
        `Importou relatório ${eh994 ? '994 (Retenção)' : 'analítico'}: ${inseridos} linha(s) nova(s), `
        + `${duplicados} já existente(s), ${atualizados} reconciliada(s), `
        + `${removidos} ausente(s) removida(s)`
        + (erros.length > 0 ? ` — ${erros.length} problema(s)` : ''),
      empresaId,
      tabela: 'analitico_recebimentos',
      registroId: loteId,
      alvoTipo: 'importacao_analitico',
      alvoRotulo: mesesDoLote.length === 1 ? `Mês ${mesesDoLote[0]}` : `${mesesDoLote.length} meses`,
      origem: 'importacao',
      detalhes: {
        lote_id: loteId,
        linhas_no_arquivo: linhas.length,
        inseridos,
        duplicados,
        atualizados,
        removidos,
        tipos_comissao_preenchidos: tiposPreenchidos,
        reconciliacao_executada: reconciliou,
        meses: mesesDoLote,
        operadores_sem_vinculo: [...new Set(rows.filter(r => !r.operador_id).map(r => r.operador_usuario))].slice(0, 20),
        setor_importacao_id: setorImportacaoId ?? null,
        sincronizado_pelo_59: sincronizadoPelo59,
        /* Linhas lidas e NÃO gravadas porque o 59 já as tem (ou vai
           reescrevê-las). Fica no log para a pergunta «importei e o número não
           mudou, por quê?» ter resposta sem reproduzir a importação. */
        ignoradas_pelo_59: ignoradasPelo59,
        procedencia,
        ignoradas_por_outro_relatorio: ignoradasPorOutroRelatorio,
        primeiros_erros: erros.slice(0, 20),
      },
      usuarioId: importadoPorId,
    });
  };

  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const { data, error } = await supabase
      .from('analitico_recebimentos')
      .upsert(chunk, {
        onConflict: 'empresa_id,codigo,data_pagamento,forma_pagamento,operador_usuario',
        ignoreDuplicates: true,
      })
      .select('id');

    if (error) {
      erros.push(`Chunk ${i / CHUNK + 1}: ${error.message}`);
    } else {
      inseridos += (data?.length ?? 0);
      duplicados += chunk.length - (data?.length ?? 0);
    }
  }

  // ── Setor da importação (BookPlay) ──────────────────────────────────────────
  // Carimba o setor nas linhas do lote e nos órfãos que já existiam sem setor
  // (dedupe). Se a coluna ainda não existe (migration 20260712a pendente), os
  // updates falham em silêncio e tudo continua funcionando como antes.
  if (setorImportacaoId) {
    await supabase
      .from('analitico_recebimentos')
      .update({ setor_id: setorImportacaoId })
      .eq('empresa_id', empresaId)
      .eq('lote_id', loteId);

    const codigosOrfaos = [...new Set(rows.filter(r => !r.operador_id).map(r => r.codigo))];
    for (let i = 0; i < codigosOrfaos.length; i += CHUNK) {
      await supabase
        .from('analitico_recebimentos')
        .update({ setor_id: setorImportacaoId })
        .eq('empresa_id', empresaId)
        .is('operador_id', null)
        .is('setor_id', null)
        .in('codigo', codigosOrfaos.slice(i, i + CHUNK));
    }
  }

  // ── "Tipo comissão" nas linhas que já existiam ─────────────────────────────
  // O upsert acima usa `ignoreDuplicates`, então linha repetida é DESCARTADA
  // inteira — inclusive a coluna que o banco ainda não tem preenchida. Sem este
  // passo, reimportar o mês não move a classificação Direto/Extra de nenhuma
  // linha antiga, e o painel segue mostrando o mês inteiro em "Sem vínculo
  // definido". Ver `mapearTipoComissaoPorCodigo` para o caso do NR ambíguo.
  //
  // `is('tipo_comissao', null)` é o que torna o passo seguro: só preenche o que
  // está vazio. O relatório nunca sobrescreve uma classificação já gravada.
  {
    const tipoPorCodigo = mapearTipoComissaoPorCodigo(rows);
    if (tipoPorCodigo.size) {
      const mesesDoLote = [...new Set(rows.map(r => r.mes_referencia))];
      // Agrupado por VALOR (na prática dois: Extra e Integral), para que cada
      // update leve uma lista de códigos em vez de uma requisição por linha.
      const codigosPorTipo = new Map<string, string[]>();
      for (const [codigo, tipo] of tipoPorCodigo) {
        const lista = codigosPorTipo.get(tipo);
        if (lista) lista.push(codigo); else codigosPorTipo.set(tipo, [codigo]);
      }

      for (const [tipo, codigos] of codigosPorTipo) {
        for (let i = 0; i < codigos.length; i += CHUNK) {
          const { data, error } = await supabase
            .from('analitico_recebimentos')
            .update({ tipo_comissao: tipo })
            .eq('empresa_id', empresaId)
            .in('mes_referencia', mesesDoLote)
            .in('codigo', codigos.slice(i, i + CHUNK))
            .is('tipo_comissao', null)
            .select('id');
          // Falha aqui não invalida a importação: as linhas novas já entraram e
          // a classificação volta a ser "não sei", que é o estado anterior.
          if (error) {
            // Coluna ausente (migration 20260813a pendente) não é problema a
            // reportar — é um banco mais antigo que o código.
            if (!/tipo_comissao/i.test(error.message)) {
              erros.push(`Preenchimento de "Tipo comissão": ${error.message}`);
            }
            break;
          }
          tiposPreenchidos += data?.length ?? 0;
        }
      }
    }
  }

  // ── Reconciliação por NR: o relatório é a VERDADE do mês ───────────────────
  // Para cada (operador, NR, mês) presente no relatório, a SOMA das linhas no
  // banco tem que ser igual ao valor do relatório. Isso cobre todos os casos
  // em que a dedupe deixava o total divergir do arquivo:
  //   • novas parcelas do NR caindo na mesma chave (linha descartada);
  //   • NR dividido em várias linhas por importações parciais antigas;
  //   • duplicata com chave diferente (forma/data da 1ª parcela mudou).
  // O ajuste é aplicado na linha de mesma chave (ou na de maior valor),
  // preservando tabulação e "visto" das demais.
  type ExRow = {
    id: string; codigo: string; operador_usuario: string; mes_referencia: string;
    /* Só a remoção por divisão olha (`remocaoPorDivisao.ts`). */
    operador_id?: string | null;
    /* Quem importou: a remoção por divisão só tira o que veio de um 58 da
       mesma divisão (10/12/2026). */
    importado_por_id?: string | null;
    data_pagamento: string; forma_pagamento: string; valor_recebido: number; total_ho: number;
    /* De onde a linha veio (migration 20260914010002). Só a sincronização
       mensal olha para isto — ver `idsAusentesDoRelatorioMensal`. */
    procedencia?: string;
  };
  type RowImport = (typeof rows)[number];

  // Agrega as linhas do relatório por grupo (operador, NR, mês). Um NR pode vir
  // em VÁRIAS linhas no mês (datas/formas diferentes) — cada uma vira uma linha
  // no banco (chave de dedupe distinta). O alvo da reconciliação tem que ser a
  // SOMA dessas linhas, senão comparamos o total do banco contra uma parcela só
  // e o delta fica negativo à toa ("banco tem 2× o relatório").
  // Deduplica por (data_pagamento, forma_pagamento) — mesmo critério do banco —
  // para não contar em dobro uma duplicata exata do arquivo.
  type AlvoAgg = { rep: RowImport; valor: number; ho: number };
  const alvoPorGrupo = new Map<string, AlvoAgg>();
  const chavesVistasPorGrupo = new Map<string, Set<string>>();
  // Num mês do 59 a conferência é por NR+DIA e só contra linhas do 58: o 58
  // trouxe só hoje e ontem, e comparar isso com o mês inteiro do banco (que é
  // do 59) daria um «banco tem a mais» falso e tiraria valor de linha do 59.
  const chaveConferencia = (r: GrupoRelatorioAnalitico & { data_pagamento: string }) =>
    mesesDo59.has(r.mes_referencia)
      ? `${chaveGrupoAnalitico(r)}::${r.data_pagamento}`
      : chaveGrupoAnalitico(r);
  for (const r of rows) {
    const k  = chaveConferencia(r);
    const dk = `${r.data_pagamento}::${r.forma_pagamento}`;
    let vistas = chavesVistasPorGrupo.get(k);
    if (!vistas) { vistas = new Set(); chavesVistasPorGrupo.set(k, vistas); }
    const cur = alvoPorGrupo.get(k);
    if (!cur) {
      alvoPorGrupo.set(k, { rep: r, valor: r.valor_recebido, ho: r.total_ho });
      vistas.add(dk);
    } else if (!vistas.has(dk)) {
      cur.valor += r.valor_recebido;
      cur.ho    += r.total_ho;
      vistas.add(dk);
    }
  }

  const codigos = [...new Set(rows.map(r => r.codigo))];
  const meses   = [...new Set(rows.map(r => r.mes_referencia))];
  const existentes: ExRow[] = [];
  let leituraCompleta = true;
  for (let i = 0; i < codigos.length; i += CHUNK) {
    const fatia = codigos.slice(i, i + CHUNK);
    // PAGINADO de propósito. A versão anterior fazia um `select` solto por
    // fatia de códigos e confiava que caberia na resposta — mas o PostgREST
    // corta em `max_rows` (1000). Um NR trabalhado por vários operadores, ou um
    // mês com duplicatas antigas, estoura o limite e a página some sem aviso.
    // O efeito é o pior possível: `somaDb` sai menor do que o banco realmente
    // tem, a reconciliação enxerga um "falta" que não existe e SOMA a diferença
    // numa linha — inflando o total do operador em silêncio.
    // Ordem por `id` para o range ser determinístico entre as páginas.
    const { data, error } = await paginarParalelo<ExRow>(async (de, ate) => {
      const r = await supabase
        .from('analitico_recebimentos')
        .select('id, codigo, operador_usuario, mes_referencia, data_pagamento, forma_pagamento, valor_recebido, total_ho, procedencia')
        .eq('empresa_id', empresaId)
        .in('mes_referencia', meses)
        .in('codigo', fatia)
        .order('id', { ascending: true })
        .range(de, ate);
      return { data: (r.data as unknown as ExRow[]) ?? [], error: r.error?.message ?? null };
    });
    if (error) { leituraCompleta = false; erros.push(`Leitura para conferência: ${error}`); break; }
    existentes.push(...data);
  }

  // Reconciliar em cima de uma leitura incompleta é pior que não reconciliar:
  // ajustaria valores comparando o relatório com metade do banco. As linhas
  // novas já entraram; o líder reimporta e a conferência roda de novo.
  if (!leituraCompleta) {
    erros.push('Conferência de valores não executada (falha ao ler o mês). Reimporte para refazê-la.');
    registrarResumo(false);
    return { inseridos, duplicados, atualizados, removidos, tiposPreenchidos, sincronizadoPelo59, ignoradasPelo59, ignoradasPorOutroRelatorio, erros };
  }

  const dbPorGrupo = new Map<string, ExRow[]>();
  for (const ex of existentes) {
    // Mês do 59: a linha do 59 é a autoridade e o 58 (ou o 994) nunca a ajusta.
    if (mesesDo59.has(ex.mes_referencia) && (ex.procedencia ?? 'relatorio_58') !== procedencia) continue;
    // 58 e 994 não se ajustam: o 994 só confere linha do 994, e o 58 nunca
    // mexe nela. Somar as duas compararia o arquivo de um com o banco dos dois.
    if (((ex.procedencia ?? 'relatorio_58') === PROCEDENCIA_994) !== eh994) continue;
    const k = chaveConferencia(ex);
    if (!alvoPorGrupo.has(k)) continue;
    const lista = dbPorGrupo.get(k);
    if (lista) lista.push(ex); else dbPorGrupo.set(k, [ex]);
  }

  const round2 = (n: number) => Math.round(n * 100) / 100;
  for (const [k, agg] of alvoPorGrupo) {
    const alvo = agg.rep;                 // linha representante (chave/detalhe)
    const doBanco = dbPorGrupo.get(k) ?? [];
    if (!doBanco.length) continue; // linha nem inseriu (erro já reportado no chunk)

    const somaDb   = doBanco.reduce((s, x) => s + (Number(x.valor_recebido) || 0), 0);
    const somaDbHo = doBanco.reduce((s, x) => s + (Number(x.total_ho) || 0), 0);
    const delta    = agg.valor - somaDb;    // SOMA do relatório no grupo vs soma do banco
    // O H.O. também é conferido: desde 29/09/2026 ele vem do relatório, e a
    // linha que já estava no banco (gravada a 24,96%) só se corrige aqui —
    // o upsert com `ignoreDuplicates` não a toca. Sem isto, reimportar o mês
    // mudaria só as linhas novas.
    const deltaHo  = agg.ho - somaDbHo;
    if (Math.abs(delta) <= 0.005 && Math.abs(deltaHo) <= 0.005) continue;

    const chaveIgual = doBanco.find(x =>
      x.data_pagamento === alvo.data_pagamento && x.forma_pagamento === alvo.forma_pagamento);
    const linha = chaveIgual
      ?? doBanco.reduce((a, b) => (Number(a.valor_recebido) >= Number(b.valor_recebido) ? a : b));

    const novoValor = round2((Number(linha.valor_recebido) || 0) + delta);
    const novoHo    = round2((Number(linha.total_ho) || 0) + deltaHo);
    if (novoValor < 0) {
      erros.push(
        `NR ${alvo.codigo} (${alvo.operador_usuario}): banco tem ${somaDb.toFixed(2)} em ` +
        `${doBanco.length} linha(s), relatório diz ${agg.valor.toFixed(2)} — ` +
        `ajuste manual necessário (use "Limpar mês" e reimporte).`,
      );
      continue;
    }
    // O H.O. segue o relatório, pela mesma diferença que o valor: a soma do
    // grupo no banco passa a bater com a soma do grupo no relatório. Na
    // BookPlay os dois lados são zero e o trigger mantém zero.

    const { error: errUp } = await supabase
      .from('analitico_recebimentos')
      .update({
        valor_recebido: novoValor,
        total_ho:       novoHo,
        // Detalhamento completo só faz sentido quando o NR está numa linha única
        ...(doBanco.length === 1 ? { pagamentos_detalhados: alvo.pagamentos_detalhados } : {}),
      })
      .eq('id', linha.id);
    if (errUp) erros.push(`Atualização ${alvo.codigo}: ${errUp.message}`);
    else atualizados++;
  }

  // No relatório 58 da BookPlay, o arquivo é o retrato completo do mês.
  // Filtrar Retenção e Colchão impede novas inclusões, mas não apaga linhas que
  // entraram antes da regra. A sincronização é explícita para não alterar o
  // comportamento incremental dos relatórios parciais da PaguePlay.
  if (opcoes.sincronizarAusentesDoSetor) {
    if (!setorImportacaoId) {
      erros.push('Sincronização mensal não executada: o setor da importação não foi informado.');
    } else if (erros.length === 0) {
      const leituraSetor = await paginarParalelo<ExRow>(async (de, ate) => {
        /* `procedencia` vem junto e a regra é aplicada de novo em
           `idsAusentesDoRelatorioMensal`: o 58 só apaga o que o 58 trouxe. Ler
           só as linhas dele já bastaria, mas a guarda repetida é de propósito —
           o dia em que alguém mudar este `select`, a regra continua valendo. */
        const r = await supabase
          .from('analitico_recebimentos')
          .select('id, codigo, operador_usuario, operador_id, importado_por_id, mes_referencia, data_pagamento, forma_pagamento, valor_recebido, total_ho, procedencia')
          .eq('empresa_id', empresaId)
          .eq('setor_id', setorImportacaoId)
          .in('mes_referencia', mesesDoArquivo)
          .order('id', { ascending: true })
          .range(de, ate);
        return { data: (r.data as unknown as ExRow[]) ?? [], error: r.error?.message ?? null };
      });

      if (leituraSetor.error) {
        erros.push(`Leitura para sincronização mensal: ${leituraSetor.error}`);
      } else {
        // Contra o ARQUIVO inteiro, não contra o recorte gravado: a linha que
        // o 59 já tem continua no relatório e não pode ser dada como ausente.
        // Setor com divisões: o 58 de uma divisão só limpa a divisão dele
        // (07/12/2026, Receptivo 0800 × A Vencer — ver `remocaoPorDivisao.ts`).
        const alcance = alcanceDaRemocao(opcoes.divisoes, todasAsLinhas);
        const idsAusentes = idsAusentesDoRelatorioMensal(
          leituraSetor.data.filter(l => linhaNoAlcance(alcance, l)), todasAsLinhas, procedencia);
        /*
         * Copiar e apagar, numa transação só.
         *
         * Antes isto era um `delete` direto e nada guardava o que saía — 2.659
         * linhas se perderam assim entre agosto e setembro de 2026, incluindo
         * as 413 do Receptivo apagadas por um export salvo da manhã do dia 11.
         *
         * `fn_analitico_remover_com_snapshot` (migration 20260914021223) grava
         * a linha inteira em `analitico_removidos` e só então apaga, no mesmo
         * comando. Fazer a cópia daqui, como um segundo `insert`, deixaria a
         * janela aberta: falha entre os dois e o dado some sem registro.
         *
         * O contador passa a vir do BANCO, não do tamanho da fatia: a função
         * também aplica a guarda de procedência, e o número que vai para o log
         * tem de ser o que de fato saiu.
         */
        for (let i = 0; i < idsAusentes.length; i += CHUNK) {
          const fatia = idsAusentes.slice(i, i + CHUNK);
          const { data, error } = await rpcSemTipo<number>(
            'fn_analitico_remover_com_snapshot',
            { p_lote_id: loteId, p_ids: fatia },
          );
          if (error) {
            erros.push(`Remoção de registros ausentes: ${error.message}`);
            break;
          }
          removidos += Number(data ?? 0) || 0;
        }
      }
    }
  }

  registrarResumo(true);
  return { inseridos, duplicados, atualizados, removidos, tiposPreenchidos, sincronizadoPelo59, ignoradasPelo59, ignoradasPorOutroRelatorio, erros };
}

// ── 994: o mês da Retenção, inteiro (20261028150000) ─────────────────────────

/** O que `fn_analitico_994_substituir` devolve. */
interface Retorno994 {
  inseridas: number;
  alteradas: number;
  removidas: number;
  ignoradas: number;
  fora_do_mes: number;
  espelhos: number;
  valor_antes: number;
  valor_depois: number;
}

export interface ResultadoImportacao994 extends ResultadoImportacao {
  /** Linhas cuja chave já é de outro setor ou de correção manual. */
  ignoradas: number;
  /** Linhas de outro mês que o banco não gravou. */
  foraDoMes: number;
  /** Pagamentos que o 59 já lançou como extra em outro setor (contam uma vez na empresa). */
  espelhos: number;
}

/**
 * Grava o 994: o mês de cada pessoa do arquivo, no setor da importação, vira o
 * arquivo inteiro — numa transação, no banco.
 *
 * Não passa por `importarLoteAnalitico`: lá o 994 era prévia do 59 («só hoje e
 * ontem que o 59 não trouxe»), e isso nunca fechava com o ERP — R$ 16 mil no
 * gestão contra R$ 30 mil no 994 da Jessica em out/2026. Ver a migration.
 */
export function importarLote994(...args: Parameters<typeof importarLote994NoBanco>) {
  return gravandoNoMes(() => importarLote994NoBanco(...args));
}

async function importarLote994NoBanco(
  empresaId: string,
  importadoPorId: string,
  loteId: string,
  linhas: LinhaRelatorio[],
  operadoresMap: OperadorResolvidoMap,
  setorId: string,
  /** 'yyyy-MM' */
  mes: string,
): Promise<ResultadoImportacao994> {
  const vazio: ResultadoImportacao994 = {
    inseridos: 0, duplicados: 0, atualizados: 0, removidos: 0,
    ignoradas: 0, foraDoMes: 0, espelhos: 0, erros: [],
  };
  if (!linhas.length) return vazio;

  const payload = linhas.map(l => ({
    operador_usuario: l.operador_usuario,
    operador_id:      operadoresMap[l.operador_usuario] ?? null,
    codigo:           normCodigo(l.codigo),
    nome_cliente:     l.nome_cliente || null,
    forma_pagamento:  l.forma_pagamento,
    forma_detalhe:    l.forma_detalhe ?? null,
    valor_recebido:   l.valor_recebido,
    data_pagamento:   toISO(l.data_pagamento),
  }));

  const { data, error } = await rpcSemTipo<Retorno994>('fn_analitico_994_substituir', {
    p_empresa_id: empresaId,
    p_setor_id:   setorId,
    p_mes:        `${mes}-01`,
    p_lote_id:    loteId,
    p_linhas:     payload,
  });

  const r = data ?? null;
  const resultado: ResultadoImportacao994 = error || !r
    ? { ...vazio, erros: [error?.message ?? 'A importação do 994 não devolveu resultado.'] }
    : {
        inseridos:   Number(r.inseridas) || 0,
        duplicados:  0,
        atualizados: Number(r.alteradas) || 0,
        removidos:   Number(r.removidas) || 0,
        ignoradas:   Number(r.ignoradas) || 0,
        foraDoMes:   Number(r.fora_do_mes) || 0,
        espelhos:    Number(r.espelhos) || 0,
        erros:       [],
      };

  // O trigger de auditoria não cobre `analitico_recebimentos` (milhares de
  // linhas por arquivo); o resumo da importação é o evento que fica.
  void registrarLog({
    acao: resultado.erros.length > 0 ? 'importacao_falhou' : 'importacao_concluida',
    categoria: 'importacao',
    severidade: resultado.erros.length > 0 ? 'aviso' : 'info',
    descricao:
      `Importou relatório 994 (Retenção): ${resultado.inseridos} linha(s) nova(s), `
      + `${resultado.atualizados} atualizada(s), ${resultado.removidos} removida(s)`
      + (resultado.erros.length > 0 ? ` — ${resultado.erros[0]}` : ''),
    empresaId,
    tabela: 'analitico_recebimentos',
    registroId: loteId,
    alvoTipo: 'importacao_analitico',
    alvoRotulo: `Mês ${mes}`,
    origem: 'importacao',
    detalhes: {
      lote_id: loteId,
      procedencia: PROCEDENCIA_994,
      setor_importacao_id: setorId,
      linhas_no_arquivo: linhas.length,
      operadores: [...new Set(linhas.map(l => l.operador_usuario))],
      ...(r ?? {}),
      erro: error?.message ?? null,
    },
    usuarioId: importadoPorId,
  });

  return resultado;
}

// ── Revínculo de órfãos (operador criado após importação anterior) ────────────

export interface ResultadoRevinculo {
  revinculados: number;
  operadoresAfetados: string[]; // perfil.id dos operadores que ganharam linhas
}

/**
 * Preenche o operador_id de linhas órfãs (operador_id = null) cujo operador
 * já existe no sistema agora.
 *
 * Por que é necessário: a dedupe de `importarLoteAnalitico` usa a chave
 * (empresa_id, codigo, data_pagamento, forma_pagamento, operador_usuario), que
 * inclui o *username* mas não o operador_id. Se o relatório for importado antes
 * de o operador ser criado, as linhas ficam órfãs; reimportar o mesmo relatório
 * as trata como duplicadas (ignoreDuplicates) e o vínculo nunca é corrigido.
 * Esta função reconcilia essas linhas a partir do mapa de operadores resolvido.
 *
 * Escopo: toda a empresa (não filtra por mês) — qualquer linha órfã do username
 * passa a apontar para o operador recém-criado.
 */
export function revincularOrfaosAnalitico(...args: Parameters<typeof revincularOrfaosAnaliticoNoBanco>) {
  return gravandoNoMes(() => revincularOrfaosAnaliticoNoBanco(...args));
}

async function revincularOrfaosAnaliticoNoBanco(
  empresaId: string,
  operadoresMap: OperadorResolvidoMap,
): Promise<ResultadoRevinculo> {
  const operadoresAfetados = new Set<string>();
  let revinculados = 0;

  for (const [usuario, operadorId] of Object.entries(operadoresMap)) {
    if (!operadorId) continue;
    const { data, error } = await supabase
      .from('analitico_recebimentos')
      .update({ operador_id: operadorId })
      .eq('empresa_id', empresaId)
      .eq('operador_usuario', usuario)
      .is('operador_id', null)
      // A Contribuição Receptivo do 59 também não tem operador, mas o login
      // dela é `#contribuicao>…` — nunca casa com um login do mapa.
      .select('id');
    if (!error && data?.length) {
      revinculados += data.length;
      operadoresAfetados.add(operadorId);
    }
  }

  return { revinculados, operadoresAfetados: [...operadoresAfetados] };
}

// ── Resumo agregado por operador (visão líder) ────────────────────────────────

export interface ResumoOperadorAnalitico {
  operador_id: string;
  operador_usuario: string;
  operador_nome: string | null;
  total_recebido: number;
  total_ho: number;
  total_pagamentos: number;
  /**
   * Quanto do `total_recebido` veio de AJUSTE MANUAL. Ausente ou `0` = nada.
   *
   * O número já está somado no total — este campo não é uma parcela a somar, é
   * a resposta para «de onde veio». Ele existe para a liderança enxergar, em
   * qualquer tela que leia este resumo, que aquele valor tem um pedaço lançado
   * à mão. O operador não precisa saber; quem confere, sim.
   *
   * Negativo é possível e não é erro: o ajuste também tira valor.
   */
  ajuste_manual?: number;
}

/**
 * A operação é PaguePlay?
 *
 * Serviço não tem hook, e `useTenant()` é hook. `getConfiguredTenantSlug` lê a
 * mesma configuração de build que ele — é o caminho que
 * `autorizacao_lider.service.ts` já usa por aqui.
 */
function ehPaguePlay(): boolean {
  return isPaguePlay(getConfiguredTenantSlug());
}

/**
 * Totais por operador, com o ajuste manual somado.
 *
 * É um dos DOIS pontos por onde a correção temporária entra (o outro é
 * `buscarAnaliticoDashboardMes`). Somando aqui, a aba Quartis, o Painel Líder e
 * o agrupamento por equipe recebem o valor corrigido sem nenhum deles saber que
 * a correção existe — e o dia em que ela for desligada, some do mesmo jeito.
 *
 * Operador que só tem ajuste (nenhum recebimento no relatório) entra na lista:
 * omiti-lo faria o valor sumir da tela de quem o lançou, que é o pior desfecho
 * possível para uma correção manual.
 *
 * `total_pagamentos` NÃO muda: o ajuste não é um pagamento, e contá-lo
 * estragaria o ticket médio, que é `recebido ÷ pagamentos`.
 */
export async function buscarResumoOperadoresAnalitico(
  empresaId: string,
  mes: string,
  /**
   * As pontas da lente Período, inclusivas. Ausente = o mês inteiro.
   *
   * Sem isto a lente não recortava NADA: escolher 01 a 05 devolvia o mês
   * fechado, sem erro à vista. A RPC ganhou `p_inicio`/`p_fim` opcionais na
   * 20260908114014.
   */
  periodo?: { inicio: string; fim: string } | null,
): Promise<{ data: ResumoOperadorAnalitico[]; error: string | null }> {
  const { data, error } = await supabase
    .rpc('fn_analitico_resumo_por_operador', {
      p_empresa_id: empresaId,
      p_mes:        mes,
      p_inicio:     periodo?.inicio ?? null,
      p_fim:        periodo?.fim ?? null,
    })
    .order('total_recebido', { ascending: false });

  if (error) return { data: (data ?? []) as ResumoOperadorAnalitico[], error: error.message };

  /*
   * Mês fechado: o NOME de cada um é o daquele mês (01/10/2026). A RPC lê
   * `perfis.nome`, o de hoje — renomear em outubro trocava o nome no ranking
   * de setembro, e quem foi excluído vinha sem nome nenhum.
   */
  const retrato = await buscarPessoasDoRetrato(empresaId, mes);
  const linhas = ((data ?? []) as ResumoOperadorAnalitico[]).map(l => (
    retrato?.has(l.operador_id)
      ? { ...l, operador_nome: retrato.get(l.operador_id)!.nome }
      : l
  ));

  /*
   * Desde 26/10/2026 o ajuste tem dia: cada alteração do card entra no dia em
   * que foi lançada (`fn_ajustes_recebimento`). O período (lente Período) leva
   * só o que foi lançado nele; o mês, tudo.
   */
  const ajustes = await somasPorOperador(empresaId, mes, periodo);
  if (ajustes.size === 0) return { data: linhas, error: null };

  const porId = new Map(linhas.map(l => [l.operador_id, { ...l }]));

  for (const [operadorId, info] of ajustes) {
    const atual = porId.get(operadorId);
    if (atual) {
      atual.total_recebido = (Number(atual.total_recebido) || 0) + info.valor;
      atual.total_ho = (Number(atual.total_ho) || 0) + info.valorHo;
      atual.ajuste_manual = (Number(atual.ajuste_manual) || 0) + info.valor;
    } else {
      porId.set(operadorId, {
        operador_id:      operadorId,
        operador_usuario: '',
        operador_nome:    retrato?.get(operadorId)?.nome ?? null,
        total_recebido:   info.valor,
        total_ho:         info.valorHo,
        total_pagamentos: 0,
        ajuste_manual:    info.valor,
      });
    }
  }

  // A RPC ordena por recebimento; somar o ajuste pode trocar posições, e a
  // tabela de Quartis assume a lista já ordenada.
  const ordenadas = [...porId.values()]
    .sort((a, b) => (Number(b.total_recebido) || 0) - (Number(a.total_recebido) || 0));

  return { data: ordenadas, error: null };
}

export interface PessoasDoRanking {
  /** operador_id → foto_url. Ausente = iniciais. */
  fotos: Record<string, string | null>;
  /** Férias ou cargo que não conta no recebimento, pelo perfil de HOJE. */
  fora: Set<string>;
}

/**
 * A foto e o «fica fora» de quem está no ranking (20261023120000).
 *
 * O operador não lê `perfis` dos colegas: na PaguePlay o escopo dele é
 * individual, e o ranking saía só com iniciais, mostrando líderes e gente de
 * férias. A RPC devolve só isso, com a guarda da RPC do ranking.
 *
 * Sem a migration, cai na leitura direta: as fotos que a RLS deixar, e
 * nenhum «fica fora» (o que a tela já fazia antes).
 */
export async function buscarPessoasDoRanking(empresaId: string, ids: string[]): Promise<PessoasDoRanking> {
  const fotos: Record<string, string | null> = {};
  const fora = new Set<string>();
  if (ids.length === 0) return { fotos, fora };

  const { data, error } = await rpcSemTipo<{ id: string; foto_url: string | null; fora_do_ranking: boolean }[]>(
    'fn_analitico_ranking_pessoas',
    { p_empresa_id: empresaId, p_ids: ids },
  );
  if (!error) {
    for (const p of data ?? []) {
      fotos[p.id] = p.foto_url;
      if (p.fora_do_ranking) fora.add(p.id);
    }
    return { fotos, fora };
  }

  const direto = await supabase.from('perfis').select('id, foto_url').in('id', ids);
  for (const p of (direto.data ?? []) as { id: string; foto_url: string | null }[]) fotos[p.id] = p.foto_url;
  return { fotos, fora };
}

// ── Agregado do mês para o dashboard (ver 20260710c) ─────────────────────────
// Operador recebe só as próprias linhas; líder+ recebe a empresa toda.
// Tolerante à migration ausente: retorna dbAtiva=false e o dashboard esconde.

export async function buscarAnaliticoDashboardMes(
  empresaId: string,
  mes: string,   // 'yyyy-MM'
): Promise<{ data: AnaliticoDashboardLinha[]; dbAtiva: boolean; error: string | null }> {
  try {
    // Caminho novo (migration 20260729b): a RPC devolve TODOS os grupos num
    // único JSONB. Uma linha só, então max_rows=1000 não corta e a agregação
    // roda uma vez — contra uma agregação completa POR PÁGINA no caminho antigo.
    const viaJson = await supabase.rpc('fn_analitico_dashboard_mes_json', {
      p_empresa_id: empresaId,
      p_mes:        mes,
    });

    if (!viaJson.error) {
      const linhas = (viaJson.data ?? []) as unknown as AnaliticoDashboardLinha[];
      const base = Array.isArray(linhas) ? linhas : [];
      return { data: await comAjustesManuais(base, empresaId, mes), dbAtiva: true, error: null };
    }

    // A RPC nova ainda não existe no banco → cai no caminho paginado antigo.
    // Qualquer outro erro é erro de verdade e deve subir.
    const rpcAusente = /function|does not exist|schema cache/i.test(viaJson.error.message);
    if (!rpcAusente) {
      return { data: [], dbAtiva: true, error: viaJson.error.message };
    }

    return await buscarAnaliticoDashboardMesPaginado(empresaId, mes);
  } catch (err) {
    return { data: [], dbAtiva: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Caminho legado, mantido para o intervalo entre publicar o build e aplicar a
 * migration 20260729b (e vice-versa). Pode ser removido junto com
 * `fn_analitico_dashboard_mes` quando as duas pontas estiverem em produção.
 *
 * Por que era lento: o PostgREST envelopa a RPC em
 *   SELECT * FROM fn(...) ORDER BY ... LIMIT 1000 OFFSET n
 * e a função plpgsql materializa o resultado completo a cada chamada — logo
 * cada página re-executava a agregação do mês inteiro.
 */
async function buscarAnaliticoDashboardMesPaginado(
  empresaId: string,
  mes: string,
): Promise<{ data: AnaliticoDashboardLinha[]; dbAtiva: boolean; error: string | null }> {
  let offset = 0;
  const todas: AnaliticoDashboardLinha[] = [];
  while (true) {
    const { data, error } = await supabase
      .rpc('fn_analitico_dashboard_mes', { p_empresa_id: empresaId, p_mes: mes })
      // Ordem total explícita no wrapper do PostgREST — casa com o ORDER BY da
      // RPC e torna o range determinístico entre as páginas.
      .order('dia', { ascending: true })
      .order('operador_id', { ascending: true, nullsFirst: false })
      .order('forma_pagamento', { ascending: true, nullsFirst: false })
      .order('forma_detalhe', { ascending: true, nullsFirst: false })
      .order('status_tabulacao', { ascending: true, nullsFirst: false })
      .range(offset, offset + PAGE_SUPABASE - 1);
    if (error) {
      const faltando = /function|does not exist|schema cache/i.test(error.message);
      return { data: [], dbAtiva: !faltando, error: faltando ? null : error.message };
    }
    const lote = (data ?? []) as AnaliticoDashboardLinha[];
    todas.push(...lote);
    if (lote.length < PAGE_SUPABASE) break;
    offset += PAGE_SUPABASE;
  }
  return { data: await comAjustesManuais(todas, empresaId, mes), dbAtiva: true, error: null };
}

/**
 * Acrescenta as linhas sintéticas da correção manual às do relatório.
 *
 * O SEGUNDO ponto por onde o ajuste entra. Daqui ele sobe sozinho para
 * operador, equipe e setor: `escopoAnalitico` recorta por `operador_id`, por
 * `setor_id` e — no ajuste lançado para a equipe — por `ajuste_equipe_id`.
 *
 * Falha em silêncio de propósito. A tabela pode não existir ainda (a Vercel
 * publica no push, antes de a migration ser aplicada), e um relatório sem a
 * correção é muito melhor que um dashboard que não abre.
 */
async function comAjustesManuais(
  linhas: AnaliticoDashboardLinha[],
  empresaId: string,
  mes: string,
): Promise<AnaliticoDashboardLinha[]> {
  try {
    const ajustes = await ajustesDoMes(empresaId, mes);
    if (ajustes.length === 0) return linhas;
    return [...linhas, ...ajustesComoLinhas(ajustes)];
  } catch {
    return linhas;
  }
}

// ── Busca ────────────────────────────────────────────────────────────────────

export interface FiltrosAnalitico {
  empresaId: string;
  mes?: string;       // 'yyyy-MM'
  operadorId?: string | null;
  apenasNaoVistos?: boolean;
}

/** Quantas linhas a busca do líder traz de uma vez. */
export const LIMITE_BUSCA_ANALITICO = 100;

/**
 * A busca do líder no Analítico (30/09/2026): NR/código, cliente ou empresa,
 * dentro da janela da lente.
 *
 * Vai ao banco em vez de filtrar em memória porque a lista do líder chega por
 * RESUMO — as linhas de cada operador só descem quando o card abre. Trazer o
 * mês inteiro para procurar um NR seria milhares de linhas por tecla.
 *
 * A RLS de `analitico_recebimentos` é a mesma da tela (escopo ≥ 2 vê a
 * empresa); quem recorta por setor e equipe é o chamador, com a lista que ele
 * já desenha. `termo` já vem limpo de `termoParaBanco`.
 */
export async function buscarRecebimentosPorTermo(params: {
  empresaId: string;
  inicio: string;
  fim: string;
  termo: string;
}): Promise<{ data: AnaliticoRecebimento[]; error: string | null }> {
  const padrao = `%${params.termo}%`;
  const { data, error } = await supabase
    .from('analitico_recebimentos')
    .select('*, perfis(id, nome, usuario)')
    .eq('empresa_id', params.empresaId)
    .gte('data_pagamento', params.inicio)
    .lte('data_pagamento', params.fim)
    .or(`codigo.ilike.${padrao},nome_cliente.ilike.${padrao},instituicao.ilike.${padrao}`)
    .order('data_pagamento', { ascending: false })
    .order('id', { ascending: true })
    .limit(LIMITE_BUSCA_ANALITICO);
  return {
    data:  (data as unknown as AnaliticoRecebimento[]) ?? [],
    error: error?.message ?? null,
  };
}

export async function buscarAnalitico(
  filtros: FiltrosAnalitico,
): Promise<{ data: AnaliticoRecebimento[]; error: string | null }> {
  function buildQuery(from: number, to: number) {
    let q = supabase
      .from('analitico_recebimentos')
      .select('*, perfis(id, nome, usuario)')
      .eq('empresa_id', filtros.empresaId)
      .order('data_pagamento', { ascending: false })
      // `data_pagamento` EMPATA — num mês, centenas de linhas caem no mesmo dia.
      // Empate deixa a ordem livre entre as páginas paralelas, que então se
      // sobrepõem e perdem linhas do meio. `id` desempata e fecha a ordem.
      .order('id', { ascending: true })
      .range(from, to);

    if (filtros.mes) {
      const [y, m] = filtros.mes.split('-').map(Number);
      const primeiro = `${filtros.mes}-01`;
      const ultimo   = new Date(y, m, 0);
      const fim = `${filtros.mes}-${String(ultimo.getDate()).padStart(2, '0')}`;
      q = q.gte('data_pagamento', primeiro).lte('data_pagamento', fim);
    }
    if (filtros.operadorId !== undefined) {
      if (filtros.operadorId === null) {
        // Órfã é linha a vincular. A Contribuição Receptivo não tem operador de
        // propósito (é do setor), e listá-la aqui convidaria a apagá-la.
        q = q.is('operador_id', null).filter('procedencia', 'neq', PROCEDENCIA_CONTRIBUICAO);
      } else {
        q = q.eq('operador_id', filtros.operadorId);
      }
    }
    if (filtros.apenasNaoVistos) {
      q = q.eq('visto', false);
    }
    return q;
  }

  // Pagina para superar o limite padrão do PostgREST (max_rows=1000). Sem isso,
  // queries sem filtro de operador retornam apenas as primeiras 1000 linhas,
  // causando totais incorretos na visão do líder. Em ondas paralelas — ver
  // `paginarParalelo`.
  const resultado = await paginarParalelo<AnaliticoRecebimento>(async (de, ate) => {
    const { data, error } = await buildQuery(de, ate);
    return {
      data:  (data as unknown as AnaliticoRecebimento[]) ?? [],
      error: error?.message ?? null,
    };
  });

  /*
   * O QUARTO ponto por onde o ajuste entra: a LISTA que a pessoa lê.
   *
   * `AnaliticoOperador` soma o card «Total recebido» a partir destas linhas, e
   * não do resumo — então sem isto o operador via um total aqui e outro no
   * ranking da aba ao lado, que já incluía o ajuste. O líder que abre o detalhe
   * de uma pessoa via a mesma divergência.
   *
   * Fora quando o filtro é de ÓRFÃOS (`operadorId === null`): órfão é linha sem
   * operador, e o ajuste sempre tem um. Sem mês também não entra — o ajuste é
   * de competência, e uma lista sem recorte de mês somaria todos eles.
   */
  if (resultado.error || !filtros.mes || filtros.operadorId === null) return resultado;

  try {
    const somas = await somasPorOperador(filtros.empresaId, filtros.mes);
    if (somas.size === 0) return resultado;

    const doFiltro = filtros.operadorId
      ? new Map([...somas].filter(([id]) => id === filtros.operadorId))
      : somas;
    if (doFiltro.size === 0) return resultado;

    return {
      data: [
        ...ajustesComoRecebimentos(doFiltro, filtros.empresaId, filtros.mes),
        ...resultado.data,
      ],
      error: null,
    };
  } catch {
    // Tabela ainda sem migration: a lista sem a correção é melhor que uma tela
    // que não carrega.
    return resultado;
  }
}

// ── Marcar como visto ─────────────────────────────────────────────────────────

export async function marcarVistoAnalitico(
  empresaId: string,
  operadorId: string,
  mes?: string,
): Promise<void> {
  let q = supabase
    .from('analitico_recebimentos')
    .update({ visto: true })
    .eq('empresa_id', empresaId)
    .eq('operador_id', operadorId)
    .eq('visto', false);

  if (mes) {
    q = q.eq('mes_referencia', `${mes}-01`);
  }
  await q;
}

// ── Remover linhas ────────────────────────────────────────────────────────────

export function removerLinhaAnalitico(...args: Parameters<typeof removerLinhaAnaliticoNoBanco>) {
  return gravandoNoMes(() => removerLinhaAnaliticoNoBanco(...args));
}

async function removerLinhaAnaliticoNoBanco(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('analitico_recebimentos').delete().eq('id', id);
  return { error: error?.message ?? null };
}

export function removerLinhasSemOperador(...args: Parameters<typeof removerLinhasSemOperadorNoBanco>) {
  return gravandoNoMes(() => removerLinhasSemOperadorNoBanco(...args));
}

async function removerLinhasSemOperadorNoBanco(
  empresaId: string,
  loteId?: string,
): Promise<{ removidos: number; error: string | null }> {
  let q = supabase
    .from('analitico_recebimentos')
    // Sem `count: 'exact'` o banco não conta o que apagou e `removidos` saía 0.
    .delete({ count: 'exact' })
    .eq('empresa_id', empresaId)
    .is('operador_id', null)
    .filter('procedencia', 'neq', PROCEDENCIA_CONTRIBUICAO);
  if (loteId) q = q.eq('lote_id', loteId);
  const { count, error } = await q;
  return { removidos: count ?? 0, error: error?.message ?? null };
}

/** Remove TODOS os registros analíticos de um mês (usado pelo líder para reimportar do zero). */
export function limparDadosDoMes(...args: Parameters<typeof limparDadosDoMesNoBanco>) {
  return gravandoNoMes(() => limparDadosDoMesNoBanco(...args));
}

async function limparDadosDoMesNoBanco(
  empresaId: string,
  mes: string,
): Promise<{ error: string | null }> {
  const { primeiro, fim } = limitesDoMes(mes);

  const { error } = await supabase
    .from('analitico_recebimentos')
    .delete()
    .eq('empresa_id', empresaId)
    .gte('data_pagamento', primeiro)
    .lte('data_pagamento', fim);

  return { error: error?.message ?? null };
}

/**
 * O setor de quem está limpando, no mesmo vocabulário de `linhaNoEscopo`.
 *
 * A regra desta struct é uma só: **apagar exatamente o que o card do setor
 * soma**. Enquanto a limpeza e a soma respondiam "quais linhas são deste setor?"
 * de jeitos diferentes, sobrava dinheiro na tela depois de limpar o mês — ver o
 * comentário de `limparDadosDoMesSetor`.
 */
export interface EscopoLimpezaSetor {
  /** Setor em foco. `null` só em base antiga, sem setor nenhum cadastrado. */
  setorId: string | null;
  /** Perfis do setor — membros + clones que contam (`perfilIdsDoSetor`). */
  perfilIds: string[];
  /**
   * O total deste setor sai do CARIMBO do relatório (setor normal da BookPlay)
   * ou da SOMA dos operadores (setor alternativo e PaguePlay)?
   *
   * É a negação de `setorSomaPorUsuarios` — a MESMA decisão que `escopoDeSetor`
   * toma para exibir. Quem chama tem que passar a dela, não uma cópia.
   */
  porRelatorio: boolean;
}

/**
 * Versão escopada por setor de `limparDadosDoMes`. Usada por líder/gerência —
 * os dados dos DEMAIS setores ficam intactos.
 *
 * ## O defeito que esta função tinha (BookPlay, agosto/2026)
 *
 * A limpeza apagava por OPERADOR (`operador_id in perfilIdsDoSetor`), enquanto o
 * card do setor normal soma por CARIMBO (`setor_id`, ver `buscarTotalPorSetor`).
 * São conjuntos diferentes sempre que o relatório de um setor traz gente de
 * outro — o que é rotina: o arquivo do Play 5 trazia operadores do Play Mix
 * Marília e do Play 4, e todos foram carimbados como Play 5 na importação.
 *
 * O resultado, medido no banco: depois de "Limpar mês" no Play 5 sobravam 9
 * linhas carimbadas Play 5 (R$ 4.851,21) cujos operadores são de outros setores.
 * A tela continuava mostrando esse valor com o mês supostamente zerado. Pior:
 * reimportar o relatório somava o arquivo POR CIMA do resto — 7 dessas linhas
 * (R$ 2.918,00) não estavam no arquivo novo, então o card fechava em
 * R$ 146.032,70 para um relatório de R$ 143.114,70.
 *
 * Agora a limpeza espelha `linhaNoEscopo`, caso a caso:
 *
 *   • setor NORMAL (`porRelatorio`) → apaga pelo carimbo, seja de quem for o
 *     operador. É literalmente o conjunto que o card soma. As linhas de um
 *     operador do setor que foram carimbadas em OUTRO setor ficam de pé, porque
 *     é no card do outro setor que elas aparecem.
 *   • setor ALTERNATIVO / PaguePlay → apaga pelos operadores e pelas órfãs
 *     carimbadas neste setor, que é como o card desses casos soma.
 *
 * Em ambos, a linha antiga sem carimbo (anterior à migration 20260712a) cai
 * pelo operador ou por quem importou — mesma escada de `setorDaLinha`.
 */
export function limparDadosDoMesSetor(...args: Parameters<typeof limparDadosDoMesSetorNoBanco>) {
  return gravandoNoMes(() => limparDadosDoMesSetorNoBanco(...args));
}

async function limparDadosDoMesSetorNoBanco(
  empresaId: string,
  mes: string,
  escopo: EscopoLimpezaSetor,
): Promise<{ error: string | null }> {
  const { setorId, perfilIds, porRelatorio } = escopo;
  if (!setorId && !perfilIds.length) return { error: null };
  const { primeiro, fim } = limitesDoMes(mes);

  /** Recorte comum a todas as passadas: esta empresa, este mês. */
  const doMes = () => supabase
    .from('analitico_recebimentos')
    .delete()
    .eq('empresa_id', empresaId)
    .gte('data_pagamento', primeiro)
    .lte('data_pagamento', fim);

  if (porRelatorio) {
    if (setorId) {
      const { error } = await doMes().eq('setor_id', setorId);
      if (error) return { error: error.message };
    }
    if (perfilIds.length) {
      // Legado sem carimbo. O `is('setor_id', null)` é o que impede a limpeza de
      // um setor de alcançar linha carimbada em outro.
      const { error } = await doMes().in('operador_id', perfilIds).is('setor_id', null);
      if (error) return { error: error.message };

      const { error: errOrfaos } = await doMes()
        .is('operador_id', null)
        .in('importado_por_id', perfilIds)
        .is('setor_id', null);
      if (errOrfaos) return { error: errOrfaos.message };
    }
    return { error: null };
  }

  if (perfilIds.length) {
    const { error } = await doMes().in('operador_id', perfilIds);
    if (error) return { error: error.message };
  }
  if (setorId) {
    const { error } = await doMes().is('operador_id', null).eq('setor_id', setorId);
    if (error) return { error: error.message };
  }
  if (perfilIds.length) {
    const { error } = await doMes()
      .is('operador_id', null)
      .in('importado_por_id', perfilIds)
      .is('setor_id', null);
    if (error) return { error: error.message };
  }
  return { error: null };
}

/**
 * Remove os órfãos (sem operador) de um mês.
 *
 * Sem `escopo`, remove todos — é o botão de diretoria/admin. Com `escopo`,
 * remove os que a tela do setor LISTA, e a lista usa `setor_id` com fallback
 * para o setor de quem importou (`filtrarOrfaosDoSetor`). Filtrar só por
 * `importado_por_id`, como antes, deixava para trás justamente o órfão que o
 * líder estava vendo: carimbado no setor dele, importado por outra pessoa.
 */
export function removerOrfaosDoMes(...args: Parameters<typeof removerOrfaosDoMesNoBanco>) {
  return gravandoNoMes(() => removerOrfaosDoMesNoBanco(...args));
}

async function removerOrfaosDoMesNoBanco(
  empresaId: string,
  mes: string,
  escopo?: { setorId: string | null; perfilIds: string[] },
): Promise<{ error: string | null }> {
  if (escopo && !escopo.setorId && !escopo.perfilIds.length) return { error: null };
  const { primeiro, fim } = limitesDoMes(mes);

  const orfaosDoMes = () => supabase
    .from('analitico_recebimentos')
    .delete()
    .eq('empresa_id', empresaId)
    .is('operador_id', null)
    // Mesmo recorte da lista de órfãos: a contribuição do 59 fica.
    .filter('procedencia', 'neq', PROCEDENCIA_CONTRIBUICAO)
    .gte('data_pagamento', primeiro)
    .lte('data_pagamento', fim);

  if (!escopo) {
    const { error } = await orfaosDoMes();
    return { error: error?.message ?? null };
  }

  if (escopo.setorId) {
    const { error } = await orfaosDoMes().eq('setor_id', escopo.setorId);
    if (error) return { error: error.message };
  }
  if (escopo.perfilIds.length) {
    const { error } = await orfaosDoMes()
      .in('importado_por_id', escopo.perfilIds)
      .is('setor_id', null);
    if (error) return { error: error.message };
  }
  return { error: null };
}

// ── Destaques do dia ──────────────────────────────────────────────────────────

export interface DestaqueDiaAnalitico {
  dia: string;             // 'yyyy-MM-dd'
  operador_id: string;
  operador_usuario: string;
  operador_nome: string | null;
  total_recebido: number;
  total_pagamentos: number;
}

/** Retorna o operador com maior total recebido por dia do mês (RPC). */
export async function buscarDestaquesDoMes(
  empresaId: string,
  mes: string,
  equipeId?: string | null,
  setorId?: string | null,
): Promise<{ data: DestaqueDiaAnalitico[]; error: string | null }> {
  const params: { p_empresa_id: string; p_mes: string; p_equipe_id?: string; p_setor_id?: string } =
    { p_empresa_id: empresaId, p_mes: mes };
  if (equipeId) params.p_equipe_id = equipeId;
  if (setorId)  params.p_setor_id  = setorId;
  const { data, error } = await supabase.rpc('fn_analitico_destaques_dia', params);
  return { data: (data ?? []) as DestaqueDiaAnalitico[], error: error?.message ?? null };
}

/**
 * O destaque do dia de CADA equipe/subgrupo, e não o único destaque do dia.
 *
 * O destaque único sempre premiava o mesmo punhado de gente: o maior
 * recebimento do setor inteiro costuma vir das mesmas equipes, e quem produz
 * muito dentro de uma equipe menor nunca aparecia. Um destaque por grupo faz a
 * comparação acontecer entre pares.
 *
 * Grupo aqui é o subgrupo da pessoa; quando a equipe não tem subgrupos, é a
 * própria equipe. A regra mora na RPC — ver
 * `fn_analitico_destaques_dia_por_grupo`.
 */
export interface DestaqueGrupoDia {
  dia: string;                 // 'yyyy-MM-dd'
  /** Id do subgrupo, ou da equipe quando não há subgrupo. `null` = sem equipe. */
  grupo_id: string | null;
  grupo_nome: string | null;
  grupo_tipo: 'subgrupo' | 'equipe';
  equipe_id: string | null;
  equipe_nome: string | null;
  operador_id: string;
  operador_usuario: string;
  operador_nome: string | null;
  total_recebido: number;
  total_pagamentos: number;
}

/**
 * Destaques do mês, um por grupo por dia.
 *
 * `indisponivel` separa "a RPC não existe neste banco" (migration pendente) de
 * "deu erro" e de "não há recebimento". A tela usa isso para voltar ao destaque
 * único em vez de mostrar um mês inteiro vazio, que é o que um `catch` genérico
 * produziria.
 */
export async function buscarDestaquesPorGrupo(
  empresaId: string,
  mes: string,
  equipeId?: string | null,
  setorId?: string | null,
): Promise<{ data: DestaqueGrupoDia[]; error: string | null; indisponivel: boolean }> {
  const params: { p_empresa_id: string; p_mes: string; p_equipe_id?: string; p_setor_id?: string } =
    { p_empresa_id: empresaId, p_mes: mes };
  if (equipeId) params.p_equipe_id = equipeId;
  if (setorId)  params.p_setor_id  = setorId;

  const { data, error } = await supabase.rpc('fn_analitico_destaques_dia_por_grupo', params);

  if (error) {
    // Só a recusa do PostgREST por assinatura não encontrada conta como
    // "ainda não instalado". Tratar qualquer erro assim esconderia falha de
    // permissão atrás de uma tela que diz que está tudo normal.
    const indisponivel = /PGRST202|Could not find the function/i.test(error.message);
    return { data: [], error: error.message, indisponivel };
  }
  return { data: (data ?? []) as DestaqueGrupoDia[], error: null, indisponivel: false };
}

// ── Varredura única do mês (base das três agregações) ────────────────────────
//
// `buscarTotalOrfaosPorSetor`, `buscarTotalPorSetor` e `buscarRecebidoPorDia`
// liam O MESMO mês, cada uma com a sua própria paginação — três downloads do
// mesmo conjunto, sendo que os órfãos são um SUBCONJUNTO do total. E as três são
// chamadas juntas nas mesmas telas (AnaliticoLider e PainelLider pedem duas num
// Promise.all; o gráfico pede a terceira ao lado).
//
// Agora existe uma leitura só, com o superconjunto de colunas, e as três
// funções derivam o resultado dela em memória. Chamadas simultâneas recebem a
// mesma Promise.
//
// ## Guardada por um minuto (21/10/2026)
//
// Só a requisição em voo era compartilhada, e a releitura a cada montagem de
// tela custava caro: 21,7 mil páginas de 65 ms em 25 h, 15% do tempo do banco
// — o mês da BookPlay são 16 páginas. Agora a leitura fica guardada por
// `VALIDADE_MES_MS`, e o número velho não aparece porque ela some antes:
//
//   - o sinal `analitico` derruba a guardada ao CHEGAR (`prefixoCacheDoSinal`),
//     antes do portão — a releitura que ele dispara já lê do banco;
//   - quem grava aqui (importar, revincular, remover, limpar) derruba ao
//     terminar (`esquecerMesAnalitico`).
//
// Sobra o caso de uma aba sem ninguém ouvindo o sinal: ela enxerga a mudança
// em até um minuto.
//
// A agregação continua no CLIENTE de propósito. A regra "este recebimento conta
// neste setor?" mora em `setoresDoOperador` (setor próprio + setores das equipes
// clonadas) e não existe em SQL; uma RPC teria que duplicá-la e as duas versões
// divergiriam — foi exatamente assim que o total do setor passou a discordar de
// Desempenho Equipes.

/** Superconjunto de colunas que as três agregações do mês consomem. */
interface LinhaMesAnalitico {
  operador_id:      string | null;
  setor_id:         string | null;
  importado_por_id: string | null;
  valor_recebido:   number;
  total_ho:         number | null;
  data_pagamento:   string;   // 'yyyy-MM-dd'
  /**
   * Quantos PAGAMENTOS esta linha representa. Ausente vale 1.
   *
   * Existe por causa do ajuste manual, que é uma linha sintética valendo zero
   * pagamentos: ele soma dinheiro e não soma evento. Contá-lo estragaria o
   * ticket médio, que é `recebido ÷ pagamentos`.
   */
  qtd?:             number;
  /** Linha sintética de ajuste manual — não veio do relatório do ERP. */
  ajuste?:          boolean;
  /**
   * De onde a linha veio. `contribuicao_59` é a Contribuição Receptivo que o 59
   * grava no setor que recebeu (14/09/2026) — sem operador, conta no setor e
   * não na empresa. Ausente em base anterior à coluna.
   */
  procedencia?:     string;
  /** Só na contribuição: o setor de quem cobrou. É a origem da linha. */
  contribuicao_de_setor_id?: string | null;
  /** Ajuste lançado para uma EQUIPE: sem operador, conta nela e no setor. */
  ajuste_equipe_id?: string | null;
  /** Espelho do extra da Retenção (20261028150000): não conta na empresa. */
  espelho_extra?: boolean;
  /** Relatório do setor (1017, 20261112150000): só no setor, não na empresa. */
  relatorio_do_setor?: string | null;
}

/** A 2ª perna do Integral, gravada pelo 59 no setor que recebeu. */
export const PROCEDENCIA_CONTRIBUICAO = 'contribuicao_59';

/** A linha é a Contribuição Receptivo escrita pelo 59? */
function ehContribuicao(l: { procedencia?: string }): boolean {
  return l.procedencia === PROCEDENCIA_CONTRIBUICAO;
}

interface MesCarregado {
  /** null = falha na leitura. */
  linhas: LinhaMesAnalitico[] | null;
  /** perfil.id → setor_id, para resolver linha sem `setor_id` carimbado. */
  setorDoPerfil: Map<string, string | null>;
}

/** Primeiro e último dia (ISO) do mês 'yyyy-MM'. */
function limitesDoMes(mes: string): { primeiro: string; fim: string } {
  return { primeiro: primeiroDiaDoMes(mes), fim: ultimoDiaDoMes(mes) };
}

/**
 * O mês de `analitico_recebimentos` numa requisição (20261030150000).
 *
 * A leitura paginada por `range` refaz o mês inteiro a cada página — o OFFSET
 * filtra e ordena tudo antes de pular —, e o mês da BookPlay são 16 páginas:
 * 15% do tempo do banco na auditoria de 30/10/2026. A função devolve o mês num
 * JSON só, com a mesma RLS (é invocadora), as mesmas colunas e a mesma ordem.
 *
 * `null` = use a paginação: a função não existe (banco sem a migration) ou a
 * chamada falhou. Função ausente não é perguntada de novo até recarregar a
 * página, para não somar um 404 a cada leitura.
 *
 * ## Já somado (20261109220000)
 *
 * Primeiro pergunta `fn_analitico_mes_agregado`: o mesmo mês, já somado por
 * operador, setor, dia e procedência, com `qtd` = quantas linhas o grupo junta
 * (outubro da BookPlay: 24.751 linhas, ~8 MB → 5.293 grupos, ~1,7 MB). Quem
 * consome só soma valor/H.O. e conta pagamentos por `qtd` — `montarOrigens`,
 * `buscarTotalOrfaosPorSetor` e `hojeDoConjunto` (celular). O
 * `importado_por_id` só vem nas linhas sem `setor_id`: todo uso dele é a
 * reserva do setor (`setor_id ?? …`). Sem a função nova (banco antigo), cai na
 * de linhas; sem as duas, na paginação.
 */
let funcaoDoMesAusente = false;
let agregadoDoMesAusente = false;

const ehFuncaoAusente = (msg: string, nome: string) =>
  new RegExp(`${nome}|does not exist|schema cache|PGRST202`, 'i').test(msg);

async function lerMesPelaFuncao<T>(
  empresaId: string,
  inicio: string,
  fim: string,
  operadores?: readonly string[],
): Promise<T[] | null> {
  const args = {
    p_empresa_id: empresaId,
    p_inicio:     inicio,
    p_fim:        fim,
    ...(operadores ? { p_operadores: [...operadores] } : {}),
  };
  if (!agregadoDoMesAusente) {
    try {
      const { data, error } = await rpcSemTipo<T[]>('fn_analitico_mes_agregado', args);
      if (!error) return Array.isArray(data) ? data : null;
      if (!ehFuncaoAusente(error.message, 'fn_analitico_mes_agregado')) return null;
      agregadoDoMesAusente = true;
    } catch {
      return null;
    }
  }
  if (funcaoDoMesAusente) return null;
  try {
    const { data, error } = await rpcSemTipo<T[]>('fn_analitico_mes_linhas', args);
    if (error) {
      if (ehFuncaoAusente(error.message, 'fn_analitico_mes_linhas')) funcaoDoMesAusente = true;
      return null;
    }
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

async function lerMesAnalitico(empresaId: string, mes: string): Promise<MesCarregado> {
  const { primeiro, fim } = limitesDoMes(mes);

  const buscar = async (nivel: 'espelho' | 'contribuicao' | 'setor' | 'minimo'): Promise<LinhaMesAnalitico[] | null> => {
    const cols = nivel === 'espelho'
      ? 'operador_id, setor_id, importado_por_id, valor_recebido, total_ho, data_pagamento, procedencia, contribuicao_de_setor_id, espelho_extra'
      : nivel === 'contribuicao'
      ? 'operador_id, setor_id, importado_por_id, valor_recebido, total_ho, data_pagamento, procedencia, contribuicao_de_setor_id'
      : nivel === 'setor'
        ? 'operador_id, setor_id, importado_por_id, valor_recebido, total_ho, data_pagamento'
        : 'operador_id, importado_por_id, valor_recebido, total_ho, data_pagamento';

    const { data, error } = await paginarParalelo<LinhaMesAnalitico>(async (de, ate) => {
      const r = await supabase
        .from('analitico_recebimentos')
        .select(cols)
        .eq('empresa_id', empresaId)
        .gte('data_pagamento', primeiro)
        .lte('data_pagamento', fim)
        // Ordem TOTAL pela PK. Sem ela as páginas paralelas se sobrepõem e o
        // card do setor muda de valor a cada carregamento — ver o contrato de
        // `paginarParalelo`. Esta é a leitura que alimenta `buscarTotalPorSetor`,
        // `buscarTotalOrfaosPorSetor` e o gráfico por dia: os três números da
        // aba Analítico saíam desta consulta sem ordem nenhuma.
        .order('id', { ascending: true })
        .range(de, ate);
      return {
        data:  (r.data as unknown as LinhaMesAnalitico[]) ?? [],
        error: r.error?.message ?? null,
      };
    });

    if (error) return null;
    return data;
  };

  // O mês numa leitura só (20261030150000). Sem a função, a paginação de antes:
  // colunas mais novas primeiro, cada uma com a sua reserva — o espelho do 994
  // (20261028150000), a contribuição (20260914220000) e o setor_id (20260712a).
  const linhas = (await lerMesPelaFuncao<LinhaMesAnalitico>(empresaId, primeiro, fim))
    ?? (await buscar('espelho')) ?? (await buscar('contribuicao'))
    ?? (await buscar('setor')) ?? (await buscar('minimo'));

  const setorDoPerfil = new Map<string, string | null>();
  // A condição era `linhas?.length`. Passou a ser «a leitura funcionou», porque
  // um mês SEM relatório ainda pode ter ajuste manual — e o ajuste precisa do
  // mapa para achar o setor de quem não tinha carimbo.
  if (linhas) {
    // Setor da EQUIPE, caindo no setor do cadastro quando a pessoa não tem
    // equipe — a mesma definição de `operadorEquipeMap`. Enquanto aqui era só
    // `perfis.setor_id`, a lista de origens do acumulado (que sai daqui) e o
    // escopo de setor (que sai do `operadorEquipeMap`) discordavam sobre a
    // mesma pessoa, e o total não fechava com a soma das origens exibidas.
    type PerfilSetor = {
      id: string;
      setor_id: string | null;
      equipes: { setor_id: string | null } | null;
    };
    let perfis = (await supabase
      .from('perfis')
      .select('id, setor_id, equipes!perfis_equipe_id_fkey(setor_id)')
      .eq('empresa_id', empresaId)).data as PerfilSetor[] | null;

    // Sem o vínculo com `equipes` (base antiga), cai no setor do cadastro.
    if (!perfis) {
      const cru = (await supabase
        .from('perfis')
        .select('id, setor_id')
        .eq('empresa_id', empresaId)).data as { id: string; setor_id: string | null }[] | null;
      perfis = cru?.map((p): PerfilSetor => ({ ...p, equipes: null })) ?? null;
    }

    for (const p of (perfis ?? [])) {
      setorDoPerfil.set(p.id, p.equipes?.setor_id ?? p.setor_id ?? null);
    }
  }

  // `linhas === null` é falha de leitura, e continua sendo: acrescentar ajuste a
  // um mês que não carregou produziria um total que é só o ajuste — pior que a
  // tela dizer que não conseguiu ler.
  if (linhas === null) return { linhas, setorDoPerfil };

  return {
    linhas: [...linhas, ...await linhasDeAjusteDoMes(empresaId, mes, setorDoPerfil)],
    setorDoPerfil,
  };
}

/**
 * O TERCEIRO ponto por onde o ajuste manual entra.
 *
 * `comAjustesManuais` cobre o dashboard e o resumo por operador. Esta varredura
 * é outra fonte — dela saem o **total do setor** (`buscarTotalPorSetor`) e o
 * **gráfico por dia** (`buscarRecebidoPorDia`), e nenhuma das duas passava pelos
 * outros dois pontos. O resultado era um lançamento que mexia no card do
 * operador e não mexia no card do setor logo ao lado, na mesma tela.
 *
 * As linhas sintéticas entram aqui, uma vez, e as três agregações que derivam
 * desta leitura passam a enxergá-las juntas.
 *
 *   • o ajuste de PESSOA tem operador, e `buscarTotalOrfaosPorSetor` o pula; o
 *     de equipe e de setor (26/10/2026) não tem, e entra nela de propósito: é
 *     dinheiro do setor sem pessoa — é por essa soma que o setor alternativo e
 *     a Cofen o enxergam;
 *   • `qtd: 0` mantém o ticket médio honesto — ajuste é dinheiro, não pagamento;
 *   • o setor é o CARIMBADO no lançamento, com o setor atual da pessoa como
 *     reserva. Carimbo primeiro porque mover alguém de setor em setembro não
 *     pode reescrever de qual setor foi o dinheiro de agosto.
 *
 * Falha em silêncio, como os outros pontos: a tabela pode não existir ainda.
 */
async function linhasDeAjusteDoMes(
  empresaId: string,
  mes: string,
  setorDoPerfil: Map<string, string | null>,
): Promise<LinhaMesAnalitico[]> {
  try {
    const linhas: LinhaMesAnalitico[] = [];
    for (const a of await ajustesDoMes(empresaId, mes)) {
      if (!a.valor) continue;
      const operador = a.alvo === 'operador' ? a.operadorId : null;
      const setor = a.setorId ?? (operador ? setorDoPerfil.get(operador) ?? null : null);
      linhas.push({
        operador_id:      operador,
        setor_id:         setor,
        importado_por_id: null,
        valor_recebido:   a.valor,
        total_ho:         a.valorHo,
        data_pagamento:   a.dia,
        qtd:              0,
        ajuste:           true,
        // Equipe e setor: dinheiro do PRÓPRIO setor. A origem dele no
        // acumulado é o setor dono, e não «sem operador».
        ...(operador ? {} : { contribuicao_de_setor_id: setor }),
        ...(a.alvo === 'equipe' ? { ajuste_equipe_id: a.equipeId } : {}),
        // Relatório do setor (1017): o mesmo caminho do ajuste de setor, mais
        // a marca que o tira do total da empresa.
        ...(a.relatorio ? { relatorio_do_setor: a.relatorio } : {}),
      });
    }
    return linhas;
  } catch {
    return [];
  }
}

/** Ver «Guardada por um minuto» no início desta seção. */
const VALIDADE_MES_MS = 60_000;

/** Descarta o mês guardado de todas as empresas. Quem grava chama ao terminar. */
export function esquecerMesAnalitico(): void {
  invalidarCache(prefixoCacheDoSinal('analitico'));
}

/**
 * Executa a gravação e, dando certo ou não, descarta o mês guardado — a
 * gravação pode ter ido ao banco mesmo quando a resposta volta com erro.
 */
async function gravandoNoMes<T>(gravar: () => Promise<T>): Promise<T> {
  try {
    return await gravar();
  } finally {
    esquecerMesAnalitico();
  }
}

/**
 * Lê o mês uma vez, compartilhando a requisição entre chamadas simultâneas.
 * Nunca rejeita: falha vira `linhas: null`, como as funções antigas faziam —
 * e falha não fica guardada.
 */
function lerMesAnaliticoDedup(empresaId: string, mes: string): Promise<MesCarregado> {
  return lerComCache(
    `${prefixoCacheDoSinal('analitico', empresaId)}mes:${mes}`,
    VALIDADE_MES_MS,
    () => lerMesAnalitico(empresaId, mes)
      .catch((): MesCarregado => ({ linhas: null, setorDoPerfil: new Map() })),
    { guardarSe: m => m.linhas !== null },
  );
}

/** Setor de uma linha: o carimbado na importação; senão o setor de quem importou. */
function setorDaLinha(l: LinhaMesAnalitico, setorDoPerfil: Map<string, string | null>): string | null {
  return l.setor_id ?? setorDoPerfil.get(l.importado_por_id ?? '') ?? null;
}

// ── Total dos órfãos (sem operador) por setor ─────────────────────────────────
// Órfão pertence ao setor da importação (setor_id da linha; linhas antigas caem
// no setor de quem importou). O card "Total recebido" do setor e o painel do
// setor em Desempenho Equipes somam esses valores — sem isso o card fica menor
// que o total do relatório sempre que o arquivo traz operadores sem conta.
//
// A Contribuição Receptivo (`contribuicao_59`) também é dinheiro do setor sem
// operador, e entra aqui: é por esta soma que o setor ALTERNATIVO a enxerga. Ela
// só fica fora da LISTA de órfãos e da remoção — não é linha a vincular.

export async function buscarTotalOrfaosPorSetor(
  empresaId: string,
  mes: string,   // 'yyyy-MM'
): Promise<Record<string, { total: number; qtd: number }>> {
  const { linhas, setorDoPerfil } = await lerMesAnaliticoDedup(empresaId, mes);
  if (!linhas?.length) return {};

  const porSetor: Record<string, { total: number; qtd: number }> = {};
  for (const l of linhas) {
    if (l.operador_id != null) continue;   // só órfãos
    const sid = setorDaLinha(l, setorDoPerfil);
    if (!sid) continue;
    const acc = porSetor[sid] ?? (porSetor[sid] = { total: 0, qtd: 0 });
    acc.total += Number(l.valor_recebido) || 0;
    acc.qtd   += l.qtd ?? 1;   // ajuste de equipe/setor: dinheiro, não pagamento
  }
  return porSetor;
}

// ── Total do relatório por setor (fonte de verdade do total do setor NORMAL) ──
// Soma TODAS as linhas do mês agrupadas pelo setor_id carimbado na importação
// (operadores + órfãos). É o "total do relatório" que o setor normal deve
// mostrar — sem depender de cadastro de operador nem de clones. Órfão/linha
// antiga sem setor_id cai no setor de quem importou (mesma regra dos órfãos).

export interface TotalDoSetor {
  /** Já LÍQUIDO das origens desmarcadas — é o número do card. */
  total: number;
  ho: number;
  qtd: number;
  /** De onde veio cada pedaço, para a tela listar e permitir desmarcar. */
  origens: OrigemDoAcumulado[];
  /** Quanto saiu do total por exclusão. 0 quando nada foi desmarcado. */
  excluido: number;
  /**
   * Quanto do `total` é Contribuição Receptivo — as linhas `contribuicao_59`
   * que o 59 gravou no setor (14/09/2026). JÁ ESTÁ dentro de `total`: é o valor
   * que o card do Receptivo mostra, e ninguém soma por cima.
   */
  contribuicao: number;
  /** O setor tem linha do 59 no mês — então a contribuição vem dele, e não da digitada. */
  do59: boolean;
}

export async function buscarTotalPorSetor(
  empresaId: string,
  mes: string,   // 'yyyy-MM'
  /** Origens fora do acumulado, por setor — `buscarExclusoesSetor`. */
  exclusoes: ExclusoesPorSetor = {},
): Promise<Record<string, TotalDoSetor>> {
  const { linhas, setorDoPerfil } = await lerMesAnaliticoDedup(empresaId, mes);
  if (!linhas?.length) return {};

  // Agrupa primeiro por setor DONO (o carimbo), depois quebra por origem. A
  // exclusão é aplicada aqui, e não em quem chama, porque `total` é lido por
  // três telas: aplicar fora seria pedir que as três lembrassem — e foi
  // exatamente assim que os totais divergiram antes.
  const linhasPorSetor = new Map<string, LinhaMesAnalitico[]>();
  for (const l of linhas) {
    const sid = setorDaLinha(l, setorDoPerfil);
    if (!sid) continue;
    const lista = linhasPorSetor.get(sid);
    if (lista) lista.push(l); else linhasPorSetor.set(sid, [l]);
  }

  const setorDoOperador = (id: string) => setorDoPerfil.get(id) ?? null;
  const porSetor: Record<string, TotalDoSetor> = {};
  for (const [sid, doSetor] of linhasPorSetor) {
    const origens = montarOrigens({
      setorId: sid,
      linhas: doSetor,
      setorDoOperador,
      excluidas: exclusoes[sid],
    });
    // A contribuição acompanha a exclusão da origem dela (o setor de quem
    // cobrou): desmarcar o Receptivo tira do total E do card do Receptivo.
    let contribuicao = 0;
    let do59 = false;
    for (const l of doSetor) {
      if (l.procedencia === 'relatorio_59') do59 = true;
      if (!ehContribuicao(l)) continue;
      do59 = true;
      const origem = origemDaLinha(l.operador_id, setorDoOperador, l.contribuicao_de_setor_id);
      if (origemConta(origem, exclusoes[sid])) contribuicao += Number(l.valor_recebido) || 0;
    }
    porSetor[sid] = {
      total:    totalLiquido(origens),
      // H.O. e quantidade acompanham o total: um acumulado sem a origem e uma
      // contagem com ela seriam dois recortes no mesmo card.
      ho:       origens.reduce((s, o) => (o.excluida ? s : s + o.ho), 0),
      qtd:      origens.reduce((s, o) => (o.excluida ? s : s + o.qtd), 0),
      origens,
      excluido: totalExcluido(origens),
      contribuicao: Math.round(contribuicao * 100) / 100,
      do59,
    };
  }
  return porSetor;
}

// ── Recebido por dia (gráfico do mês) ─────────────────────────────────────────

export interface LinhaRecebidaDia {
  operador_id: string | null;
  setor_id: string | null;
  /** Órfão sem setor_id (linhas anteriores à migration 20260712a) cai no setor
   *  de quem importou — mesma regra de buscarTotalOrfaosPorSetor. */
  importado_por_id: string | null;
  valor_recebido: number;
  data_pagamento: string;   // 'yyyy-MM-dd'
  /** Contribuição Receptivo: conta no setor, não na empresa — `linhaNoEscopo`. */
  contribuicao?: boolean;
  contribuicao_de_setor_id?: string | null;
  /** Ajuste lançado para uma EQUIPE — `linhaNoEscopo`. */
  ajuste_equipe_id?: string | null;
  /** Espelho do extra da Retenção: conta no setor, não na empresa — `linhaNoEscopo`. */
  espelho_extra?: boolean;
  /** Relatório do setor (1017): conta no setor, não na empresa — `linhaNoEscopo`. */
  relatorio_do_setor?: string | null;
  /**
   * Quantos pagamentos esta linha representa. Ausente vale 1. O mês vem já
   * somado do banco (`fn_analitico_mes_agregado`, 20261109220000): uma linha é
   * um grupo, e quem conta pagamentos soma `qtd` em vez de contar linhas.
   */
  qtd?: number;
}

/**
 * Linhas do mês, só com as colunas que o gráfico por dia precisa.
 * Vem da mesma varredura das duas funções acima (ver o bloco no início desta
 * seção) — chamar as três lado a lado custa uma leitura, não três.
 */
export async function buscarRecebidoPorDia(
  empresaId: string,
  mes: string,   // 'yyyy-MM'
): Promise<{ data: LinhaRecebidaDia[]; error: string | null }> {
  const { linhas } = await lerMesAnaliticoDedup(empresaId, mes);
  if (!linhas) return { data: [], error: 'Falha ao carregar os recebimentos do mês.' };

  return {
    data: linhas.map(l => ({
      operador_id:      l.operador_id,
      setor_id:         l.setor_id ?? null,
      importado_por_id: l.importado_por_id,
      valor_recebido:   l.valor_recebido,
      data_pagamento:   l.data_pagamento,
      contribuicao:     ehContribuicao(l),
      contribuicao_de_setor_id: l.contribuicao_de_setor_id ?? null,
      ajuste_equipe_id: l.ajuste_equipe_id ?? null,
      espelho_extra:    l.espelho_extra === true,
      relatorio_do_setor: l.relatorio_do_setor ?? null,
      // O ajuste manual continua contando 1, como quando cada linha era contada
      // (aqui ele nunca valeu 0 — o `qtd: 0` dele é do ticket médio do setor).
      qtd:              l.ajuste ? 1 : (l.qtd ?? 1),
    })),
    error: null,
  };
}

/**
 * O gráfico por dia de UM grupo de operadores (a equipe no celular).
 *
 * `buscarRecebidoPorDia` lê o mês INTEIRO da empresa — dezenas de milhares de
 * linhas em páginas paralelas — porque o gráfico do site filtra depois, por
 * setor. Para a equipe isso é desperdício: no escopo de equipe só contam as
 * linhas COM operador da equipe (`linhaNoEscopo`), então pedir só elas ao banco
 * dá o mesmo gráfico com uma fração do tráfego. Medido em 30/09/2026, quando a
 * aba da equipe no celular demorava a abrir.
 *
 * Mesmas colunas, mesma paginação ordenada por `id` e o ajuste manual do mês
 * no dia 1, como a leitura cheia faz.
 */
export async function buscarRecebidoPorDiaDosOperadores(
  empresaId: string,
  mes: string,   // 'yyyy-MM'
  operadorIds: readonly string[],
): Promise<{ data: LinhaRecebidaDia[]; error: string | null }> {
  if (operadorIds.length === 0) return { data: [], error: null };
  const [y, m] = mes.split('-').map(Number);
  const inicio = `${mes}-01`;
  const fim = `${mes}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  const ids = [...operadorIds];

  type LinhaDia = { operador_id: string | null; setor_id: string | null; valor_recebido: number; data_pagamento: string; qtd?: number };
  const pelaFuncao = await lerMesPelaFuncao<LinhaDia>(empresaId, inicio, fim, ids);
  const { data, error } = pelaFuncao ? { data: pelaFuncao, error: null } : await paginarParalelo<LinhaDia>(async (de, ate) => {
    const r = await supabase
      .from('analitico_recebimentos')
      .select('operador_id, setor_id, valor_recebido, data_pagamento')
      .eq('empresa_id', empresaId)
      .in('operador_id', ids)
      .gte('data_pagamento', inicio)
      .lte('data_pagamento', fim)
      .order('id', { ascending: true })
      .range(de, ate);
    return { data: (r.data as never) ?? [], error: r.error?.message ?? null };
  });
  if (error) return { data: [], error: 'Falha ao carregar os recebimentos do mês.' };

  const linhas: LinhaRecebidaDia[] = data.map(l => ({
    operador_id: l.operador_id,
    setor_id: l.setor_id ?? null,
    importado_por_id: null as string | null,
    valor_recebido: Number(l.valor_recebido) || 0,
    data_pagamento: l.data_pagamento,
    qtd: l.qtd ?? 1,
  }));
  const doGrupo = new Set(ids);
  const ajustes = (await buscarAjustesComoLinhasDia(empresaId, mes))
    .filter(a => a.operador_id && doGrupo.has(a.operador_id));
  return { data: [...linhas, ...ajustes], error: null };
}

/**
 * Os ajustes do mês no formato do gráfico por dia.
 *
 * Existe para o gráfico da **PaguePlay**, que não é alimentado pelo analítico:
 * ele recebe as linhas do relatório de recebimento diário por `linhasExternas`,
 * e por isso não passava pela varredura onde o ajuste é injetado. O resultado
 * era um gráfico contradizendo os cards da mesma tela.
 *
 * Cada pedaço no dia em que o card foi alterado (26/10/2026); o de equipe e o
 * de setor vêm sem operador, com o setor (e a equipe) do lançamento.
 */
export async function buscarAjustesComoLinhasDia(
  empresaId: string,
  mes: string,
): Promise<LinhaRecebidaDia[]> {
  try {
    return (await ajustesDoMes(empresaId, mes))
      .filter(a => a.valor)
      .map((a): LinhaRecebidaDia => {
        const operador = a.alvo === 'operador' ? a.operadorId : null;
        return {
          operador_id:      operador,
          setor_id:         a.setorId,
          importado_por_id: null,
          valor_recebido:   a.valor,
          data_pagamento:   a.dia,
          ...(operador ? {} : { contribuicao_de_setor_id: a.setorId }),
          ...(a.alvo === 'equipe' ? { ajuste_equipe_id: a.equipeId } : {}),
          ...(a.relatorio ? { relatorio_do_setor: a.relatorio } : {}),
        };
      });
  } catch {
    return [];
  }
}

// ── Equipes e mapa operador→equipe ────────────────────────────────────────────

export interface EquipeAnalitico {
  id: string;
  nome: string;
  setor_id: string | null;
}

export interface OperadorEquipeInfo {
  equipe_id:   string | null;
  equipe_nome: string;
  setor_id:    string | null;
  /**
   * Setores em que a pessoa conta SEM estar numa equipe deles: o líder de
   * equipe de setor alternativo conta no total do setor e em nenhuma equipe
   * de lá (`liderEmAlternativo.ts`, 06/10/2026).
   */
  setores_extra?: string[];
}

/** equipe_id → setor_id, para resolver o setor DONO de uma equipe clonada. */
export function mapaSetorDaEquipe(equipes: EquipeAnalitico[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of equipes) if (e.setor_id) m.set(e.id, e.setor_id);
  return m;
}

/**
 * Setores em que o recebimento do operador conta: o setor dele MAIS os setores
 * donos das equipes em que ele é clone (equipe_operadores_clones). É o que
 * permite o setor misto emprestar operadores para play 4 / play 5 sem que eles
 * saiam do setor de origem.
 *
 * FONTE ÚNICA — todo painel que pergunta "este operador conta neste setor?"
 * precisa usar esta função. Quando o card do setor usava esta regra e o
 * "Total recebido" usava `info.setor_id === setorId`, os dois divergiam.
 *
 * Não vale para EXCLUSÃO: apagar dados continua sendo pelo setor dono do
 * operador (perfilIdsDoSetor), senão um setor apagaria dados de outro.
 *
 * ⚠️ A mesma regra existe em SQL: `fn_setores_do_operador(uuid)`, criada em
 * `20260731e_comemoracoes.sql` para decidir na tela de quem a comemoração
 * explode, e hoje também usada para rotear os pedidos de autorização
 * (`20260818200000`). São duas implementações da mesma regra, e isso só se
 * sustenta porque as perguntas são diferentes o bastante:
 *
 *   • aqui: "o recebimento desta pessoa entra na conta deste setor?" — em
 *     memória, sobre mapas já carregados, para agregação em massa;
 *   • lá: "quem supervisiona esta pessoa?" — no servidor. Não pode sair do
 *     cliente: quem decide quem autoriza não pode ser o navegador de quem está
 *     pedindo.
 *
 * Mudou a regra de clone, mudam as duas. Esta nota existe nos dois lugares.
 */
export function setoresDoOperador(
  operadorId: string,
  operadorEquipeMap: Record<string, OperadorEquipeInfo>,
  equipesExtrasPorOperador: Record<string, string[]>,
  setorDaEquipe: Map<string, string>,
): Set<string> {
  const out = new Set<string>();
  const proprio = operadorEquipeMap[operadorId]?.setor_id;
  if (proprio) out.add(proprio);
  for (const sid of operadorEquipeMap[operadorId]?.setores_extra ?? []) out.add(sid);
  for (const eqId of equipesExtrasPorOperador[operadorId] ?? []) {
    const sid = setorDaEquipe.get(eqId);
    if (sid) out.add(sid);
  }
  return out;
}

export interface ComposicaoEquipes {
  equipes: EquipeAnalitico[];
  operadorEquipeMap: Record<string, OperadorEquipeInfo>;
  equipesExtrasPorOperador: Record<string, string[]>;
  /** Situação de cada operador NAQUELE mês (ativo/férias/desligado). */
  situacaoPorOperador: Record<string, string>;
  /** true = veio do retrato congelado do mês; false = estado de hoje. */
  doRetrato: boolean;
  /**
   * Quem está aqui só como FANTASMA: foi transferido neste mês e o recebimento
   * ficou na equipe de origem (migration 20260813b, `fantasmaTransferencia.ts`).
   *
   * Ausente no caso normal — nenhuma tela paga nada por isso. Quem renderiza
   * equipe usa para destacar a pessoa e oferecer ao líder o botão de tirar.
   */
  transferidos?: Record<string, MarcaTransferido>;
}

/**
 * Quem estava em qual equipe e setor — NO MÊS PEDIDO.
 *
 * ## Por que o mês importa
 *
 * Os valores do analítico sempre foram históricos: cada linha tem o seu mês.
 * Mas o AGRUPAMENTO era lido das tabelas de hoje, então mover alguém de equipe
 * reescrevia o passado: ao filtrar julho, o operador aparecia na equipe de
 * agosto. Pior com situação — colocar alguém de férias hoje o apagava do
 * ranking de julho, um mês que ele trabalhou inteiro.
 *
 * Agora existe `composicao_mes` (migration 20260803c), um retrato por mês. Mês
 * fechado lê o retrato; o mês corrente continua ao vivo, porque ele ainda está
 * acontecendo — e o retrato dele é refeito todo dia às 23:50.
 *
 * Sem `mes`, ou sem retrato gravado para aquele mês, cai no estado de hoje: é o
 * comportamento antigo, e é melhor que uma tela vazia.
 */
export async function buscarEquipesComOperadores(
  empresaId: string,
  mes?: string | null,
): Promise<ComposicaoEquipes> {
  /*
   * Guardada por `VALIDADE_COMPOSICAO_MS` e compartilhada entre quem pede junto
   * (17/09/2026): o Dashboard relia isto a cada acordo salvo na empresa, por
   * cada painel aberto. Quem grava invalida — ver `composicaoCache.ts`.
   *
   * Resposta vazia não é guardada: as leituras abaixo engolem erro de rede e
   * devolvem listas vazias, e guardar isso deixaria o painel sem equipes por
   * minuto e meio.
   */
  return lerComCache(
    chaveComposicao(empresaId, mes ?? null),
    VALIDADE_COMPOSICAO_MS,
    async () => {
      if (mes && !ehMesAtual(mes)) {
        const retrato = await buscarComposicaoDoRetrato(empresaId, mes);
        if (retrato) return semLiderNaEquipeDeAlternativo(empresaId, mes, retrato);
      }
      return semLiderNaEquipeDeAlternativo(empresaId, mes ?? null, await buscarComposicaoAoVivo(empresaId, mes ?? null));
    },
    { guardarSe: c => c.equipes.length > 0 || Object.keys(c.operadorEquipeMap).length > 0 },
  );
}

/**
 * A composição com o líder FORA das equipes de setor alternativo que ele
 * lidera — contando, uma vez, só no total do setor (`liderEmAlternativo.ts`).
 *
 * Mês fechado lê a liderança e a chave `alternativo` do retrato; o corrente,
 * de hoje. Falha de leitura devolve a composição como veio: é o comportamento
 * de antes, e melhor que um painel vazio.
 */
async function semLiderNaEquipeDeAlternativo(
  empresaId: string, mes: string | null, comp: ComposicaoEquipes,
): Promise<ComposicaoEquipes> {
  try {
    const [setoresRes, altDoMes, lideresDoMes] = await Promise.all([
      buscarChaveAlternativoDosSetores(empresaId),
      buscarAlternativosDoRetrato(empresaId, mes),
      comp.doRetrato && mes
        ? tabelaSemTipo<LinhaComposicaoLider>('composicao_mes_lider')
            .select('equipe_id, lider_id, ordem').eq('empresa_id', empresaId).eq('mes', mes)
            .then(r => (r.error ? null : (r.data ?? []).map(l => ({ equipe_id: l.equipe_id, lider_id: l.lider_id }))))
        : buscarEquipeMembros({ empresaId, papel: 'lider' })
            .then(v => v.map(l => ({ equipe_id: l.equipe_id, lider_id: l.pessoa_id }))),
    ]);
    if (setoresRes.error || !lideresDoMes) return comp;
    const alternativos = new Set<string>();
    for (const s of (setoresRes.data as { id: string; alternativo: boolean | null }[] | null) ?? []) {
      if (altDoMes?.get(s.id) ?? s.alternativo) alternativos.add(s.id);
    }
    if (!alternativos.size) return comp;
    const ajustada = liderNaoContaEmEquipeDeAlternativo({
      operadorEquipeMap:        comp.operadorEquipeMap,
      equipesExtrasPorOperador: comp.equipesExtrasPorOperador,
      lideradas:                equipesLideradasPorPessoa(lideresDoMes),
      setorDaEquipe:            mapaSetorDaEquipe(comp.equipes),
      nomeDaEquipe:             new Map(comp.equipes.map(e => [e.id, e.nome] as const)),
      alternativos,
    });
    return { ...comp, ...ajustada };
  } catch {
    return comp;
  }
}

/**
 * Quem foi transferido NESTE mês e ainda deixa o recebimento na equipe antiga.
 *
 * Só o mês corrente pergunta isso: os anteriores leem `composicao_mes`, o
 * retrato congelado, onde a pessoa já está registrada no lugar em que estava.
 *
 * Tolerante à migration 20260813b pendente — lista vazia em vez de tela
 * quebrada, mesmo padrão de `buscarExclusoesSetor`.
 */
export async function buscarFantasmasDoMes(
  empresaId: string, mes: string,
): Promise<FantasmaTransferencia[]> {
  // Cliente tipado, não `tabelaSemTipo`: a tabela já está em
  // `database.types.ts`, e o helper sem tipo só expõe `eq(string)` — não daria
  // para filtrar o booleano nem o `IS NULL` que definem "fantasma de pé".
  //
  // `perfil_nome` vem da coluna, não de JOIN: a empresa de ORIGEM não enxerga o
  // perfil de quem foi para a outra empresa, e é nela que o fantasma aparece.
  const { data, error } = await supabase
    .from('perfis_transferencias')
    .select('id, perfil_id, perfil_nome, origem_equipe_id, origem_setor_id, tipo')
    .eq('empresa_id', empresaId)
    .eq('mes', mes)
    .eq('fantasma_ativo', true)
    .is('desfeita_em', null);

  if (error || !data) return [];

  return data.map(l => ({
    id:             l.id,
    perfilId:       l.perfil_id,
    nome:           l.perfil_nome ?? null,
    origemEquipeId: l.origem_equipe_id,
    origemSetorId:  l.origem_setor_id,
    tipo:           l.tipo === 'empresa' ? 'empresa' as const : 'setor' as const,
  }));
}

/**
 * Quanto o fantasma leva embora se a liderança tirá-lo da equipe.
 *
 * É o número que a confirmação mostra. Sai das linhas do analítico daquele
 * operador, naquele mês, NA EMPRESA DE ORIGEM — as linhas continuam lá, com o
 * `operador_id` dele; o que muda ao tirar o fantasma é elas deixarem de ter
 * equipe, e portanto de somar em qualquer card de equipe.
 *
 * O valor NÃO sai do total da empresa nem do setor: aqueles somam pelo carimbo
 * do relatório, que não depende de quem é a pessoa hoje.
 */
export async function buscarValorDoFantasma(
  empresaId: string, mes: string, perfilId: string,
  /**
   * Fantasma de SETOR na BookPlay: só as linhas carimbadas no setor de origem
   * estão na equipe de origem (20260929211916), e só elas saem ao tirá-lo.
   */
  setorOrigemId?: string | null,
): Promise<{ total: number; linhas: number }> {
  const { primeiro, fim } = limitesDoMes(mes);
  let q = supabase
    .from('analitico_recebimentos')
    .select('valor_recebido')
    .eq('empresa_id', empresaId)
    .eq('operador_id', perfilId)
    .gte('data_pagamento', primeiro)
    .lte('data_pagamento', fim);
  if (setorOrigemId && !ehPaguePlay()) q = q.eq('setor_id', setorOrigemId);
  const { data, error } = await q;

  if (error || !data) return { total: 0, linhas: 0 };
  const total = data.reduce((s, l) => s + (Number(l.valor_recebido) || 0), 0);
  return { total, linhas: data.length };
}

interface LinhaComposicao {
  operador_id: string;
  equipe_id: string | null;
  equipe_nome: string | null;
  setor_id: string | null;
  situacao: string | null;
  equipes_clone: string[] | null;
}

interface LinhaComposicaoEquipe {
  equipe_id: string;
  nome: string;
  setor_id: string | null;
}

interface LinhaComposicaoLider {
  equipe_id: string;
  lider_id: string;
  ordem: number | null;
}

interface LinhaComposicaoSetor {
  setor_id: string;
  nome: string;
}

/** O que o card precisa para desenhar um avatar de líder. */
export interface LiderDoRetrato {
  nome: string;
  foto_url: string | null;
}

/**
 * Quem liderava cada equipe NAQUELE mês — do retrato, não de hoje.
 *
 * ## O defeito que isto corrige
 *
 * `composicao_mes` congelava a composição e `composicao_mes_equipe` o nome da
 * equipe, mas as FOTOS dos líderes o Desempenho Equipes sempre montou de
 * `equipe_lideres` ao vivo, sem filtro de mês. Filtrar agosto mostrava a
 * composição de agosto com os líderes de hoje: as equipes do Amauri apareciam
 * com a foto do Brunno Piccolo, que assumiu em setembro.
 *
 * A regra (explícito manda, legado é reserva) já foi resolvida na hora da foto,
 * dentro de `fn_composicao_mes_snapshot` — aqui só se lê o resultado. Para um
 * mês fechado não pode haver segunda avaliação: seria uma chance de a tela
 * divergir da foto.
 *
 * `null` = sem retrato de liderança para o mês (migration `20260903340000`
 * pendente, ou mês anterior a ela). Quem chama cai no caminho ao vivo, que é o
 * comportamento antigo.
 *
 * Nome e foto saem de `perfis` HOJE, de propósito: é a mesma pessoa, e ninguém
 * quer ver a foto antiga de alguém. O que o retrato responde é QUEM, não a cara.
 */
export async function buscarLideresDoRetrato(
  empresaId: string, mes: string,
): Promise<Record<string, LiderDoRetrato[]> | null> {
  const { data, error } = await tabelaSemTipo<LinhaComposicaoLider>('composicao_mes_lider')
    .select('equipe_id, lider_id, ordem')
    .eq('empresa_id', empresaId).eq('mes', mes);

  if (error || !data?.length) return null;

  // Por id, e não por `perfil = 'lider'`: quem liderava em agosto pode ter
  // mudado de cargo depois, e cair fora do filtro apagaria a foto dele do mês
  // em que ele liderava de fato.
  const ids = [...new Set(data.map(l => l.lider_id))];
  const [{ data: perfis }, retrato] = await Promise.all([
    supabase.from('perfis').select('id, nome, foto_url').in('id', ids),
    buscarPessoasDoRetrato(empresaId, mes),
  ]);

  const porId = new Map(
    ((perfis as { id: string; nome: string; foto_url: string | null }[] | null) ?? [])
      .map(p => [p.id, p]),
  );

  const saida: Record<string, LiderDoRetrato[]> = {};
  for (const l of [...data].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))) {
    const p = porId.get(l.lider_id);
    const doMes = retrato?.get(l.lider_id);
    // Perfil ilegível (RLS de setor) e fora do retrato: o vínculo existiu, mas
    // não há nome nem foto. Fica de fora em vez de virar um avatar anônimo.
    if (!p && !doMes) continue;
    // O NOME é o do mês (01/10/2026: renomear hoje não muda setembro); a foto
    // é a de hoje quando a pessoa ainda existe. Excluído depois continua no
    // card do mês em que liderava, com o que o retrato guardou.
    (saida[l.equipe_id] ??= []).push({
      nome:     doMes?.nome ?? p!.nome,
      foto_url: p?.foto_url ?? doMes?.foto_url ?? null,
    });
  }
  return saida;
}

/**
 * O nome de cada setor NAQUELE mês — do retrato, não de hoje.
 *
 * O `setor_id` do retrato sempre esteve certo; o RÓTULO é que saía de `setores`
 * ao vivo e viajava no tempo. O setor "Amauri Digital" virou "Marília Digital"
 * em 01/09/2026, e agosto passou a exibir um nome que não existiu no mês inteiro
 * que estava sendo mostrado.
 *
 * `null` = sem retrato de setor para o mês → quem chama usa os nomes de hoje,
 * que é o comportamento antigo.
 */
export async function buscarSetoresDoRetrato(
  empresaId: string, mes: string,
): Promise<Record<string, string> | null> {
  const { data, error } = await tabelaSemTipo<LinhaComposicaoSetor>('composicao_mes_setor')
    .select('setor_id, nome')
    .eq('empresa_id', empresaId).eq('mes', mes);

  if (error || !data?.length) return null;

  const saida: Record<string, string> = {};
  for (const s of data) saida[s.setor_id] = s.nome;
  return saida;
}

/** Lê o retrato congelado. `null` quando não há retrato para o mês. */
async function buscarComposicaoDoRetrato(
  empresaId: string, mes: string,
): Promise<ComposicaoEquipes | null> {
  const [pessoas, equipesRet] = await Promise.all([
    tabelaSemTipo<LinhaComposicao>('composicao_mes')
      .select('operador_id, equipe_id, equipe_nome, setor_id, situacao, equipes_clone')
      .eq('empresa_id', empresaId).eq('mes', mes),
    tabelaSemTipo<LinhaComposicaoEquipe>('composicao_mes_equipe')
      .select('equipe_id, nome, setor_id')
      .eq('empresa_id', empresaId).eq('mes', mes),
  ]);
  // Tabela ausente (migration pendente) ou mês sem retrato → caminho ao vivo.
  if (pessoas.error || !pessoas.data?.length) return null;

  const operadorEquipeMap: Record<string, OperadorEquipeInfo> = {};
  const equipesExtrasPorOperador: Record<string, string[]> = {};
  const situacaoPorOperador: Record<string, string> = {};
  const comGente = new Set<string>();

  for (const p of pessoas.data) {
    operadorEquipeMap[p.operador_id] = {
      equipe_id:   p.equipe_id ?? null,
      equipe_nome: p.equipe_nome ?? 'Sem equipe',
      setor_id:    p.setor_id ?? null,
    };
    situacaoPorOperador[p.operador_id] = p.situacao ?? 'ativo';
    if (p.equipe_id) comGente.add(p.equipe_id);
    const clones = p.equipes_clone ?? [];
    if (clones.length) {
      equipesExtrasPorOperador[p.operador_id] = clones;
      for (const eq of clones) comGente.add(eq);
    }
  }

  const equipes: EquipeAnalitico[] = (equipesRet.data ?? [])
    .filter(e => comGente.has(e.equipe_id))
    .map(e => ({ id: e.equipe_id, nome: e.nome, setor_id: e.setor_id ?? null }))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return {
    equipes, operadorEquipeMap, equipesExtrasPorOperador,
    situacaoPorOperador, doRetrato: true,
  };
}

async function buscarComposicaoAoVivo(
  empresaId: string, mes: string | null,
): Promise<ComposicaoEquipes> {
  /*
   * Desligado CONTINUA na composição — 19/08/2026.
   *
   * `definirSituacao` grava `ativo = false` para tirar o login de quem foi
   * desligado. Este `.eq('ativo', true)` lia esse campo como se fosse sobre
   * dinheiro: no instante em que a liderança marcava alguém como desligado, o
   * recebimento do mês inteiro dele saía do card da equipe e da soma por
   * equipe do setor — e a projeção mudava sozinha, sem ninguém ter apagado
   * nada. O retrato do mês (`fn_composicao_mes_snapshot`) NUNCA filtrou por
   * `ativo`, então o mês fechado e o mês corrente também discordavam.
   *
   * A regra é a mesma do `situacaoUsuario.service`: férias/desligado somem de
   * ranking e quartil (filtro na aplicação, por `situacaoPorOperador`), mas o
   * recebimento segue inteiro na equipe e no setor. Valor que entrar DEPOIS do
   * desligamento também entra — ver `resolverOperadores`.
   *
   * O que continua fora: `arquivado` (desligado de mês anterior, que já saiu
   * de todas as listas) e o perfil desativado à mão sem ser desligamento
   * (`ativo = false` com `situacao <> 'desligado'`), que é o antigo "desativar
   * usuário" e nunca representou alguém em operação.
   */
  const { data } = await supabase
    .from('perfis')
    // `perfil` entrou por causa de `equipesDaPessoa`: no cargo `lider` o
    // `equipe_id` é resíduo que a tela de Equipes não mostra. Ver `equipeDoLider.ts`.
    .select('id, perfil, equipe_id, setor_id, situacao, ativo, arquivado, desligado_em, equipes!perfis_equipe_id_fkey(id, nome, setor_id)')
    .eq('empresa_id', empresaId);

  // Equipes vêm da tabela, não dos perfis: uma equipe formada SÓ por clones
  // (ex.: "Digital Amauri" dentro do Play 5) não tem nenhum perfil apontando
  // para ela e sumia da lista — ficava sem card e sem setor no consolidado.
  const { data: equipesData } = await supabase
    .from('equipes')
    .select('id, nome, setor_id')
    .eq('empresa_id', empresaId);

  // Quem está em que equipe: `equipe_membros` (fase 5, 20261002220000), uma
  // linha por pessoa, equipe e papel, na ordem de criação. O líder entra em
  // TODAS as equipes que lidera, e o recebimento dele conta em cada uma (regra
  // de 29/09/2026, ver `equipeDoLider.ts`); a primeira liderança dá o rótulo da
  // linha da pessoa. O clone traz `conta_recebimento`.
  const vinculos = await buscarEquipeMembros({ empresaId });
  const clones = vinculos.filter(v => v.papel === 'clone');
  const membroDe = new Map<string, string>();
  for (const v of vinculos) if (v.papel === 'membro') membroDe.set(v.pessoa_id, v.equipe_id);
  const lideradasPorPessoa = equipesLideradasPorPessoa(
    vinculos.filter(v => v.papel === 'lider').map(v => ({ equipe_id: v.equipe_id, lider_id: v.pessoa_id })),
  );

  const equipesExtrasPorOperador: Record<string, string[]> = {};
  // Equipes que têm gente: membro de verdade OU clone. Sem isso, equipe vazia
  // de propósito passaria a aparecer zerada no painel.
  const comGente = new Set<string>();
  for (const c of clones) {
    // A equipe aparece mesmo com a caixinha desligada (para mostrar foto/tag do
    // líder clonado); mas só entra no cálculo de recebimento se conta_recebimento.
    comGente.add(c.equipe_id);
    if (c.conta_recebimento === false) continue;
    (equipesExtrasPorOperador[c.pessoa_id] ??= []).push(c.equipe_id);
  }

  const operadorEquipeMap: Record<string, OperadorEquipeInfo> = {};
  const situacaoPorOperador: Record<string, string> = {};

  const todasAsEquipes = ((equipesData ?? []) as {
    id: string; nome: string; setor_id: string | null;
  }[]);
  // Nome/setor da equipe resolvida por `equipe_lideres`: o embed `p.equipes` só
  // responde por `perfis.equipe_id`, e o líder não tem um que valha.
  const equipePorId = new Map(todasAsEquipes.map(e => [e.id, e]));

  for (const p of (data ?? []) as {
    id: string;
    perfil: string | null;
    equipe_id: string | null;
    setor_id: string | null;
    situacao: string | null;
    ativo: boolean | null;
    arquivado: boolean | null;
    equipes: { id: string; nome: string; setor_id: string | null } | null;
  }[]) {
    // Ver o comentário no SELECT: só o arquivado e o desativado-à-mão saem.
    if (p.arquivado === true) continue;
    if (p.ativo === false && (p.situacao ?? 'ativo') !== 'desligado') continue;
    // Todas as equipes em que a pessoa está — membro, líder ou clone — e o
    // recebimento conta em cada uma. Uma vai para `operadorEquipeMap` (rótulo e
    // setor da linha); as demais, para `equipesExtrasPorOperador`, que já é o
    // caminho por onde o clone soma nas equipes sem duplicar setor
    // (`setoresDoOperador`) nem o geral. Ver `equipeDoLider.ts`.
    //
    // A do mapa sai de membro/liderança, nunca de clone: quem é SÓ clone segue
    // «Sem equipe» com o setor do perfil, e continua contando no setor de
    // origem sem sair dele — a regra do clone de sempre.
    const lideradas = lideradasPorPessoa[p.id] ?? [];
    const membro = membroDe.get(p.id) ?? null;
    const propria = equipesDaPessoa(p.perfil, membro, lideradas);
    const todas = equipesDaPessoa(p.perfil, membro, lideradas, equipesExtrasPorOperador[p.id]);
    const equipeId = propria[0] ?? null;
    const extras = todas.filter(id => id !== equipeId);
    if (extras.length) equipesExtrasPorOperador[p.id] = extras;
    else delete equipesExtrasPorOperador[p.id];
    for (const eqId of todas) comGente.add(eqId);
    // O catálogo primeiro, o embed só como reserva. O embed responde pelo
    // `perfis.equipe_id`, e a equipe resolvida pode ser outra — usá-lo antes
    // gravaria o nome e o setor da equipe errada.
    const eq = equipeId
      ? (equipePorId.get(equipeId) ?? (equipeId === p.equipe_id ? p.equipes : null) ?? null)
      : null;
    operadorEquipeMap[p.id] = {
      equipe_id:   equipeId,
      equipe_nome: eq?.nome ?? 'Sem equipe',
      // Setor da equipe; quem não tem equipe usa o setor do próprio perfil
      setor_id:    eq?.setor_id ?? p.setor_id ?? null,
    };
    situacaoPorOperador[p.id] = p.situacao ?? 'ativo';
  }

  const equipes: EquipeAnalitico[] = todasAsEquipes
    .filter(e => comGente.has(e.id))
    .map(e => ({ id: e.id, nome: e.nome, setor_id: e.setor_id ?? null }))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  const viva: ComposicaoEquipes = {
    equipes, operadorEquipeMap, equipesExtrasPorOperador,
    situacaoPorOperador, doRetrato: false,
  };

  // Transferido no meio do mês continua contando na equipe de onde saiu, até a
  // liderança de lá decidir o contrário. Sem `mes` não há o que perguntar: o
  // fantasma é por mês, e quem chama sem mês quer o estado de hoje puro.
  if (!mes) return viva;
  const fantasmas = await buscarFantasmasDoMes(empresaId, mes);
  if (!fantasmas.length) return viva;

  const nomes = new Map(todasAsEquipes.map(e => [e.id, e.nome]));
  // BookPlay: no fantasma de setor a pessoa fica onde está e o dinheiro segue o
  // carimbo da linha — ver `aplicarFantasmas` e `buscarCreditosDeOrigem`.
  return aplicarFantasmas(viva, fantasmas, id => nomes.get(id), {
    setorFicaNoLugar: !ehPaguePlay(),
  });
}

/**
 * O que cada equipe de origem recebe de quem foi transferido de SETOR no mês.
 *
 * BookPlay (29/09/2026): a pessoa conta, onde está, só as linhas do setor
 * dela (`fn_analitico_resumo_por_operador`). As linhas do setor de onde saiu
 * vêm de `fn_analitico_recebido_fora_do_setor` e vão para a equipe de origem,
 * enquanto o fantasma estiver de pé. PaguePlay não tem esta divisão: lista vazia.
 */
export async function buscarCreditosDeOrigem(
  empresaId: string, mes: string,
  periodo?: { inicio: string; fim: string } | null,
): Promise<CreditoDeOrigem[]> {
  const [fantasmas, ajustes] = await Promise.all([
    creditosDeFantasmas(empresaId, mes, periodo),
    creditosDeAjusteDeEquipe(empresaId, mes, periodo),
  ]);
  return [...fantasmas, ...ajustes];
}

async function creditosDeFantasmas(
  empresaId: string, mes: string, periodo?: { inicio: string; fim: string } | null,
): Promise<CreditoDeOrigem[]> {
  if (ehPaguePlay()) return [];
  const fantasmas = (await buscarFantasmasDoMes(empresaId, mes)).filter(f => f.tipo === 'setor');
  if (!fantasmas.length) return [];
  const { data, error } = await rpcSemTipo<RecebidoForaDoSetor[]>('fn_analitico_recebido_fora_do_setor', {
    p_empresa_id: empresaId,
    p_mes:        mes,
    p_inicio:     periodo?.inicio ?? null,
    p_fim:        periodo?.fim ?? null,
  });
  // Migration 20260929211916 pendente: sem crédito, e o resto da tela segue.
  if (error || !data) return [];
  return creditosDeOrigem(fantasmas, data);
}

/**
 * Ajuste de recebimento lançado para uma EQUIPE (26/10/2026): conta na equipe
 * e em ninguém dela — o mesmo caminho do crédito do fantasma, que também é
 * dinheiro da equipe sem membro. O setor o recebe pelas linhas do mês
 * (`linhasDeAjusteDoMes`), não por aqui. Vale nas duas regras.
 */
async function creditosDeAjusteDeEquipe(
  empresaId: string, mes: string, periodo?: { inicio: string; fim: string } | null,
): Promise<CreditoDeOrigem[]> {
  try {
    const porEquipe = new Map<string, CreditoDeOrigem>();
    for (const a of await ajustesSemPessoa(empresaId, mes, periodo)) {
      if (a.alvo !== 'equipe' || !a.equipeId) continue;
      const atual = porEquipe.get(a.equipeId) ?? {
        perfilId: '', nome: ROTULO_AJUSTE, equipeId: a.equipeId, setorId: a.setorId,
        bruto: 0, ho: 0, ajuste: true,
      };
      atual.bruto += a.valor;
      atual.ho    += a.valorHo;
      porEquipe.set(a.equipeId, atual);
    }
    return [...porEquipe.values()];
  } catch {
    return [];
  }
}

/**
 * Os pares (pessoa, setor) cujo recebimento NÃO conta para a pessoa onde ela
 * está — a regra de Nosso produto desde 29/09/2026: a linha conta só no setor
 * em que a pessoa está no mês (`fn_analitico_recebido_fora_do_setor`, a mesma
 * conta de `fn_analitico_resumo_por_operador` e do aviso de equipe).
 *
 * Quem soma linhas cruas do analítico por pessoa (o gráfico e o «Hoje» da
 * equipe no celular) usa isto para chegar no mesmo número do card. Chave:
 * `${operador_id}|${setor_id}`. Cofen não tem esta divisão: conjunto vazio.
 */
export async function buscarParesForaDoSetor(empresaId: string, mes: string): Promise<Set<string>> {
  if (ehPaguePlay()) return new Set();
  const { data, error } = await rpcSemTipo<RecebidoForaDoSetor[]>('fn_analitico_recebido_fora_do_setor', {
    p_empresa_id: empresaId, p_mes: mes, p_inicio: null, p_fim: null,
  });
  if (error || !data) return new Set();
  return new Set(data.map(r => `${r.operador_id}|${r.setor_id}`));
}

/** A regra «a linha conta só no setor da pessoa», em pares — ver `buscarRegraSetorDaPessoa`. */
export interface RegraSetorDaPessoa {
  /** Pares `pessoa|setor` que não contam para a pessoa onde ela está. */
  foraDoSetor: Set<string>;
  /** equipe de origem → pares `pessoa|setor` que ela recebe de quem foi transferido. */
  creditosPorEquipe: Record<string, Set<string>>;
}

/**
 * O que o card da equipe no Painel Líder aplica, em forma de pares, para quem
 * soma linhas cruas chegar no mesmo número (o Dashboard, 13/10/2026).
 *
 * Uma chamada à RPC serve as duas metades: `buscarParesForaDoSetor` e
 * `buscarCreditosDeOrigem` fazem a mesma leitura cada um. Quem decide se a
 * regra vale é o banco — `fn_analitico_recebido_fora_do_setor` só devolve
 * linhas onde ela existe (Nosso produto, a partir de 09/2026); fora disso, e em
 * qualquer erro, sai vazio e a equipe soma todas as linhas dos membros, como
 * antes.
 */
export async function buscarRegraSetorDaPessoa(
  empresaId: string, mes: string,
): Promise<RegraSetorDaPessoa> {
  const vazia: RegraSetorDaPessoa = { foraDoSetor: new Set(), creditosPorEquipe: {} };
  const [{ data, error }, fantasmas] = await Promise.all([
    rpcSemTipo<RecebidoForaDoSetor[]>('fn_analitico_recebido_fora_do_setor', {
      p_empresa_id: empresaId, p_mes: mes, p_inicio: null, p_fim: null,
    }),
    buscarFantasmasDoMes(empresaId, mes),
  ]);
  if (error || !data?.length) return vazia;

  const creditosPorEquipe: Record<string, Set<string>> = {};
  for (const c of creditosDeOrigem(fantasmas.filter(f => f.tipo === 'setor'), data)) {
    if (!c.setorId) continue;
    (creditosPorEquipe[c.equipeId] ??= new Set()).add(chavePessoaSetor(c.perfilId, c.setorId));
  }
  return {
    foraDoSetor: new Set(data.map(r => chavePessoaSetor(r.operador_id, r.setor_id))),
    creditosPorEquipe,
  };
}

/** Congela o retrato do mês. Chamado depois de importar o analítico daquele
 *  mês — a única mudança de hoje que a diretoria autoriza a mexer no passado. */
export async function congelarComposicaoDoMes(
  empresaId: string, mes: string,
): Promise<void> {
  const { error } = await rpcSemTipo('fn_composicao_mes_snapshot', {
    p_empresa_id: empresaId, p_mes: mes,
  });
  // O retrato novo substitui o que estava guardado do mês.
  invalidarComposicaoEquipes();
  // Migration pendente não pode derrubar a importação, que já terminou.
  if (error) console.warn('[composicao_mes] retrato não gravado:', error.message);
}

// ── Fontes para montar o escopo do analítico ─────────────────────────────────

export interface FontesDeEscopo {
  /** Setores com `alternativo = true`: somam pelos usuários, não pelo carimbo. */
  setoresAlternativos: Set<string>;
  operadorEquipeMap: Record<string, OperadorEquipeInfo>;
  /** equipe_id em que cada operador é CLONE que conta (`conta_recebimento`). */
  equipesExtrasPorOperador: Record<string, string[]>;
  /** equipe_id → setor_id, para resolver o setor dono de uma equipe clonada. */
  setorDaEquipe: Map<string, string>;
}

/**
 * Tudo o que é preciso para responder "quem conta neste setor/equipe?".
 *
 * Junta `buscarEquipesComOperadores` (que já respeita `conta_recebimento` dos
 * clones) com a flag `setores.alternativo`. Existe para o dashboard parar de
 * montar esse conjunto à mão: ele lia `equipe_operadores_clones` cru, então
 * somava até o clone com a caixinha "conta no recebimento" DESLIGADA, e nunca
 * soube da flag de setor alternativo.
 *
 * Coluna `alternativo` ausente (migration 20260724a pendente) → conjunto vazio,
 * isto é, todos os setores são normais. Mesmo comportamento do AnaliticoLider.
 */
export async function buscarFontesDeEscopo(
  empresaId: string, mes?: string | null,
): Promise<FontesDeEscopo> {
  const [{ equipes, operadorEquipeMap, equipesExtrasPorOperador }, alt, altDoMes] = await Promise.all([
    buscarEquipesComOperadores(empresaId, mes),
    buscarChaveAlternativoDosSetores(empresaId),
    buscarAlternativosDoRetrato(empresaId, mes),
  ]);

  const setoresAlternativos = new Set<string>();
  if (!alt.error) {
    for (const s of ((alt.data ?? []) as { id: string; alternativo: boolean | null }[])) {
      // Mês fechado: a chave DAQUELE mês manda (01/10/2026). Ligar ou desligar
      // «alternativo» hoje mudava como setembro era somado. Setor que não está
      // no retrato (criado depois) fica com a chave de hoje.
      const doMes = altDoMes?.get(s.id);
      if (doMes ?? s.alternativo) setoresAlternativos.add(s.id);
    }
  }

  return {
    setoresAlternativos,
    operadorEquipeMap,
    equipesExtrasPorOperador,
    setorDaEquipe: mapaSetorDaEquipe(equipes),
  };
}

/**
 * A chave `alternativo` de HOJE de cada setor da empresa, com a mesma forma
 * da resposta do PostgREST (`{ data, error }`) que os três leitores já tratam.
 *
 * Guardada com a composição — mesmo prefixo, então `invalidarComposicaoEquipes`
 * descarta as duas juntas (09/10/2026: 16 mil leituras em 26 h, uma por
 * releitura do analítico em cada aba).
 */
export function buscarChaveAlternativoDosSetores(
  empresaId: string,
): Promise<{ data: { id: string; alternativo: boolean | null }[] | null; error: { message: string } | null }> {
  return lerComCache(
    `${PREFIXO_COMPOSICAO}alternativos:${empresaId}`,
    VALIDADE_COMPOSICAO_MS,
    async () => {
      const { data, error } = await supabase.from('setores').select('id, alternativo').eq('empresa_id', empresaId);
      return {
        data: (data as { id: string; alternativo: boolean | null }[] | null) ?? null,
        error: error ? { message: error.message } : null,
      };
    },
    { guardarSe: r => !r.error },
  );
}

/**
 * A chave `alternativo` de cada setor NAQUELE mês (`composicao_mes_setor`).
 * `null` no mês corrente, sem retrato, ou com a coluna ausente.
 */
export async function buscarAlternativosDoRetrato(
  empresaId: string, mes?: string | null,
): Promise<Map<string, boolean> | null> {
  if (!mes || ehMesAtual(mes)) return null;
  const { data, error } = await tabelaSemTipo<{ setor_id: string; alternativo: boolean | null }>('composicao_mes_setor')
    .select('setor_id, alternativo')
    .eq('empresa_id', empresaId).eq('mes', mes);
  if (error || !data?.length) return null;
  const saida = new Map<string, boolean>();
  // Linha sem a chave gravada (anterior a 20260903410000) não decide nada.
  for (const s of data) if (s.alternativo !== null) saida.set(s.setor_id, s.alternativo);
  return saida.size ? saida : null;
}

/** Operadores cujo recebimento conta no setor (membros + clones que contam). */
export function operadoresDoSetor(setorId: string, fontes: FontesDeEscopo): Set<string> {
  const out = new Set<string>();
  for (const id of Object.keys(fontes.operadorEquipeMap)) {
    if (setoresDoOperador(
      id, fontes.operadorEquipeMap, fontes.equipesExtrasPorOperador, fontes.setorDaEquipe,
    ).has(setorId)) {
      out.add(id);
    }
  }
  return out;
}

/**
 * Operadores da equipe — os próprios e os clonados nela.
 *
 * O parâmetro pede só os dois campos que a função LÊ, e não `FontesDeEscopo`
 * inteiro. `FontesDeEscopo` continua servindo (tem os dois), mas quem só tem a
 * composição em mãos — o Dashboard — não precisa mais inventar um
 * `setoresAlternativos` vazio e um `setorDaEquipe` que ninguém consulta aqui.
 * Campo falso passa no compilador e mente para quem lê.
 */
export function operadoresDaEquipe(
  equipeId: string,
  fontes: Pick<FontesDeEscopo, 'operadorEquipeMap' | 'equipesExtrasPorOperador'>,
): Set<string> {
  const out = new Set<string>();
  for (const [id, info] of Object.entries(fontes.operadorEquipeMap)) {
    if (info.equipe_id === equipeId
        || (fontes.equipesExtrasPorOperador[id] ?? []).includes(equipeId)) {
      out.add(id);
    }
  }
  return out;
}

// ── Resumo mensal (snapshot salvo na importação) ──────────────────────────────

export interface ResumoMensalAnalitico {
  total_recebido:   number;
  total_ho:         number;
  total_operadores: number;
  total_pagamentos: number;
  periodo_inicio:   string | null;
  periodo_fim:      string | null;
  atualizado_em:    string | null;
}

export async function buscarResumoMensal(
  empresaId: string,
  mes: string,
): Promise<{ data: ResumoMensalAnalitico | null; error: string | null }> {
  const { data, error } = await supabase
    .from('analitico_resumo_mensal')
    .select('total_recebido, total_ho, total_operadores, total_pagamentos, periodo_inicio, periodo_fim, atualizado_em')
    .eq('empresa_id', empresaId)
    .eq('mes', mes)
    .maybeSingle();
  return { data: data as ResumoMensalAnalitico | null, error: error?.message ?? null };
}

/** Agrega totais do mês diretamente no banco via RPC e salva o snapshot. */
export async function atualizarResumoMensal(
  empresaId: string,
  mes: string,
): Promise<void> {
  await supabase.rpc('fn_analitico_atualizar_resumo', {
    p_empresa_id: empresaId,
    p_mes:        mes,
  });
}

/**
 * Para acordos de cartão com mesmo operador e código, marca como 'pago'
 * sincronizando valor e data de pagamento (analítico tem prioridade).
 * Também atualiza status_tabulacao das linhas correspondentes.
 */
export async function sincronizarCartoesPagos(
  empresaId: string,
  mes: string,
): Promise<{ atualizados: number; error: string | null }> {
  const { data, error } = await supabase.rpc('fn_sincronizar_cartoes_pagos', {
    p_empresa_id: empresaId,
    p_mes:        mes,
  });
  return { atualizados: (data as number) ?? 0, error: error?.message ?? null };
}

// ── Verificar e atualizar status de tabulação ─────────────────────────────────

export interface StatusTabulacaoResultado {
  status: StatusTabulacaoAnalitico;
  acordoId: string | null;
  outroOperadorId: string | null;
  outroOperadorNome: string | null;
  /**
   * Linha «Extra» do relatório tabulada no acordo DIRETO do colega
   * (20261028180000). `outroOperador*` é o dono do direto.
   */
  extraDoDireto: boolean;
  /**
   * Linha Direto cujo acordo está com um colega que o relatório mostra como
   * Extra do mesmo código (20261116234244). Não é divergência: ao confirmar, o
   * colega fica Extra e o dono da linha entra como Direto. O status vem
   * `nao_tabulado`; `acordoId` e `outroOperador*` são do acordo do colega.
   */
  parPeloRelatorio: boolean;
}

/**
 * Status de tabulação de uma linha do Analítico, decidido no servidor
 * (`fn_analitico_status_tabulacao`).
 *
 *   - 'nao_tabulado': nenhum acordo com esse código
 *   - 'tabulado':     o dono da linha tem acordo desse código (DIRETO ou EXTRA)
 *   - 'divergente':   o acordo DIRETO do código é de outra pessoa
 *
 * Era uma consulta do navegador, com a RLS de quem olha: para o operador com
 * alcance «próprios» o acordo do colega não existia, e a linha nunca virava
 * Divergente. Quem é o EXTRA do NR também caía em Divergente — e confirmar
 * arrancaria o DIRETO do parceiro. Ver migration 20260928111922.
 */
export async function verificarStatusTabulacao(
  linhaId: string,
): Promise<StatusTabulacaoResultado> {
  const vazio: StatusTabulacaoResultado = {
    status: 'nao_tabulado', acordoId: null, outroOperadorId: null, outroOperadorNome: null,
    extraDoDireto: false, parPeloRelatorio: false,
  };

  const { data, error } = await rpcSemTipo<{
    status?: StatusTabulacaoAnalitico;
    acordo_id?: string | null;
    outro_operador_id?: string | null;
    outro_operador_nome?: string | null;
    extra_do_direto?: boolean;
    par_pelo_relatorio?: boolean;
    erro?: string;
  }>('fn_analitico_status_tabulacao', { p_linha_id: linhaId });

  // Falha aqui não trava ninguém: «Tabular acordo» abre o formulário, e a
  // escada de conflito de NR da planilha continua valendo por trás dele.
  if (error || !data || data.erro || !data.status) {
    if (error || data?.erro) {
      console.warn('[verificarStatusTabulacao]', error?.message ?? data?.erro);
    }
    return vazio;
  }

  return {
    status:            data.status,
    acordoId:          data.acordo_id ?? null,
    outroOperadorId:   data.outro_operador_id ?? null,
    outroOperadorNome: data.outro_operador_nome ?? null,
    extraDoDireto:     data.extra_do_direto === true,
    parPeloRelatorio:  data.par_pelo_relatorio === true,
  };
}

// ── A conferência automática, em lote (05/10/2026) ──────────────────────────
//
// Cada linha não tabulada da tela chamava `fn_analitico_status_tabulacao`
// sozinha ao montar (162 mil chamadas em 5 dias) e, se o status tinha mudado,
// gravava a linha com um UPDATE próprio — um sinal «analítico mudou» para a
// empresa inteira por linha. Agora as linhas que montam juntas viram UMA
// chamada a `fn_analitico_status_tabulacao_lote`, que também grava no banco as
// que mudaram, num UPDATE só (migration 20261005200000).
//
// O resultado fica guardado `CACHE_TABULACAO_MS`: voltar à tela ou reler a
// lista não pergunta de novo. Quem tabula ou transfere apaga a linha do cache
// (`esquecerStatusTabulacao`). O clique em «Tabular acordo» não usa nada disto
// — `verificarStatusTabulacao`, acima, pergunta na hora.

const CACHE_TABULACAO_MS = 60_000;
/** Quanto esperar as outras linhas da mesma tela antes de perguntar. */
const JANELA_LOTE_MS = 40;
/** O servidor aceita até 500; 200 deixa a resposta pequena. */
const LOTE_TABULACAO_MAX = 200;

const cacheTabulacao = new Map<string, { resultado: StatusTabulacaoResultado; ate: number }>();
let filaTabulacao = new Map<string, ((r: StatusTabulacaoResultado) => void)[]>();
let timerLoteTabulacao: ReturnType<typeof setTimeout> | null = null;

/** Tira uma linha (ou todas) do cache da conferência automática. */
export function esquecerStatusTabulacao(linhaId?: string): void {
  if (linhaId) cacheTabulacao.delete(linhaId);
  else cacheTabulacao.clear();
}

type ItemLoteTabulacao = {
  status?: StatusTabulacaoAnalitico;
  acordo_id?: string | null;
  outro_operador_id?: string | null;
  outro_operador_nome?: string | null;
  extra_do_direto?: boolean;
  par_pelo_relatorio?: boolean;
};

async function despacharLoteTabulacao(): Promise<void> {
  timerLoteTabulacao = null;
  const fila = filaTabulacao;
  filaTabulacao = new Map();
  const ids = [...fila.keys()];
  const vazio: StatusTabulacaoResultado = {
    status: 'nao_tabulado', acordoId: null, outroOperadorId: null, outroOperadorNome: null,
    extraDoDireto: false, parPeloRelatorio: false,
  };

  for (let i = 0; i < ids.length; i += LOTE_TABULACAO_MAX) {
    const parte = ids.slice(i, i + LOTE_TABULACAO_MAX);
    const { data, error } = await rpcSemTipo<{ linhas?: Record<string, ItemLoteTabulacao>; erro?: string }>(
      'fn_analitico_status_tabulacao_lote', { p_linha_ids: parte },
    );

    if (error || !data || data.erro || !data.linhas) {
      // Sem o lote (migration ainda não aplicada, ou erro): uma a uma, como antes.
      if (error || data?.erro) console.warn('[statusTabulacaoEmLote]', error?.message ?? data?.erro);
      await Promise.all(parte.map(async id => {
        const r = await verificarStatusTabulacao(id);
        for (const resolver of fila.get(id) ?? []) resolver(r);
      }));
      continue;
    }

    const ate = Date.now() + CACHE_TABULACAO_MS;
    for (const id of parte) {
      const item = data.linhas[id];
      const r: StatusTabulacaoResultado = item?.status
        ? {
            status:            item.status,
            acordoId:          item.acordo_id ?? null,
            outroOperadorId:   item.outro_operador_id ?? null,
            outroOperadorNome: item.outro_operador_nome ?? null,
            extraDoDireto:     item.extra_do_direto === true,
            parPeloRelatorio:  item.par_pelo_relatorio === true,
          }
        : vazio;
      if (item?.status) cacheTabulacao.set(id, { resultado: r, ate });
      for (const resolver of fila.get(id) ?? []) resolver(r);
    }
  }
}

/**
 * Status de tabulação para a conferência automática da linha: junta com as
 * outras linhas da tela numa chamada só e reaproveita a resposta por um
 * minuto. Quando o status mudou, o próprio servidor já gravou na linha.
 */
export function verificarStatusTabulacaoEmLote(linhaId: string): Promise<StatusTabulacaoResultado> {
  const guardado = cacheTabulacao.get(linhaId);
  if (guardado && guardado.ate > Date.now()) return Promise.resolve(guardado.resultado);
  return new Promise(resolver => {
    filaTabulacao.set(linhaId, [...(filaTabulacao.get(linhaId) ?? []), resolver]);
    if (!timerLoteTabulacao) timerLoteTabulacao = setTimeout(() => { void despacharLoteTabulacao(); }, JANELA_LOTE_MS);
  });
}

/** Atualiza status_tabulacao e acordo_id de uma linha */
export async function atualizarTabulacao(
  id: string,
  status: StatusTabulacaoAnalitico,
  acordoId: string | null,
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('analitico_recebimentos')
    .update({ status_tabulacao: status, acordo_id: acordoId })
    .eq('id', id);
  return { error: error?.message ?? null };
}

// ── Caso divergente: transferir sem autorização do líder ─────────────────────

export type TabularDivergenteResultado =
  /** O acordo saiu do outro operador e entrou no dono da linha. */
  | { ok: true; resultado: 'transferido'; acordoId: string; operadorAnteriorNome: string | null; operadorNovoNome: string | null }
  /**
   * Par pelo relatório (20261116234244): o colega ficou Extra e o dono da linha
   * ganhou o Direto. `acordoId` é o Direto novo; ninguém perdeu acordo.
   */
  | { ok: true; resultado: 'par_formado'; acordoId: string; operadorAnteriorNome: string | null; operadorNovoNome: string | null }
  /** O dono da linha já tinha o acordo (DIRETO ou EXTRA) — nada a transferir. */
  | { ok: true; resultado: 'ja_era_seu'; acordoId: string }
  /** Linha «Extra» do relatório: ligada ao direto do colega, nada transferido (20261028180000). */
  | { ok: true; resultado: 'extra_do_direto'; acordoId: string; donoDoDiretoNome: string | null }
  /** O acordo sumiu desde que a tela olhou: o código está livre para tabular. */
  | { ok: true; resultado: 'livre' }
  | { ok: false; error: string };

const MENSAGEM_ERRO_DIVERGENTE: Record<string, string> = {
  sem_sessao:             'Sua sessão expirou. Entre de novo.',
  linha_inexistente:      'Esta linha não existe mais no Analítico. Recarregue a página.',
  empresa_negada:         'Esta linha é de outra empresa.',
  linha_sem_operador:     'Esta linha não tem operador vinculado.',
  linha_sem_codigo:       'Esta linha não tem código.',
  destinatario_invalido:  'O operador desta linha não foi encontrado.',
  destinatario_desligado: 'O operador desta linha está desligado — o acordo não pode passar para ele.',
  nao_autorizado:
    'Você não tem permissão sobre o acordo do outro operador. '
    + 'O próprio operador da linha pode confirmar pela tela dele.',
  par_recusado:
    'Não foi possível criar o acordo Direto a partir do acordo do colega. '
    + 'Nada foi alterado — chame o líder.',
};

/**
 * Divergente no Analítico: o acordo passa DIRETO, numa transação no servidor
 * (`fn_analitico_tabular_divergente`), do outro operador para o operador da
 * linha — o pagamento já entrou em nome dele. Sem lixeira, sem formulário novo
 * e sem autorização de líder. O servidor re-aponta o EXTRA do par, atualiza as
 * linhas do Analítico, avisa quem perdeu (card no chat) e os líderes, e
 * registra o log.
 *
 * Quando o relatório mostra o dono do acordo como Extra do código, a mesma
 * chamada forma o par em vez de transferir (`par_formado`, 20261116234244).
 *
 * Antes era lixeira + DELETE pelo navegador: a RLS só deixa o operador apagar
 * o próprio acordo, o DELETE afetava zero linhas sem erro e o acordo ficava
 * com o dono antigo.
 */
export async function tabularDivergente(linhaId: string): Promise<TabularDivergenteResultado> {
  const { data, error } = await rpcSemTipo<{
    ok: boolean;
    erro?: string;
    resultado?: 'transferido' | 'ja_era_seu' | 'livre' | 'extra_do_direto' | 'par_formado';
    detalhe?: string;
    acordo_id?: string;
    operador_anterior_nome?: string | null;
    operador_novo_nome?: string | null;
  }>('fn_analitico_tabular_divergente', { p_linha_id: linhaId });

  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: 'O servidor não respondeu.' };
  if (!data.ok) {
    if (data.detalhe) console.warn('[tabularDivergente]', data.erro, data.detalhe);
    return { ok: false, error: MENSAGEM_ERRO_DIVERGENTE[data.erro ?? ''] ?? data.erro ?? 'Falha ao transferir.' };
  }

  if (data.resultado === 'livre') return { ok: true, resultado: 'livre' };
  if (!data.acordo_id) return { ok: false, error: 'O servidor não devolveu o acordo.' };
  if (data.resultado === 'ja_era_seu') {
    return { ok: true, resultado: 'ja_era_seu', acordoId: data.acordo_id };
  }
  if (data.resultado === 'extra_do_direto') {
    return {
      ok: true, resultado: 'extra_do_direto', acordoId: data.acordo_id,
      donoDoDiretoNome: data.operador_anterior_nome ?? null,
    };
  }
  return {
    ok: true,
    resultado:            data.resultado === 'par_formado' ? 'par_formado' : 'transferido',
    acordoId:             data.acordo_id,
    operadorAnteriorNome: data.operador_anterior_nome ?? null,
    operadorNovoNome:     data.operador_novo_nome ?? null,
  };
}

// ── Notificar todos os usuários após importação ───────────────────────────────

export async function notificarImportacaoAnalitico(
  empresaId: string,
  mes: string,
  importadorNome: string,
  /** Escopo por setor: notifica só os perfis do setor do importador +
   *  os operadores vinculados no lote (que podem ser de outro setor).
   *  Sem setor (PP/importador sem setor cadastrado) → todos, como antes. */
  escopo?: { setorId?: string | null; operadorIds?: string[] },
): Promise<void> {
  let q = supabase
    .from('perfis')
    .select('id')
    .eq('empresa_id', empresaId)
    .eq('ativo', true);
  if (escopo?.setorId) q = q.eq('setor_id', escopo.setorId);

  const { data: perfis } = await q;

  const ids = new Set<string>((perfis ?? []).map(p => p.id as string));
  // Operadores do lote: só os que ainda são desta empresa. O transferido
  // continua dono da linha, mas o aviso iria para o sino da empresa nova.
  if (escopo?.setorId && escopo.operadorIds?.length) {
    for (const id of await idsDaEmpresa(empresaId, escopo.operadorIds)) ids.add(id);
  }
  if (!ids.size) return;

  const notifs = [...ids].map(usuarioId => ({
    usuario_id: usuarioId,
    empresa_id: empresaId,
    titulo:     'Analítico atualizado',
    mensagem:   `${importadorNome} importou os recebimentos de ${mes}. Acesse a aba Analítico para ver seus pagamentos.`,
    lida:       false,
    // Destino do clique (migration 20260731a).
    rota:       ROTA_ANALITICO,
  }));

  // Inserir em chunks para não exceder limites
  const CHUNK = 100;
  for (let i = 0; i < notifs.length; i += CHUNK) {
    await supabase.from('notificacoes').insert(notifs.slice(i, i + CHUNK));
  }
}
