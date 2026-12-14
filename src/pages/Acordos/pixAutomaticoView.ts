/**
 * pixAutomaticoView.ts — as contas da tela do Pix Automático.
 *
 * ## Por que isto saiu do componente
 *
 * `PixAutomatico.tsx` tinha 1.014 linhas, 31 `useState` e 9 `useMemo`. Entre
 * eles, dois decidem DINHEIRO — o total de comissão por status e o card de
 * bônus por meta — e nenhum tinha teste, porque exercitá-los exigia montar a
 * tela inteira com autenticação, empresa e Supabase.
 *
 * Aqui são funções puras. O componente ficou com estado, efeitos e JSX.
 *
 * ## Uma correção que veio junto
 *
 * O cálculo do bônus abria `new Date()` e lia `getFullYear()`/`getMonth()`
 * para descobrir o mês corrente. Isso é a hora da MÁQUINA de quem abre a tela,
 * não o fuso da operação: num navegador fora do Brasil, na virada do mês, o
 * card somaria a comissão do mês errado. Agora o mês entra por parâmetro, e o
 * componente passa `mesAtual()`, que é São Paulo — a mesma fonte que o resto
 * do sistema usa desde a correção de datas de 2026-08.
 */
import type { MetasConfigMes } from '@/lib/supabase';
import {
  diasUteisDoMes, diasUteisDecorridos, quartilAtual,
} from '@/lib/diasUteis';
import { partesDoMes, type MesRef } from '@/lib/mesReferencia';
import { dataLocalPix, mesLocalPix, noMesPix } from '@/lib/mesPix';
import { contaNoRecebimento } from '@/lib/index';
import { pctLimitado, ritmoDoPeriodo } from '@/lib/projecaoMetas';
import {
  comissaoDe, valorAPagarDe, PIX_META_ACORDOS_DOBRA, metaDobraDoSetor,
  PIX_DIAS_UTEIS_EXPURGO,
  type MetaModoPix, type PixAutoAcordo, type PixAutoStatus,
} from '@/services/pix_automatico.service';

export interface OperadorInfo {
  id: string;
  nome: string;
  equipe_id: string | null;
  setor_id: string | null;
  perfil: string;
  /**
   * Foto do cadastro (`perfis.foto_url`) — a mesma que a barra lateral usa.
   *
   * Opcional porque quem volta pelo retrato do mês fechado não tem foto: o
   * retrato guarda onde a pessoa estava, não como ela era. Sem foto, o pódio
   * cai nas iniciais, que é o comportamento de `AvatarParticipante`.
   */
  foto_url?: string | null;
}

// ── Mapas de operador ───────────────────────────────────────────────────────

export function mapaOperadorEquipe(ops: OperadorInfo[]): Record<string, string | null> {
  const m: Record<string, string | null> = {};
  for (const o of ops) m[o.id] = o.equipe_id;
  return m;
}

export function mapaOperadorSetor(ops: OperadorInfo[]): Record<string, string | null> {
  const m: Record<string, string | null> = {};
  for (const o of ops) m[o.id] = o.setor_id;
  return m;
}

/**
 * Quem faz Pix: o filtro de pessoa e o vínculo («registrar em nome de»).
 *
 * `elite` ENTRA: é operador que também lidera, o recebimento dele conta no
 * relatório como o de qualquer um, e ele já aparecia no ranking e nos quartis.
 * A comparação estrita com `'operador'` que existia aqui era a única das quatro
 * listas do projeto que o deixava de fora — ver
 * `PERFIS_QUE_CONTAM_NO_RECEBIMENTO` em `lib/index.ts`.
 *
 * `lider` ENTRA também, só aqui no Pix (pedido de 04/12/2026: «líder também
 * conta caso ele fizer Pix automático»). O Pix do líder já contava no ranking,
 * na comissão e na premiação — eles leem as linhas, não esta lista —, mas ele
 * sumia do filtro e a gerência não conseguia registrar no nome dele. No
 * recebimento (quartis, ranking do Analítico) o líder segue fora.
 *
 * Gerência e acima seguem fora: supervisionam, não fazem Pix.
 */
export function apenasOperadores(ops: OperadorInfo[]): OperadorInfo[] {
  return ops.filter(o => contaNoRecebimento(o.perfil) || ehLiderDeEquipe(o.perfil));
}

function ehLiderDeEquipe(perfil: string | null | undefined): boolean {
  return String(perfil ?? '').toLowerCase().trim() === 'lider';
}

/**
 * O líder sem equipe no cadastro conta na equipe que ele LIDERA (04/12/2026).
 *
 * O líder não costuma ter `perfis.equipe_id`: ele chega à equipe por
 * `equipe_lideres`. No Pix isso jogava o Pix do próprio líder em «Sem
 * equipe» — o Luan Barreto tinha R$ 16.263,85 aprovados em dezembro fora da
 * meta da equipe Luan. Pedido: «líder também conta caso ele fizer Pix».
 *
 * Só preenche quando não há dúvida: líder sem equipe no cadastro e UMA equipe
 * liderada no setor dele (ou uma só no total, se o cadastro não tem setor).
 * Quem lidera duas equipes do mesmo setor fica como estava — escolher uma
 * seria inventar. Quem já tem equipe no cadastro também fica.
 */
export function equipeDoLiderPeloVinculo(
  ops: OperadorInfo[],
  lideres: readonly { lider_id: string; equipe_id: string }[],
  setorDaEquipe: Record<string, string | null>,
): OperadorInfo[] {
  if (lideres.length === 0) return ops;
  const lideradas = new Map<string, string[]>();
  for (const l of lideres) {
    const lista = lideradas.get(l.lider_id) ?? [];
    if (!lista.includes(l.equipe_id)) lista.push(l.equipe_id);
    lideradas.set(l.lider_id, lista);
  }
  let mudou = false;
  const saida = ops.map(o => {
    if (o.equipe_id || !ehLiderDeEquipe(o.perfil)) return o;
    const todas = lideradas.get(o.id) ?? [];
    const candidatas = o.setor_id ? todas.filter(e => setorDaEquipe[e] === o.setor_id) : todas;
    if (candidatas.length !== 1) return o;
    mudou = true;
    return { ...o, equipe_id: candidatas[0] };
  });
  return mudou ? saida : ops;
}

/**
 * Os operadores que o seletor de operador oferece, dado o recorte em cima dele.
 *
 * Queixa de 05/10/2026: escolhida a equipe da Luciana, o seletor de operador
 * continuava listando a empresa inteira. Agora segue a cascata da barra:
 * com equipe, só quem é DELA; sem equipe e com setor, só quem é do setor (o
 * cadastro ou um clone lá); sem nenhum dos dois, todos.
 *
 * A equipe é a de `porEquipe` — o mesmo mapa que `filtrarItensPix` usa para
 * recortar a tabela. Se o seletor e a tabela lessem a equipe de lugares
 * diferentes, escolher um operador da lista poderia devolver tabela vazia.
 *
 * No setor entra também quem tem LINHA visível nele (`itens`): quem mudou de
 * setor no meio do mês tem acordo carimbado no anterior, e a tabela mostra
 * essa linha — o seletor não pode esconder o dono dela.
 */
export function operadoresDoRecorte(
  ops: OperadorInfo[],
  recorte: { equipeId?: string | null; setorId?: string | null },
  mapas: MapasOperador,
  itens: readonly Pick<PixAutoAcordo, 'setor_id' | 'operador_id'>[] = [],
): OperadorInfo[] {
  const { equipeId, setorId } = recorte;
  if (equipeId) return ops.filter(o => mapas.porEquipe[o.id] === equipeId);
  if (setorId) {
    const comLinha = new Set(itens
      .filter(i => linhaVisivelNoSetor(i, setorId, mapas.porSetor, mapas.setoresDaPessoa))
      .map(i => i.operador_id));
    return ops.filter(o => mapas.porSetor[o.id] === setorId
      || (mapas.setoresDaPessoa?.[o.id]?.includes(setorId) ?? false)
      || comLinha.has(o.id));
  }
  return ops;
}

export const MAX_SUGESTOES_VINCULO = 8;

/** Sugestões do campo de vínculo. Busca vazia não sugere nada. */
export function sugerirOperadores(ops: OperadorInfo[], busca: string): OperadorInfo[] {
  const termo = busca.trim().toLowerCase();
  if (!termo) return [];
  return ops
    .filter(o => o.nome.toLowerCase().includes(termo))
    .slice(0, MAX_SUGESTOES_VINCULO);
}

// ── Clones ──────────────────────────────────────────────────────────────────
//
// O setor Treinamento é alternativo e vive de clones: o operador continua com
// o setor e a equipe de origem no cadastro (`perfis.setor_id`) e aparece
// também numa equipe do Treinamento (`equipe_operadores_clones`). A aba lia só
// `perfis.setor_id = setor do líder`, e o líder do Treinamento abria o vínculo
// sem ninguém para escolher — não conseguia registrar Pix para os operadores
// (queixa de 22/09/2026). O banco nunca recusou: a policy de INSERT pede
// escopo Pix de setor, não o mesmo setor do operador.

export interface CloneDeEquipe { operador_id: string; equipe_id: string }

export interface OndeFoiClonado { setor_id: string; equipe_id: string }

/**
 * Onde cada pessoa foi clonada: `operador_id → [{ setor_id, equipe_id }]`.
 *
 * Só contam equipes de `equipes` — a lista que a tela já recortou pelo escopo.
 * Clone numa equipe sem setor não leva a setor nenhum, e fica de fora.
 */
export function clonesPorOperador(
  clones: readonly CloneDeEquipe[],
  equipes: readonly { id: string; setor_id: string | null }[],
): Record<string, OndeFoiClonado[]> {
  const setorDaEquipe = new Map<string, string | null>(equipes.map(e => [e.id, e.setor_id]));
  const m: Record<string, OndeFoiClonado[]> = {};
  for (const c of clones) {
    const setor = setorDaEquipe.get(c.equipe_id);
    if (!setor) continue;
    (m[c.operador_id] ??= []).push({ setor_id: setor, equipe_id: c.equipe_id });
  }
  return m;
}

/**
 * A lista do líder preso a um setor, com os clones desse setor dentro.
 *
 * O clone entra com o setor e a equipe do CLONE, e não os do cadastro: para
 * quem olha o Treinamento, é lá que a pessoa está. É isso que faz o filtro de
 * equipe, a meta por equipe e o carimbo do registro caírem no Treinamento.
 *
 * `perfisDosClones` são os perfis que a consulta por setor não trouxe. Quem já
 * está na lista não se repete.
 */
export function incluirClonesDoSetor<T extends OperadorInfo>(
  ops: readonly T[],
  perfisDosClones: readonly T[],
  clones: Record<string, OndeFoiClonado[]>,
  setorId: string,
): T[] {
  const porId = new Map<string, T>();
  for (const o of [...ops, ...perfisDosClones]) {
    if (porId.has(o.id)) continue;
    const clone = o.setor_id === setorId
      ? undefined
      : clones[o.id]?.find(c => c.setor_id === setorId);
    porId.set(o.id, clone ? { ...o, setor_id: setorId, equipe_id: clone.equipe_id } : o);
  }
  return [...porId.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/**
 * O setor carimbado no registro feito em nome de outra pessoa.
 *
 * O do cadastro dela — a menos que a tela esteja olhando um setor em que ela
 * foi clonada. Aí é o setor olhado: o registro que o Treinamento faz para um
 * clone é do Treinamento. Carimbado com a origem, ele sumiria da lista de quem
 * acabou de registrar, que só lê o próprio setor.
 */
export function setorDoRegistroPix(
  dono: Pick<OperadorInfo, 'id' | 'setor_id'>,
  setorFoco: string | null,
  clones: Record<string, OndeFoiClonado[]>,
): string | null {
  if (setorFoco && setorFoco !== dono.setor_id
      && clones[dono.id]?.some(c => c.setor_id === setorFoco)) {
    return setorFoco;
  }
  return dono.setor_id;
}

// ── Linha compartilhada entre origem e clone ────────────────────────────────
//
// Queixa de 29/09/2026: o Pix Automático da Cibele (Receptivo, clonada no
// Treinamento) não aparecia para a Samara, líder do Treinamento. A consulta do
// líder recorta pelo setor CARIMBADO na linha, e o carimbo é um só: quem
// registra em nome próprio carimba o cadastro (Receptivo), quem registra pelo
// Treinamento carimba o Treinamento. Cada lado via metade.
//
// A regra agora: a linha de uma pessoa clonada aparece nos DOIS setores dela —
// o do cadastro e o de cada clone —, e os dois líderes podem aprovar e pagar.
// Quem decide primeiro vale; o segundo clique esbarra na trava do UPDATE
// (`avaliarAcordoPix`, `marcarComissaoPaga`) e lê quem já decidiu.
//
// A META e o RANKING continuam pelo carimbo: o dinheiro conta para um setor só,
// senão o mesmo acordo somaria duas vezes na empresa.

/** Clone lido com o setor da equipe e o setor do cadastro da pessoa. */
export interface VinculoDeClone {
  operador_id: string;
  equipe_id: string;
  setor_da_equipe: string | null;
  setor_do_cadastro: string | null;
}

/**
 * Os setores de cada pessoa CLONADA: o do cadastro e os dos clones, sem
 * repetição. Quem não tem clone não entra — para ela vale só o carimbo.
 */
export function setoresPorPessoaClonada(
  vinculos: readonly VinculoDeClone[],
): Record<string, string[]> {
  const m: Record<string, Set<string>> = {};
  for (const v of vinculos) {
    if (!v.setor_da_equipe) continue;
    const s = (m[v.operador_id] ??= new Set());
    if (v.setor_do_cadastro) s.add(v.setor_do_cadastro);
    s.add(v.setor_da_equipe);
  }
  const saida: Record<string, string[]> = {};
  for (const [id, s] of Object.entries(m)) if (s.size > 1) saida[id] = [...s];
  return saida;
}

/** As pessoas clonadas que respondem também pelo setor `setorId`. */
export function pessoasCompartilhadasCom(
  setoresDaPessoa: Record<string, string[]>,
  setorId: string,
): string[] {
  return Object.keys(setoresDaPessoa).filter(id => setoresDaPessoa[id].includes(setorId));
}

/**
 * A linha aparece no setor `setorId`?
 *
 * Pelo carimbo (a regra de sempre, `setorDaLinhaPix`), ou por ser de uma
 * pessoa clonada cujo carimbo é um dos setores dela e `setorId` é outro. O
 * segundo ramo exige o carimbo DENTRO dos setores atuais da pessoa: o Pix que
 * ela fez num setor de onde já saiu não segue para o setor novo.
 */
export function linhaVisivelNoSetor(
  item: Pick<PixAutoAcordo, 'setor_id' | 'operador_id'>,
  setorId: string,
  porSetor: Record<string, string | null> = {},
  setoresDaPessoa: Record<string, string[]> = {},
): boolean {
  if (setorDaLinhaPix(item, porSetor) === setorId) return true;
  const dela = setoresDaPessoa[item.operador_id];
  return !!dela && item.setor_id != null
    && dela.includes(item.setor_id) && dela.includes(setorId);
}

/**
 * Junta a consulta do setor com a das pessoas clonadas, sem repetir linha e
 * mantendo a ordem da consulta (mais novo primeiro, `id` desempata).
 *
 * `dasPessoas` vem sem recorte de setor; é aqui que fica só o que
 * `linhaVisivelNoSetor` aceita.
 */
export function juntarLinhasCompartilhadas(
  doSetor: readonly PixAutoAcordo[],
  dasPessoas: readonly PixAutoAcordo[],
  setorId: string,
  setoresDaPessoa: Record<string, string[]>,
): PixAutoAcordo[] {
  const vistos = new Set(doSetor.map(i => i.id));
  const extras = dasPessoas.filter(i =>
    !vistos.has(i.id) && linhaVisivelNoSetor(i, setorId, {}, setoresDaPessoa));
  if (extras.length === 0) return [...doSetor];
  return [...doSetor, ...extras].sort((a, b) =>
    a.criado_em === b.criado_em
      ? (a.id < b.id ? 1 : a.id > b.id ? -1 : 0)
      : (a.criado_em < b.criado_em ? 1 : -1));
}

// ── Filtro da lista ─────────────────────────────────────────────────────────

/** Estado do pagamento da comissão, do ponto de vista de quem filtra. */
export type FiltroPagamento = 'todos' | 'pago' | 'a_pagar';

export interface FiltrosPix {
  busca?: string;
  status?: PixAutoStatus | 'todos';
  operadorId?: string | null;
  equipeId?: string | null;
  setorId?: string | null;
  /** 'pago' = comissão já saiu; 'a_pagar' = aprovada e ainda não paga. */
  pagamento?: FiltroPagamento;
  /** Registrado A PARTIR de 'yyyy-MM-dd', inclusive. */
  de?: string | null;
  /** Registrado ATÉ 'yyyy-MM-dd', inclusive. */
  ate?: string | null;
  /**
   * Mês da aba (`yyyy-MM`). Omitido = todos os meses (o comportamento antigo).
   *
   * Recorta pelo MESMO critério dos cards (`noMesPix`, o mês em São Paulo), e
   * pela mesma régua do filtro de período: se a tabela e os cards discordassem
   * sobre o que é "do mês", o total embaixo da lista não fecharia com o card em
   * cima dela — que é a primeira coisa que alguém confere.
   */
  mes?: string | null;
}

/**
 * A data ('yyyy-MM-dd') de um instante do banco no fuso da operação.
 *
 * O filtro de data compara com o que a tabela MOSTRA, e a tabela mostra
 * `toLocaleDateString('pt-BR')` — São Paulo. Recortar os dez primeiros
 * caracteres do ISO compararia com a data em UTC: um acordo registrado às 22h
 * de terça já é quarta em UTC e sumiria de um filtro "terça a terça".
 *
 * Hoje é um apelido de `dataLocalPix` (`lib/mesPix`), que é a mesma régua que
 * o corte de MÊS passou a usar. O nome fica porque a aba inteira o chama.
 */
export const dataLocalDaLinha = dataLocalPix;

/** O mês (`yyyy-MM`) de uma linha, no fuso da operação. Ver `lib/mesPix`. */
export const mesDaLinhaPix = mesLocalPix;

export interface MapasOperador {
  porEquipe: Record<string, string | null>;
  porSetor: Record<string, string | null>;
  /** Setores de cada pessoa clonada. Ver `setoresPorPessoaClonada`. */
  setoresDaPessoa?: Record<string, string[]>;
}

/**
 * Linhas que sobram depois dos filtros da barra.
 *
 * O setor da linha é o CARIMBADO nela; só quando falta é que se olha o setor
 * atual do operador. Um operador que mudou de setor não leva embora o
 * histórico de comissão do setor anterior.
 */
export function filtrarItensPix(
  itens: PixAutoAcordo[],
  filtros: FiltrosPix,
  mapas: MapasOperador,
): PixAutoAcordo[] {
  const termo = (filtros.busca ?? '').trim().toLowerCase();
  const de  = (filtros.de  ?? '').trim();
  const ate = (filtros.ate ?? '').trim();
  const mes = (filtros.mes ?? '').trim();
  return itens.filter(i => {
    if (mes && !noMesPix(i.criado_em, mes)) return false;
    if (filtros.status && filtros.status !== 'todos' && i.status !== filtros.status) return false;
    if (filtros.operadorId && i.operador_id !== filtros.operadorId) return false;
    if (filtros.equipeId && mapas.porEquipe[i.operador_id] !== filtros.equipeId) return false;
    // Mesma regra do ranking e dos painéis — ver `setorDaLinhaPix` —, mais a
    // linha da pessoa clonada, que aparece nos setores dela todos. Ver
    // `linhaVisivelNoSetor`.
    if (filtros.setorId
        && !linhaVisivelNoSetor(i, filtros.setorId, mapas.porSetor, mapas.setoresDaPessoa)) {
      return false;
    }
    // "A pagar" é aprovado e ainda não pago: pendente não é dívida, é fila de
    // avaliação, e desaprovado não gera comissão nenhuma.
    if (filtros.pagamento === 'pago'    && !i.pago) return false;
    if (filtros.pagamento === 'a_pagar' && !(i.status === 'aprovado' && !i.pago)) return false;
    if (de || ate) {
      const dia = dataLocalDaLinha(i.criado_em);
      if (de  && dia < de)  return false;
      if (ate && dia > ate) return false;
    }
    if (!termo) return true;
    return i.nr_cliente.toLowerCase().includes(termo)
        || (i.operador_nome ?? '').toLowerCase().includes(termo);
  });
}

// ── Totais ──────────────────────────────────────────────────────────────────

export interface TotalPix { qtd: number; valor: number; comissao: number }
export type TotaisPix = Record<PixAutoStatus, TotalPix>;

/**
 * Totais por status, SEMPRE sobre o conjunto visível — um líder que filtrou
 * por equipe tem que ver o total daquela equipe, não o da empresa.
 *
 * A comissão vem de `comissaoDe`: linha aprovada usa o percentual travado no
 * momento da aprovação; pendente usa o percentual atual do setor. Mudar o
 * percentual do setor não pode reescrever o que já foi aprovado.
 */
export function totaisPorStatus(
  visiveis: PixAutoAcordo[],
  pctPorSetor: Record<string, number>,
): TotaisPix {
  const soma = (status: PixAutoStatus): TotalPix => {
    const doStatus = visiveis.filter(i => i.status === status);
    return {
      qtd:      doStatus.length,
      valor:    doStatus.reduce((acc, i) => acc + Number(i.valor), 0),
      comissao: doStatus.reduce((acc, i) => acc + comissaoDe(i, pctPorSetor), 0),
    };
  };
  return { pendente: soma('pendente'), aprovado: soma('aprovado'), desaprovado: soma('desaprovado') };
}

/**
 * Dinheiro que JÁ SAIU e dinheiro que ainda falta sair.
 *
 * Aprovado e pago são coisas diferentes, e era essa a dúvida do operador: o
 * card "Aprovado" diz R$ 105,49 e ele recebeu R$ 50,00 — os dois números estão
 * certos, faltava a tela mostrar o segundo. `aPagar` é o resto: aprovado que
 * ainda não foi marcado como pago.
 *
 * Aqui a conta é `valorAPagarDe`, e não `comissaoDe`: estes dois cards falam
 * de CAIXA, e a correção de divergência muda o que sai. Os cards Pendente e
 * Aprovado continuam em comissão pura — eles falam de desempenho, e um acerto
 * de pagamento do mês passado não é desempenho deste.
 */
export function totalPagoPix(
  visiveis: PixAutoAcordo[],
  pctPorSetor: Record<string, number>,
): { pago: TotalPix; aPagar: TotalPix } {
  const soma = (linhas: PixAutoAcordo[]): TotalPix => ({
    qtd:      linhas.length,
    valor:    linhas.reduce((acc, i) => acc + Number(i.valor), 0),
    comissao: linhas.reduce((acc, i) => acc + valorAPagarDe(i, pctPorSetor), 0),
  });
  return {
    pago:   soma(visiveis.filter(i => i.pago)),
    aPagar: soma(visiveis.filter(i => i.status === 'aprovado' && !i.pago)),
  };
}

// ── Acordos "feitos" no mês ─────────────────────────────────────────────────

/**
 * Acordos que CONTAM como feitos: pendente e aprovado.
 *
 * Desaprovado não entrou — se contasse, registrar lixo aproximaria da meta.
 * A mesma definição vale para o contador dos 18, para o ranking e para o
 * realizado da meta do setor: três números que a operação vai comparar entre si
 * e que, com regras diferentes, não fechariam.
 */
export function ehAcordoFeito(a: Pick<PixAutoAcordo, 'status'>): boolean {
  return a.status !== 'desaprovado';
}

/** Acordos feitos por um operador dentro do mês 'yyyy-MM'. */
export function acordosFeitosNoMes(
  itens: PixAutoAcordo[],
  operadorId: string | null | undefined,
  mes: MesRef,
): PixAutoAcordo[] {
  if (!operadorId) return [];
  return itens.filter(i => i.operador_id === operadorId
                        && ehAcordoFeito(i)
                        && noMesPix(i.criado_em, mes));
}

// ── Meta de acordos do setor (comissão dobrada) ─────────────────────────────

export interface DobraComissao {
  // ── Requisito 1: quantidade de acordos ──
  /** Acordos Pix feitos no mês (pendente + aprovado). */
  feitos: number;
  /** Quantos ainda faltam para cumprir o requisito. Zero quando já cumpriu. */
  faltam: number;
  /** Quantos acordos o requisito exige — do setor, com 18 de piso. */
  meta: number;
  /** A meta de acordos está cumprida? */
  acordosOk: boolean;
  /** % do requisito de acordos, com teto em 100. */
  pctAcordos: number;

  // ── Requisito 2: bater a meta de recebimento do mês ──
  /** Meta de recebimento do operador no mês. `null` = não definida. */
  metaValor: number | null;
  /** Quanto ele já recebeu no mês (analítico). `null` = ainda não carregou. */
  recebidoMes: number | null;
  /** Há meta definida para o mês? Sem ela, o requisito não tem como fechar. */
  metaDefinida: boolean;
  /** A meta de recebimento foi batida? */
  metaOk: boolean;
  /** Quanto falta em R$ para bater a meta. Zero quando bateu ou não há meta. */
  faltaMeta: number;
  /** % do recebido sobre a meta, com teto em 100. */
  pctMeta: number;

  // ── Resultado ──
  /** Quantos dos dois requisitos já estão cumpridos (0, 1 ou 2). */
  requisitosOk: number;
  /** Os DOIS requisitos cumpridos — só aí a comissão dobra. */
  atingiu: boolean;
  /** Comissão aprovada do operador no mês, sem dobra. */
  comissao: number;
  /** O extra que a dobra paga: o mesmo valor de novo. Zero enquanto não dobra. */
  bonus: number;
  /** O que ele leva: `comissao` dobrada quando dobrou, senão a própria. */
  comissaoFinal: number;
}

/** A meta de recebimento do mês, para o segundo requisito da dobra. */
export interface MetaRecebimentoDobra {
  /** Meta do operador no mês. `null`/0 = sem meta definida. */
  metaValor: number | null;
  /** Recebido no mês pelo analítico. `null` = ainda não carregou. */
  recebidoMes: number | null;
}

/**
 * Os dois requisitos da comissão dobrada.
 *
 * A regra da operação tem DUAS condições, e as duas precisam fechar:
 *
 *   1. 18 acordos Pix feitos no mês;
 *   2. a meta de recebimento do mês batida.
 *
 * Cumpridas as duas, o operador recebe de novo o que já fez de comissão — fez
 * R$ 100,00, leva R$ 200,00. A versão anterior tratava os 18 acordos como se
 * fossem a condição inteira, e o card dizia "meta batida — comissão dobrada"
 * para quem tinha só metade do combinado.
 *
 * A dobra incide sobre a comissão APROVADA — é a que existe de fato. O contador
 * de acordos, em compensação, conta os FEITOS (pendente + aprovado): a
 * quantidade é do trabalho do operador, e ele não controla quando o líder vai
 * avaliar. Fossem os dois pela mesma régua, quem fechou 18 acordos veria
 * "12/18" só porque a fila de aprovação atrasou.
 *
 * Sem meta definida no mês, o requisito 2 fica em aberto (`metaDefinida: false`)
 * e a comissão NÃO dobra: afirmar que dobrou sem ter contra o que comparar
 * seria prometer dinheiro que ninguém conferiu.
 */
export function calcularDobraComissao(
  itens: PixAutoAcordo[],
  operadorId: string | null | undefined,
  pctPorSetor: Record<string, number>,
  mes: MesRef,
  metaRecebimento?: MetaRecebimentoDobra,
  /**
   * Meta de acordos por setor (`metasDobraPorSetor`). Omitido = usa o padrão
   * de 18 — é o que mantém os chamadores antigos e os ambientes sem a
   * migration 20260810c funcionando.
   */
  metaPorSetor: Record<string, number> = {},
): DobraComissao {
  const doMes = acordosFeitosNoMes(itens, operadorId, mes);
  const feitos = doMes.length;

  // A meta vem do setor em que o operador registrou no mês. Quando ele tem
  // linhas em setores diferentes (mudou de setor no meio do mês), vale a MAIOR
  // — exigir menos do que algum dos setores dele pede seria prometer a dobra
  // cedo demais.
  const meta = doMes.length
    ? Math.max(...doMes.map(i => metaDobraDoSetor(i.setor_id, metaPorSetor)))
    : metaDobraDoSetor(null, metaPorSetor);

  const acordosOk = feitos >= meta;
  const comissao = doMes
    .filter(i => i.status === 'aprovado')
    .reduce((s, i) => s + comissaoDe(i, pctPorSetor), 0);

  const metaValor    = metaRecebimento?.metaValor ?? null;
  const recebidoMes  = metaRecebimento?.recebidoMes ?? null;
  const metaDefinida = metaValor != null && metaValor > 0;
  const metaOk       = metaDefinida && (recebidoMes ?? 0) >= metaValor!;

  const atingiu = acordosOk && metaOk;

  return {
    feitos,
    faltam: Math.max(meta - feitos, 0),
    meta,
    acordosOk,
    // Percentuais inteiros e cortados: 199 de 200 é 99%, não «100%» (26/10/2026).
    pctAcordos: Math.min(Math.floor(pctLimitado(feitos, meta)), 100),

    metaValor,
    recebidoMes,
    metaDefinida,
    metaOk,
    faltaMeta: metaDefinida ? Math.max(metaValor! - (recebidoMes ?? 0), 0) : 0,
    pctMeta: metaDefinida
      ? Math.min(Math.floor(pctLimitado(recebidoMes ?? 0, metaValor!)), 100)
      : 0,

    requisitosOk: (acordosOk ? 1 : 0) + (metaOk ? 1 : 0),
    atingiu,
    comissao,
    bonus: atingiu ? comissao : 0,
    comissaoFinal: atingiu ? comissao * 2 : comissao,
  };
}

// ── Prazo dos desaprovados ──────────────────────────────────────────────────
//
// O prazo em si (`PIX_DIAS_UTEIS_EXPURGO`) mora no serviço, junto de
// `expurgarDesaprovadosVencidos`, que é quem o cumpre — mesmo lugar de
// `PIX_META_ACORDOS_DOBRA`. Aqui só se calcula a data a partir dele.

/**
 * O instante em que um desaprovado será excluído: `PIX_DIAS_UTEIS_EXPURGO`
 * dias úteis depois da avaliação.
 *
 * Conta só sábado e domingo como não-úteis; feriado não entra. É de propósito:
 * o mesmo prazo é aplicado pelo banco (`fn_pix_expurga_desaprovados`), e as
 * duas pontas precisam dar a MESMA data — a tabela de feriados vive na
 * configuração do mês do tenant e não estaria disponível para o job. Errar um
 * feriado aqui adia a exclusão em um dia; discordar do banco mostraria ao
 * operador um prazo que não é o que vai acontecer.
 *
 * `null` quando a linha não foi avaliada (não há de quando contar).
 */
export function prazoExpurgoDesaprovado(avaliadoEm: string | null | undefined): Date | null {
  if (!avaliadoEm) return null;
  const base = new Date(avaliadoEm);
  if (isNaN(base.getTime())) return null;

  const d = new Date(base.getTime());
  let restantes = PIX_DIAS_UTEIS_EXPURGO;
  while (restantes > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dia = d.getUTCDay();
    if (dia !== 0 && dia !== 6) restantes -= 1;
  }
  return d;
}

/**
 * Quanto falta para o desaprovado sumir, em texto curto para a tabela.
 *
 * `null` quando não há prazo a mostrar (linha sem avaliação).
 */
export function textoPrazoExpurgo(
  avaliadoEm: string | null | undefined,
  agora: Date = new Date(),
): string | null {
  const prazo = prazoExpurgoDesaprovado(avaliadoEm);
  if (!prazo) return null;
  const horas = Math.ceil((prazo.getTime() - agora.getTime()) / 3_600_000);
  if (horas <= 0)  return 'exclusão a qualquer momento';
  if (horas <= 24) return `exclusão em ${horas}h`;
  return `exclusão em ${Math.ceil(horas / 24)} dias`;
}

// ── Ranking do setor ────────────────────────────────────────────────────────

export interface LinhaRankingPix {
  operadorId: string;
  nome: string;
  /** Acordos feitos no mês (pendente + aprovado). */
  acordos: number;
  /** Valor somado desses acordos. */
  valor: number;
  /** Comissão aprovada no mês. */
  comissao: number;
  /**
   * Cumpriu o requisito dos 18 acordos.
   *
   * NÃO quer dizer que a comissão dobrou: a dobra exige também a meta de
   * recebimento do mês (ver `calcularDobraComissao`), e a meta de cada
   * operador não está nesta tela. Aqui é só o requisito que o ranking consegue
   * afirmar sozinho.
   */
  requisitoAcordosOk: boolean;
}

/**
 * Ranking de Pix automático do conjunto recebido, por acordos feitos no mês.
 *
 * Recebe os itens JÁ no escopo de quem está olhando (o líder carrega só o
 * próprio setor) — assim o ranking do Receptivo é o do Receptivo, e não uma
 * mistura de setores que ninguém compara.
 *
 * Empate em acordos desempata por comissão e depois por nome, para a ordem não
 * dançar entre dois carregamentos com os mesmos números.
 */
export function rankingPixSetor(
  itens: PixAutoAcordo[],
  pctPorSetor: Record<string, number>,
  mes: MesRef,
  nomePorOperador: Record<string, string> = {},
  /** Meta por setor. Omitido = 18 para todos (ver `calcularDobraComissao`). */
  metaPorSetor: Record<string, number> = {},
): LinhaRankingPix[] {
  const porOperador = new Map<string, LinhaRankingPix>();
  // A meta é resolvida por linha porque o admin vê setores diferentes na mesma
  // lista — um número só marcaria "cumpriu" para quem está em setor mais
  // exigente. Mesma razão de `comissaoDe` receber o mapa em vez de um número.
  const metaDoOperador = new Map<string, number>();

  for (const i of itens) {
    if (!ehAcordoFeito(i) || !noMesPix(i.criado_em, mes)) continue;
    const linha = porOperador.get(i.operador_id) ?? {
      operadorId: i.operador_id,
      nome: nomePorOperador[i.operador_id] ?? i.operador_nome ?? '—',
      acordos: 0, valor: 0, comissao: 0, requisitoAcordosOk: false,
    };
    linha.acordos += 1;
    linha.valor   += Number(i.valor);
    if (i.status === 'aprovado') linha.comissao += comissaoDe(i, pctPorSetor);
    porOperador.set(i.operador_id, linha);

    const metaLinha = metaDobraDoSetor(i.setor_id, metaPorSetor);
    metaDoOperador.set(
      i.operador_id,
      Math.max(metaDoOperador.get(i.operador_id) ?? 0, metaLinha),
    );
  }

  return [...porOperador.values()]
    .map(l => ({
      ...l,
      requisitoAcordosOk:
        l.acordos >= (metaDoOperador.get(l.operadorId) ?? PIX_META_ACORDOS_DOBRA),
    }))
    .sort((a, b) =>
      b.acordos - a.acordos
      || b.comissao - a.comissao
      || a.nome.localeCompare(b.nome));
}

// ── Ranking por equipe ──────────────────────────────────────────────────────
//
// Pedido de 24/11/2026: o ranking só separava por setor, e o líder que quer
// saber como a equipe dele está — ou a diretoria comparando as equipes de um
// setor — tinha de somar de cabeça. Equipes do MESMO setor se comparam: a meta
// de acordos e o percentual de comissão são os mesmos para todas. Por isso o
// recorte por equipe mora DENTRO da aba do setor, e nunca atravessa setores.

/**
 * A equipe em que o operador conta, dentro de um setor.
 *
 * A do cadastro, quando ela é desse setor. Senão, a equipe em que ele foi
 * clonado nesse setor (Treinamento): é lá que o líder do setor o enxerga, e é
 * lá que o Pix carimbado nele conta. Uma equipe de OUTRO setor nunca entra —
 * seria pôr numa aba um time que não é dela —, e quem sobra cai em «Sem
 * equipe» (`null`).
 */
export function equipeDoOperadorNoSetor(
  operadorId: string,
  setorId: string,
  porEquipe: Record<string, string | null>,
  setorDaEquipe: Record<string, string | null>,
  clones: Record<string, OndeFoiClonado[]> = {},
): string | null {
  const doCadastro = porEquipe[operadorId];
  if (doCadastro && setorDaEquipe[doCadastro] === setorId) return doCadastro;
  return clones[operadorId]?.find(c => c.setor_id === setorId)?.equipe_id ?? null;
}

/** Uma equipe no ranking do setor. `equipeId: null` é o grupo «Sem equipe». */
export interface LinhaRankingEquipePix {
  equipeId: string | null;
  nome: string;
  acordos: number;
  valor: number;
  /** Comissão aprovada no mês, somada dos operadores da equipe. */
  comissao: number;
  /** Operadores da equipe com ao menos um acordo feito no mês. */
  operadores: number;
  /** Acordos por operador com movimento — compara equipe grande com pequena. */
  mediaAcordos: number;
  /** Quantos operadores da equipe cumpriram o requisito de acordos. */
  noRequisito: number;
  /** % da meta de Pix da equipe no mês (no modo dela). `null` = sem meta. */
  pctMeta: number | null;
  metaBatida: boolean;
}

/** Por onde a lista de equipes é ordenada. */
export type OrdemRankingEquipe = 'acordos' | 'media' | 'meta';

export interface MetaDaEquipeNoRanking { pct: number; metaBatida: boolean }

/**
 * O ranking das equipes de um setor, montado a partir do ranking dos
 * operadores — a mesma conta, só agrupada. Assim a soma das equipes fecha com
 * o pódio dos operadores, e não há duas regras de «acordo feito» na tela.
 *
 * Equipe do setor sem nenhum acordo no mês ENTRA, zerada: no ranking de
 * equipes, o time parado é justamente o que o líder precisa ver. «Sem equipe»
 * só aparece quando tem acordo, e vai sempre para o fim — não é um time e não
 * disputa lugar.
 */
export function rankingPixPorEquipe(
  linhas: readonly LinhaRankingPix[],
  /** operador_id → equipe no setor (ver `equipeDoOperadorNoSetor`). */
  equipeDe: Record<string, string | null>,
  /** As equipes do setor, inclusive as paradas. */
  equipes: readonly { id: string; nome: string }[],
  metaPorEquipe: Record<string, MetaDaEquipeNoRanking> = {},
  ordem: OrdemRankingEquipe = 'acordos',
): LinhaRankingEquipePix[] {
  const nova = (equipeId: string | null, nome: string): LinhaRankingEquipePix => ({
    equipeId, nome, acordos: 0, valor: 0, comissao: 0, operadores: 0,
    mediaAcordos: 0, noRequisito: 0,
    pctMeta: equipeId ? metaPorEquipe[equipeId]?.pct ?? null : null,
    metaBatida: equipeId ? metaPorEquipe[equipeId]?.metaBatida ?? false : false,
  });

  const porEquipe = new Map<string, LinhaRankingEquipePix>();
  for (const e of equipes) porEquipe.set(e.id, nova(e.id, e.nome));
  let semEquipe: LinhaRankingEquipePix | null = null;

  for (const l of linhas) {
    const id = equipeDe[l.operadorId] ?? null;
    let alvo = id ? porEquipe.get(id) : undefined;
    if (!alvo) alvo = semEquipe ??= nova(null, 'Sem equipe');
    alvo.acordos    += l.acordos;
    alvo.valor      += l.valor;
    alvo.comissao   += l.comissao;
    alvo.operadores += 1;
    if (l.requisitoAcordosOk) alvo.noRequisito += 1;
  }

  const comMedia = (e: LinhaRankingEquipePix) => ({
    ...e, mediaAcordos: e.operadores > 0 ? e.acordos / e.operadores : 0,
  });
  const chave = (e: LinhaRankingEquipePix): number =>
    ordem === 'media' ? e.mediaAcordos
    : ordem === 'meta' ? (e.pctMeta ?? -1)
    : e.acordos;

  const times = [...porEquipe.values()].map(comMedia).sort((a, b) =>
    chave(b) - chave(a)
    || b.acordos - a.acordos
    || b.comissao - a.comissao
    || a.nome.localeCompare(b.nome, 'pt-BR'));

  return semEquipe && semEquipe.acordos > 0 ? [...times, comMedia(semEquipe)] : times;
}

// ── O recorte por setor ──────────────────────────────────────
//
// A aba inteira passou a girar em torno de UM setor de cada vez. A razao e de
// leitura: com «Todos os setores» a tela empilhava um painel de metas por
// setor, a fila de NRs da empresa inteira e um ranking que somava gente que
// nunca competiu entre si — tudo num scroll so, impossivel de apresentar.
//
// As tres funcoes abaixo sao o recorte. Ficam aqui, puras, porque a regra
// «pedido de outro setor nao aparece» decide quem autoriza dinheiro, e isso
// precisa de teste sem montar a tela.

/**
 * Os pedidos de NR que a pessoa deve ver.
 *
 * ## O defeito que isto conserta
 *
 * `fetchPedidosNr` recortava so por empresa, e a fila desenhava o que viesse.
 * Resultado: o lider do Play 3 recebia para autorizar a duplicidade de um NR
 * do Receptivo — um caso que ele nao acompanhou, entre duas pessoas que ele
 * nao gerencia. Decidir aquilo seria decidir no escuro, e nao decidir deixava
 * a fila suja para todo mundo.
 *
 * `setorFoco = null` («Todos os setores») devolve tudo, e e o unico lugar onde
 * o pedido SEM setor aparece. Ele existe: o operador pode estar sem setor no
 * cadastro, e a RPC copia o setor do perfil no momento do pedido. Escondido de
 * todos, viraria fila orfa — ninguem decide, e o segundo registro nunca entra.
 * Quem enxerga a empresa inteira e o dono natural desse caso.
 *
 * ## Os DOIS lados do pedido (21/10/2026)
 *
 * O pedido entre setores tem dois lados que assinam: o setor de quem pede
 * (`setor_id`) e o do registro que ja existia (`conflito_setor_id`). Recortar
 * so pelo primeiro escondia o pedido do lider do SEGUNDO lado — o NR 13052205,
 * pedido pelo Receptivo contra um registro do Play 2, nunca chegou ao lider do
 * Play 2, e a disputa ficou parada esperando a assinatura dele. «Outro setor»
 * e o pedido em que o setor nao e nenhum dos dois lados.
 */
export function pedidoEhDoSetor(
  pedido: { setor_id: string | null; conflito_setor_id?: string | null },
  setorId: string,
): boolean {
  return pedido.setor_id === setorId || pedido.conflito_setor_id === setorId;
}

export function pedidosDoSetor<T extends { setor_id: string | null; conflito_setor_id?: string | null }>(
  pedidos: T[],
  setorFoco: string | null,
): T[] {
  if (!setorFoco) return pedidos;
  return pedidos.filter(p => pedidoEhDoSetor(p, setorFoco));
}

/**
 * O setor a que uma linha pertence.
 *
 * O carimbo da PRÓPRIA linha manda; só quando ele falta é que se olha o setor
 * atual do operador. É exatamente a regra de `filtrarItensPix`, e repeti-la
 * aqui é o que faz a tabela e o ranking concordarem sobre o que é «do setor»:
 * se discordassem, o podío mostraria gente que a lista embaixo dele não mostra.
 *
 * Sem carimbo e sem operador conhecido, `null` — e aí a linha não entra em
 * recorte nenhum, que é melhor que entrar no setor errado.
 */
export function setorDaLinhaPix(
  item: Pick<PixAutoAcordo, 'setor_id' | 'operador_id'>,
  porSetor: Record<string, string | null> = {},
): string | null {
  return item.setor_id ?? porSetor[item.operador_id] ?? null;
}

/**
 * Os setores que TEM acordo feito no mes, na ordem da lista recebida.
 *
 * As abas do ranking saem daqui em vez de `setores`: uma aba «Digital» que
 * abre num podío vazio nao informa nada, e ainda faz a pessoa procurar o erro
 * num setor que so nao teve movimento.
 */
export function setoresComAcordosPix(
  itens: PixAutoAcordo[],
  setores: { id: string; nome: string }[],
  mes: MesRef,
  porSetor: Record<string, string | null> = {},
): { id: string; nome: string }[] {
  const comAcordo = new Set<string>();
  for (const i of itens) {
    if (!ehAcordoFeito(i) || !noMesPix(i.criado_em, mes)) continue;
    const setor = setorDaLinhaPix(i, porSetor);
    if (setor) comAcordo.add(setor);
  }
  return setores.filter(s => comAcordo.has(s.id));
}

/**
 * Em que setor a aba abre.
 *
 * O proprio setor de quem esta olhando ganha, quando ele esta entre os
 * disponiveis: o diretor que tambem tem setor no cadastro quer o dele primeiro,
 * e o super admin sem setor cai no primeiro da lista. `null` so quando nao ha
 * setor nenhum — ai a tela mostra tudo, que e o estado honesto.
 */
export function escolherSetorInicial(
  disponiveis: { id: string }[],
  meuSetor: string | null,
): string | null {
  if (disponiveis.length === 0) return null;
  if (meuSetor && disponiveis.some(s => s.id === meuSetor)) return meuSetor;
  return disponiveis[0].id;
}

/**
 * Os acordos de um setor.
 *
 * `setorId = null` devolve a lista inteira, e e o que o LIDER usa: a consulta
 * dele ja veio recortada por `setorEscopo`, e filtrar de novo por `setor_id`
 * tiraria as linhas de carimbo vazio — dinheiro que sempre contou, sumindo do
 * ranking por causa de um recorte que nao era sobre ele. Mesmo cuidado que
 * `blocosMetaPix` toma em `PixAutomatico.tsx`.
 */
export function itensDoSetorPix(
  itens: PixAutoAcordo[],
  setorId: string | null,
  porSetor: Record<string, string | null> = {},
): PixAutoAcordo[] {
  if (!setorId) return itens;
  return itens.filter(i => setorDaLinhaPix(i, porSetor) === setorId);
}

// ── Meta de Pix do setor ────────────────────────────────────────────────────

export interface EntradaMetaPix {
  itens: PixAutoAcordo[];
  /**
   * Como o setor mede a meta do Pix (05/11/2026, regra do Jornada): em R$
   * (`valor`, o padrão) ou em quantidade de acordos (`quantidade`). Decide o
   * %, a projeção e o «bateu».
   */
  modo?: MetaModoPix;
  /** Meta de valor do setor no mês. 0/null = sem meta de valor. */
  metaValor: number | null;
  /** Meta de quantidade de acordos no mês. 0/null = sem meta de quantidade. */
  metaAcordos: number | null;
  configMes: MetasConfigMes | null;
  mes: MesRef;
  hojeISO: string;
}

export interface ResumoMetaPix {
  /** Como esta meta é medida: R$ ou quantidade de acordos. */
  modo: MetaModoPix;
  /** % da meta NO MODO dela (R$ ou quantidade), teto 999. É o que a tela mostra. */
  pct: number;
  /** Valor somado dos acordos feitos no mês. */
  realizado: number;
  /** Quantidade de acordos feitos no mês. */
  acordos: number;
  metaValor: number;
  metaAcordos: number;
  /** Quanto falta em valor. Zero quando bateu. */
  faltaValor: number;
  /** Quantos acordos faltam. Zero quando bateu. */
  faltaAcordos: number;
  /** % do realizado sobre a meta (teto 999). */
  pctValor: number;
  /**
   * Projeção: realizado sobre o ESPERADO até hoje, em dias úteis. 100% = no
   * ritmo de bater. Zero quando não há como calcular dias úteis do mês.
   */
  projecao: number;
  metaBatida: boolean;
  /**
   * Onde o mês fecha e o que falta para projetar (09/12/2026). Todos na
   * unidade da meta — R$ ou quantidade de acordos — e `null` quando não há
   * calendário do mês (sem dias úteis não existe ritmo para extrapolar).
   */
  ritmo: RitmoMetaPix | null;
}

export interface RitmoMetaPix {
  /** Dias úteis do mês e quantos ainda restam (o de hoje entra nos restantes se ainda não conta). */
  diasUteis: number;
  diasRestantes: number;
  /** O que já deveria ter entrado até hoje para estar no ritmo de bater. */
  esperadoHoje: number;
  /** Mantida a média por dia útil de até agora, onde o mês fecha. */
  projecaoFechamento: number;
  /** `projecaoFechamento ÷ meta`, cortado (99,96 vira 99,9, nunca 100). */
  pctProjetado: number;
  /** `projecaoFechamento − meta`. Positivo = fecha acima da meta. */
  sobraProjetada: number;
  /**
   * Quanto falta HOJE para voltar a projetar a meta (100% do ritmo):
   * `esperadoHoje − realizado`. Zero = já está projetando.
   */
  faltaParaProjetar: number;
  /** Quanto precisa entrar por dia útil restante para bater. `null` = batida ou sem dia. */
  porDiaUtil: number | null;
  /** Média por dia útil até agora. */
  mediaDiaria: number;
}

/**
 * O painel de meta do Pix automático.
 *
 * Deliberadamente NÃO toca no recebimento: o valor do Pix já entra no
 * recebimento pelo analítico, e somar aqui de novo contaria duas vezes o mesmo
 * dinheiro. Esta meta responde outra pergunta — quanto de Pix o setor fez e
 * quanto falta —, e o realizado sai dos próprios acordos Pix.
 *
 * A projeção usa a mesma mecânica de dias úteis do bônus por meta e do
 * dashboard (`diasUteisDoMes` / `diasUteisDecorridos` com os feriados do mês),
 * para os dois painéis não darem números diferentes sobre o mesmo mês.
 *
 * Devolve `null` quando não há meta nenhuma definida: sem meta, "faltam
 * R$ 0,00" seria uma afirmação falsa sobre uma pergunta que ninguém fez.
 */
export function calcularMetaPix(e: EntradaMetaPix): ResumoMetaPix | null {
  const modo: MetaModoPix = e.modo ?? 'valor';
  const metaValor   = Number(e.metaValor ?? 0)   || 0;
  const metaAcordos = Number(e.metaAcordos ?? 0) || 0;
  if (metaValor <= 0 && metaAcordos <= 0) return null;
  // Medida em quantidade, sem meta de quantidade: não há o que medir.
  if (modo === 'quantidade' && metaAcordos <= 0) return null;

  const doMes = e.itens.filter(i => ehAcordoFeito(i) && noMesPix(i.criado_em, e.mes));
  const realizado = doMes.reduce((s, i) => s + Number(i.valor), 0);
  const acordos   = doMes.length;

  // O que a projeção e o % medem: R$ ou quantidade, conforme o setor.
  const metaMedida = modo === 'quantidade' ? metaAcordos : metaValor;
  const feitoMedido = modo === 'quantidade' ? acordos : realizado;

  let projecao = 0;
  let ritmo: RitmoMetaPix | null = null;
  if (metaMedida > 0 && e.configMes) {
    const { ano, mes } = partesDoMes(e.mes);
    const totalUteis = diasUteisDoMes(ano, mes, e.configMes.feriados);
    if (totalUteis > 0) {
      const decorridos = diasUteisDecorridos(
        ano, mes, e.configMes.feriados, e.hojeISO, undefined,
        e.configMes.contar_dia_atual === true,
      );
      // `Math.max(decorridos, 1)`: no primeiro dia do mês, zero dia decorrido
      // daria divisão por zero e projeção infinita. Um dia é o piso — mesma
      // regra de `calcularBonusMeta`.
      const esperado = (metaMedida / totalUteis) * Math.max(decorridos, 1);
      projecao = esperado > 0 ? Math.min(Math.round((feitoMedido / esperado) * 100), 999) : 0;

      // Fechamento e «por dia útil»: a MESMA conta do Dashboard
      // (`ritmoDoPeriodo`), para o Pix e o painel do líder não discordarem
      // sobre onde o mês termina.
      const r = ritmoDoPeriodo({
        acumulado: feitoMedido, meta: metaMedida, totalUteis, decorridos,
      });
      // Em quantidade, «fecha com 37,4 acordos» não existe: arredonda para baixo.
      const unidade = (n: number) => (modo === 'quantidade' ? Math.floor(n + 1e-9) : n);
      const projecaoFechamento = unidade(r.projecaoFechamento);
      ritmo = {
        diasUteis: totalUteis,
        diasRestantes: r.diasRestantes,
        esperadoHoje: esperado,
        projecaoFechamento,
        pctProjetado: pctLimitado(projecaoFechamento, metaMedida),
        sobraProjetada: projecaoFechamento - metaMedida,
        faltaParaProjetar: modo === 'quantidade'
          ? Math.max(0, Math.ceil(esperado - feitoMedido - 1e-9))
          : Math.max(0, esperado - feitoMedido),
        porDiaUtil: r.ritmoNecessario,
        mediaDiaria: r.mediaDiaria,
      };
    }
  }

  const pctValor = metaValor > 0 ? Math.min(Math.round((realizado / metaValor) * 100), 999) : 0;
  const pctAcordos = metaAcordos > 0 ? Math.min(Math.round((acordos / metaAcordos) * 100), 999) : 0;

  return {
    modo,
    pct: modo === 'quantidade' ? pctAcordos : pctValor,
    realizado,
    acordos,
    metaValor,
    metaAcordos,
    faltaValor:   metaValor   > 0 ? Math.max(metaValor - realizado, 0) : 0,
    faltaAcordos: metaAcordos > 0 ? Math.max(metaAcordos - acordos, 0) : 0,
    pctValor,
    projecao,
    ritmo,
    // Em quantidade, só a quantidade decide; em valor, como sempre foi (as
    // duas metas, quando as duas existem).
    metaBatida: modo === 'quantidade'
      ? acordos >= metaAcordos
      : (metaValor   <= 0 || realizado >= metaValor)
        && (metaAcordos <= 0 || acordos >= metaAcordos),
  };
}

// ── Bônus por meta ──────────────────────────────────────────────────────────

export interface EntradaBonusMeta {
  operadorId: string | null | undefined;
  itens: PixAutoAcordo[];
  pctPorSetor: Record<string, number>;
  /** Meta de recebimento do operador no mês. Sem meta, não há bônus. */
  metaValor: number | null;
  /** Quanto ele já recebeu no mês (relatório analítico). */
  recebidoMes: number | null;
  configMes: MetasConfigMes | null;
  /** Mês de referência 'yyyy-MM' — São Paulo, não o relógio da máquina. */
  mes: MesRef;
  hojeISO: string;
}

export interface BonusMeta {
  /** Comissão APROVADA no mês — é este valor que é pago de novo se bater a meta. */
  acumulado: number;
  metaBatida: boolean;
  quartil: number | null;
  projecao: number;
}

/**
 * O card de bônus por meta.
 *
 * A comissão que o operador já teve aprovada no mês é paga DE NOVO se ele
 * bater a meta. O card mostra quanto está em jogo e em que pé está:
 * meta batida (garantido), 1º quartil (projetando a meta) ou informativo.
 *
 * Devolve `null` quando não há nada a mostrar — sem operador, sem meta, sem
 * configuração do mês, ou sem nenhuma comissão aprovada ainda. É diferente de
 * mostrar zero: zero afirmaria que ele não tem bônus a receber, e a verdade é
 * que a pergunta ainda não faz sentido.
 */
export function calcularBonusMeta(e: EntradaBonusMeta): BonusMeta | null {
  if (!e.operadorId || e.metaValor == null || e.metaValor <= 0) return null;
  if (!e.configMes || e.recebidoMes == null) return null;

  const acumulado = e.itens
    .filter(i => i.operador_id === e.operadorId
              && i.status === 'aprovado'
              && noMesPix(i.criado_em, e.mes))
    .reduce((s, i) => s + comissaoDe(i, e.pctPorSetor), 0);
  if (acumulado <= 0) return null;

  const { ano, mes } = partesDoMes(e.mes);
  const totalUteis = diasUteisDoMes(ano, mes, e.configMes.feriados);
  const decorridos = totalUteis === 0 ? 0 : diasUteisDecorridos(
    ano, mes, e.configMes.feriados, e.hojeISO, undefined,
    e.configMes.contar_dia_atual === true,
  );
  // `Math.max(decorridos, 1)`: no primeiro dia do mês, dividir por zero dias
  // decorridos daria projeção infinita. Um dia é o piso.
  const esperado = totalUteis === 0 ? 0 : (e.metaValor / totalUteis) * Math.max(decorridos, 1);
  const projecao = esperado > 0 ? Math.min(Math.round((e.recebidoMes / esperado) * 100), 999) : 0;
  const quartil  = quartilAtual(projecao, e.configMes.quartis);

  return {
    acumulado,
    metaBatida: e.recebidoMes >= e.metaValor,
    quartil: quartil?.quartil ?? null,
    projecao,
  };
}

// ── Meta de Pix por EQUIPE ──────────────────────────────────────────────────

export interface MetaEquipeEntrada {
  equipeId: string;
  equipeNome: string;
  metaValor: number;
  metaAcordos: number;
}

export interface LinhaMetaEquipe {
  equipeId: string;
  equipeNome: string;
  /** null = equipe sem meta definida no mês. */
  resumo: ResumoMetaPix | null;
}

export interface ConsolidadoMetaPix {
  /** Uma linha por equipe COM meta, da maior meta para a menor. */
  equipes: LinhaMetaEquipe[];
  /** Soma das equipes — é esta a meta do setor, que não é digitada. */
  setor: ResumoMetaPix | null;
  /**
   * O realizado de CADA equipe do recorte, inclusive as que não têm meta.
   *
   * Existe porque `equipes` só cobre quem tem meta, e a tela desenha uma linha
   * por equipe do setor. Sem este mapa, a equipe sem meta aparecia com o nome e
   * mais nada — e o dinheiro dela sumia da tela sem explicação.
   *
   * Foi o que aconteceu com AGOSTO/2026 no Receptivo: a equipe «Bryan» produziu
   * R$ 1.862.936,40 em 516 acordos e foi dividida em «Matheus» e «Luciana» em
   * setembro. As metas de agosto foram lançadas para as duas equipes novas, e
   * «Bryan» ficou sem meta — então o grosso do mês não tinha linha onde cair.
   */
  realizadoPorEquipe: Record<string, { realizado: number; acordos: number }>;
}

/**
 * Acompanhamento da meta de Pix equipe a equipe, e o total do setor.
 *
 * A meta do setor é a SOMA das metas das equipes (Bryan + Luciana + Matheus),
 * nunca um valor digitado à parte: com dois lugares para a mesma verdade, um
 * deles fica velho na primeira alteração.
 *
 * O realizado de cada equipe sai dos acordos dos operadores DELA — por isso o
 * mapa `equipePorOperador`. Acordo de operador sem equipe conhecida entra no
 * total do setor mas em nenhuma equipe: some-lo em alguma seria creditar a um
 * time o que não é dele, e escondê-lo faria as equipes não fecharem com o setor.
 */
export function calcularMetaPixPorEquipe(p: {
  itens: PixAutoAcordo[];
  metas: MetaEquipeEntrada[];
  /** Como o setor mede a meta (R$ ou quantidade). Omitido = R$. */
  modo?: MetaModoPix;
  /** operador_id → equipe_id */
  equipePorOperador: Record<string, string | null>;
  configMes: MetasConfigMes | null;
  mes: MesRef;
  hojeISO: string;
}): ConsolidadoMetaPix {
  const base = { configMes: p.configMes, mes: p.mes, hojeISO: p.hojeISO, modo: p.modo };
  const metaMedida = (r: ResumoMetaPix) => (r.modo === 'quantidade' ? r.metaAcordos : r.metaValor);

  const equipes: LinhaMetaEquipe[] = p.metas
    .map(m => ({
      equipeId: m.equipeId,
      equipeNome: m.equipeNome,
      resumo: calcularMetaPix({
        ...base,
        itens: p.itens.filter(i => p.equipePorOperador[i.operador_id] === m.equipeId),
        metaValor: m.metaValor,
        metaAcordos: m.metaAcordos,
      }),
    }))
    .filter(l => l.resumo !== null)
    .sort((a, b) => (metaMedida(b.resumo!) - metaMedida(a.resumo!)));

  // Setor: metas somadas, realizado do setor inteiro (inclui quem está fora de
  // equipe). Passa pela MESMA função, então projeção e % seguem uma regra só.
  const metaValorSetor   = p.metas.reduce((s, m) => s + (Number(m.metaValor)   || 0), 0);
  const metaAcordosSetor = p.metas.reduce((s, m) => s + (Number(m.metaAcordos) || 0), 0);
  const setor = calcularMetaPix({
    ...base,
    itens: p.itens,
    metaValor: metaValorSetor,
    metaAcordos: metaAcordosSetor,
  });

  /*
   * O realizado por equipe, com meta ou sem.
   *
   * A soma acima só percorre `p.metas`, então uma equipe que produziu e não tem
   * meta lançada não aparecia em lugar nenhum — nem como linha zerada. Aqui o
   * agrupamento parte dos ACORDOS, que é o que existe independentemente de
   * alguém ter digitado uma meta.
   */
  const realizadoPorEquipe: Record<string, { realizado: number; acordos: number }> = {};
  for (const i of p.itens) {
    if (!ehAcordoFeito(i) || !noMesPix(i.criado_em, p.mes)) continue;
    const equipeId = p.equipePorOperador[i.operador_id];
    if (!equipeId) continue;   // sem equipe conhecida entra só no total do setor
    const atual = realizadoPorEquipe[equipeId] ?? { realizado: 0, acordos: 0 };
    atual.realizado += Number(i.valor);
    atual.acordos   += 1;
    realizadoPorEquipe[equipeId] = atual;
  }

  return { equipes, setor, realizadoPorEquipe };
}

// ── Saldo de divergência: as partes nos NRs ─────────────────────────────────

/** Uma parte do saldo: o NR que leva a correção e quanto. */
export interface ParteDoSaldoPix {
  acordoId: string;
  nr: string;
  valor: number;
}

/**
 * As partes do saldo de cada pessoa (09/12/2026, migration 20261209120000): o
 * saldo se distribui por quantos NRs forem precisos. Parte = NR ainda NÃO pago
 * com `ajuste_valor` — só as RPCs do saldo gravam esse campo, e o pago já
 * quitou a dele. Na ordem em que entraram.
 */
export function partesDoSaldoPix(
  itens: readonly Pick<PixAutoAcordo, 'id' | 'operador_id' | 'nr_cliente' | 'pago' | 'ajuste_valor' | 'ajuste_em' | 'criado_em'>[],
): Record<string, ParteDoSaldoPix[]> {
  const ordenados = itens
    .filter(i => i.ajuste_valor != null && !i.pago)
    .slice()
    .sort((a, b) => (a.ajuste_em ?? '￿').localeCompare(b.ajuste_em ?? '￿')
      || a.criado_em.localeCompare(b.criado_em) || a.id.localeCompare(b.id));
  const m: Record<string, ParteDoSaldoPix[]> = {};
  for (const i of ordenados) {
    (m[i.operador_id] ??= []).push({ acordoId: i.id, nr: i.nr_cliente, valor: Number(i.ajuste_valor) });
  }
  return m;
}

/**
 * O que do saldo ainda não está em NR nenhum (espera o próximo aprovado, ou
 * «Corrigir valor» na linha). Mesma conta do banco (`fn_pix_saldo_auto`):
 * partes que passam do saldo (sinal trocado) contam como nada livre.
 */
export function livreDoSaldoPix(valor: number, partes: readonly ParteDoSaldoPix[] = []): number {
  const reservado = partes.reduce((s, p) => s + p.valor, 0);
  const livre = Math.round((Number(valor) - reservado) * 100) / 100;
  return Math.sign(livre) === Math.sign(Number(valor)) ? livre : 0;
}
