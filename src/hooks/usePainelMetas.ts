/**
 * usePainelMetas — tudo o que o painel de metas do Dashboard precisa, resolvido.
 *
 * O componente que consome isto só desenha. A decisão de "quem conta" NÃO mora
 * aqui: ela vem de `useEscopoAnalitico`, o mesmo hook que o `AnalyticsPanel` e o
 * Painel Diretoria usam. É essa partilha que impede o painel de metas de mostrar
 * um total diferente do painel "Dados Analíticos" logo acima — o defeito que
 * `escopoAnalitico.ts` documenta em comentário.
 *
 * A matemática também não mora aqui: é `lib/projecaoMetas.ts`, a mesma que o
 * `MetaProgressoHeader` e a tabela `QuartisOperadores` usam.
 *
 * ## Duas fontes, e só uma se atualizava sozinha (corrigido em 23/08/2026)
 *
 * O painel bebe de dois lugares:
 *
 *   • `analitico_recebimentos` — o recebido do mês, via `useAnaliticoDashboard`,
 *     que assina a própria tabela e se atualiza sozinho desde sempre;
 *   • `acordos` — o agendado por dia (a série do gráfico), Direto/Extra, o
 *     extra tabulado e o recebimento indireto. **Nenhum deles ouvia nada.**
 *
 * O resultado, relatado por quem estava com o Dashboard aberto: salvar um
 * acordo de valor alto mexia em alguns cartões e não em outros, e o gráfico não
 * se movia. Não era o cache nem a reconciliação — as quatro consultas acima
 * simplesmente nunca eram refeitas até alguém trocar de mês ou recarregar.
 *
 * Agora o hook escuta o canal central de acordos (o mesmo do `useAcordos` e do
 * `useAnalytics` — sem canal novo) e sobe `versaoAcordos`, que entra na
 * dependência das quatro. A rajada é agrupada: uma importação de 300 acordos
 * refaz as consultas cerca de uma vez por segundo, não 300 vezes.
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { criarAgrupador } from '@/lib/agrupador';
import { esperaDaReleitura, useModoLeve } from '@/lib/modoLeve';
import { useRealtimeAcordos } from '@/providers/RealtimeAcordosProvider';
import type { MetasConfigMes, QuartilConfig } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useEquipesDoPerfil } from '@/hooks/useEquipesDoPerfil';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useTenant } from '@/lib/tenant-config';
import { useAnaliticoDashboard, agregarAnalitico } from '@/hooks/useAnaliticoDashboard';
import { useEscopoAnalitico } from '@/hooks/useEscopoAnalitico';
import { useSetorDoDashboard } from '@/hooks/useSetorDoDashboard';
import { useCargoPermissoes } from '@/hooks/useCargoPermissoes';
import { veAlemDeSi } from '@/lib/permissoes-escopo';
import { ESCOPO_EMPRESA } from '@/services/analitico/escopoAnalitico';
import { getMetasConfig } from '@/services/metas/metasConfig.service';
import { diasUteisDoSetor, type DiasUteisPorPessoa, type DiasUteisPorSetor } from '@/lib/diasUteisDoSetor';
import {
  buscarDiretoExtraDoMes, buscarAgendadoPorDia, buscarExtraTabuladoDoMes,
  type TotaisDiretoExtra, type PontoAgendadoDia, type ExtraTabulado,
} from '@/services/analitico/diretoExtra.service';
import { diretoExtraDasLinhas } from '@/services/analitico/diretoExtraDasLinhas';
import { leSetorNoAnalitico } from '@/pages/Dashboard/setorDoDashboard';
import {
  getTodayISO,
} from '@/lib/index';
import {
  combinarMetaDupla, lerMetaIndiretaDaLinha, type MetaDupla,
} from '@/services/metas/metaIndireta';
import { buscarRecebimentoIndireto } from '@/services/metas/recebimentoIndireto.service';
import {
  diasUteisDoMes, diasUteisDecorridos, QUARTIS_PADRAO,
} from '@/lib/diasUteis';
import {
  calcularProjecao, ultimoDiaComRecebimento,
  type ResultadoProjecao, type DiaComRecebimento,
} from '@/lib/projecaoMetas';
import {
  normalizarMes, partesDoMes, diasNoMes, ehMesAtual,
} from '@/lib/mesReferencia';
import {
  metaNaUnidade, UNIDADE_PADRAO, type UnidadeValor,
} from '@/lib/unidadeValor';
import { lerMetasExtras } from '@/services/comissao/entradaDoOperador';
import { buscarTreinamentoDoRetrato } from '@/services/fechamento/configDoMes';
import { useHoPercentualDoMes } from '@/hooks/useHoPercentualDoMes';

export interface ParametrosPainelMetas {
  /** Mês em análise ('yyyy-MM'). */
  mes: string;
  /**
   * Filtros já resolvidos pelo Dashboard — os MESMOS que o AnalyticsPanel usa.
   *
   * O painel NÃO tem alternador próprio. Ele tinha, e o resultado era duas
   * barras "Visualizar:" na mesma tela fazendo quase a mesma coisa: a de cima
   * (Setor geral / Bryan / Luciana / Matheus / Individual) recorta a tabela de
   * acordos E o painel de métricas; a de baixo recortava só o painel. Duas
   * verdades possíveis ao mesmo tempo.
   */
  setorId?: string | null;
  equipeId?: string | null;
  operadorId?: string | null;
  /** Divisão do setor em foco (05/11/2026). Só vale no modo setor. */
  divisaoId?: string | null;
  /** O setor do usuário tem a lógica Direto/Extra ativa? */
  temLogicaDiretoExtra?: boolean;
  /**
   * PaguePlay: qual lado do recebimento a tela exibe — H.O. (o que fica) ou
   * bruto (o que entrou). Ignorado na BookPlay, que tem `total_ho` zerado.
   *
   * NÃO é uma segunda conta: o hook escolhe qual campo JÁ AGREGADO lê. A meta,
   * essa sim, é convertida — ela é gravada em bruto e o `metaNaUnidade` a
   * traduz. Ver `lib/unidadeValor.ts` para o porquê.
   */
  unidade?: UnidadeValor;
}

export interface DadosPainelMetas {
  /** true enquanto QUALQUER peça faltar — o painel não mostra valor parcial. */
  carregando: boolean;
  /** false = o tenant/banco não tem analítico; o painel inteiro some. */
  dbAtiva: boolean;
  /** Nenhuma linha de analítico no mês — mostra aviso em vez de zeros. */
  semRelatorio: boolean;
  /** A leitura dos recebimentos falhou — o painel avisa em vez de mostrar zeros. */
  erro: boolean;
  tentando: boolean;
  tentarDeNovo: () => void;

  diasUteisTotal: number;
  /** Feriados cadastrados do mês — os mesmos que tiram dia útil da meta. */
  feriados: string[];
  diasUteisPassados: number;
  diasUteisRestantes: number;

  /** A unidade em que os valores abaixo estão expressos. */
  unidade: UnidadeValor;
  /** Recebido no mês, na unidade ativa. */
  totalRecebido: number;
  /** O mesmo recebido na unidade OPOSTA — a linha secundária do card. */
  totalRecebidoOposto: number;
  /** `null` quando o setor não tem a lógica Direto/Extra — o card some. */
  diretoExtra: TotaisDiretoExtra | null;
  /**
   * PaguePlay: o extra somado da TABULAÇÃO, porque lá ele não vem no relatório.
   * `null` na BookPlay e em quem não tem a lógica — ver o serviço.
   *
   * Vive fora de `totalRecebido` e fora da meta de propósito.
   */
  extraTabulado: ExtraTabulado | null;
  /** Recebido do analítico ainda sem acordo tabulado (base do aviso). */
  naoTabulado: number;
  naoTabuladoQtd: number;
  /** Rótulo da forma (Pix, Boleto, Cartão…) → valor na unidade ativa e qtd. */
  porForma: Record<string, { valor: number; qtd: number }>;

  /** Meta na unidade ativa (a gravada é sempre bruta — ver `unidadeValor`). */
  meta: number | null;
  /**
   * 2ª meta em diante (`metas.metas_extras`), na unidade ativa e em ordem.
   * Só no escopo individual; vazio em equipe/setor e em quem não tem extras.
   * A tela mínima do celular desenha a régua das faixas com isto.
   */
  metasExtras: number[];
  /** A mesma meta na unidade oposta, para a linha secundária. */
  metaOposta: number | null;
  /**
   * As duas frentes de meta `[PP]`, na unidade ativa.
   *
   * `ativa = false` para todo mundo que não tem meta indireta ligada — e nesse
   * caso `metaTotal`/`recebidoTotal` são exatamente `meta` e `totalRecebido`.
   * A `projecao` abaixo já é calculada sobre o TOTAL: o quartil de quem tem as
   * duas frentes vem da soma, igual à aba Quartis.
   */
  metaDupla: MetaDupla;
  quartis: QuartilConfig[];
  projecao: ResultadoProjecao | null;
  /**
   * A mesma projeção, refeita contra a 2ª, 3ª e 4ª metas (`metasExtras[0..2]`),
   * para quem prefere se guiar por uma delas. Só as CADASTRADAS, em ordem: o
   * índice 0 é a 2ª meta. Vazio = só existe a 1ª, e o seletor «Metas:» do card
   * «Projeção» nem aparece. O quartil continua sendo o de `projecao`: a faixa
   * oficial é medida pela 1ª meta, igual à aba Quartis.
   */
  projecoesMetasExtras: ResultadoProjecao[];

  porDia: Record<number, { bruto: number; ho: number; qtd: number }>;
  /** Agendado por dia, NO MESMO ESCOPO do recebimento — ver o serviço. */
  agendadoPorDia: PontoAgendadoDia[];
  baixaAnterior: DiaComRecebimento | null;

  /** Rótulo do escopo em exibição: "individual", "da equipe Matheus", "do setor". */
  escopoRotulo: string;
  /** true quando o escopo soma mais de uma pessoa (setor ou equipe). */
  modoAgregado: boolean;
  /**
   * A pessoa cujos números estão na tela. `null` nos escopos de equipe e setor.
   *
   * O card de comissão só aparece quando é a PRÓPRIA pessoa: «individual» vale
   * também para o líder olhando um operador, e ali a comissão seria a de outro.
   */
  operadorEmTela: string | null;
  noMesAtual: boolean;
}

export interface EquipeInfo {
  id: string;
  nome: string;
  treinamentoInicio: string | null;
}

interface LinhaEquipe {
  id: string;
  nome: string;
  setor_id: string | null;
  treinamento: boolean | null;
  treinamento_inicio: string | null;
}

/**
 * As equipes que o alternador pode oferecer.
 *
 * Antes daqui saía UMA equipe — a primeira que o usuário liderava — e o painel
 * de um setor com três equipes (Receptivo: Bryan, Luciana, Matheus) só sabia
 * falar de uma delas.
 *
 * Agora são todas as equipes do SETOR EM FOCO. Quem enxerga só a si mesmo
 * recebe lista vazia: a RLS já limitaria o retorno, mas oferecer o botão para
 * depois mostrar zero seria pior que não oferecer.
 */
function useEquipesDisponiveis(
  empresaId: string | null | undefined,
  setorId: string | null | undefined,
  podeVerOutros: boolean,
  mes: string,
): { equipes: EquipeInfo[]; carregado: boolean } {
  const [equipes, setEquipes] = useState<EquipeInfo[]>([]);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    let cancelado = false;
    async function carregar() {
      if (!empresaId || !podeVerOutros) {
        if (!cancelado) { setEquipes([]); setCarregado(true); }
        return;
      }
      try {
        let q = supabase
          .from('equipes')
          .select('id, nome, setor_id, treinamento, treinamento_inicio')
          .eq('empresa_id', empresaId)
          .order('nome');
        if (setorId) q = q.eq('setor_id', setorId);

        const [{ data, error }, doMes] = await Promise.all([
          q,
          // Mês fechado: o treinamento DAQUELE mês (retrato); aberto, nada a ler.
          buscarTreinamentoDoRetrato(empresaId, mes),
        ]);
        if (cancelado) return;
        if (error) { setEquipes([]); return; }
        setEquipes(((data as LinhaEquipe[]) ?? []).map(e => {
          const t = doMes?.get(e.id) ?? e;
          return {
            id: e.id,
            nome: e.nome,
            treinamentoInicio: t.treinamento ? (t.treinamento_inicio ?? null) : null,
          };
        }));
      } catch {
        if (!cancelado) setEquipes([]);
      } finally {
        if (!cancelado) setCarregado(true);
      }
    }
    setCarregado(false);
    void carregar();
    return () => { cancelado = true; };
  }, [empresaId, setorId, podeVerOutros, mes]);

  return { equipes, carregado };
}

export function usePainelMetas(params: ParametrosPainelMetas): DadosPainelMetas {
  const { setorId, equipeId, operadorId, temLogicaDiretoExtra } = params;
  // A meta em H.O. usa o percentual da aba Metas; o hook re-renderiza quando
  // ele muda (e entra nas dependências do `useMemo` abaixo).
  // O H.O. do mês olhado: no mês fechado, o do retrato (31/10/2026).
  const hoPct = useHoPercentualDoMes(params.mes);
  const mes = normalizarMes(params.mes);
  const { ano, mes: mesNum } = partesDoMes(mes);

  const { perfil }  = useAuth();
  const { principal: equipePrincipal } = useEquipesDoPerfil();
  const { temPermissao } = useCargoPermissoes();
  const { empresa } = useEmpresa();
  const tenant = useTenant();
  const ativo = tenant.isPaguePlay || tenant.slug === 'bookplay';

  /**
   * H.O. só existe na PaguePlay: na BookPlay `total_ho` é 0,00 em toda linha.
   * Forçar 'bruto' lá impede que um parâmetro errado transforme o painel numa
   * parede de zeros.
   */
  const unidade: UnidadeValor = tenant.isPaguePlay
    ? (params.unidade ?? UNIDADE_PADRAO)
    : 'bruto';

  // Para líder, a equipe que ele lidera — ver `useEquipesDoPerfil`.
  const perfilEquipeId = equipePrincipal;

  /**
   * O usuário enxerga gente além dele mesmo?
   *
   * Sai dos NÍVEIS do Dashboard — o painel onde as metas são exibidas —, e não
   * do `setorId` recebido: o Dashboard trava o setor do próprio operador em
   * `setorFiltro`, então um setor não-nulo não significa "posso ver o setor".
   *
   * Era `isPerfilAdminOuLider || isPerfilDiretoria`. A mesma pergunta era feita
   * três linhas adiante no `AnalyticsPanel`, com uma lista de cargo ligeiramente
   * diferente — as duas telas podiam discordar sobre a mesma pessoa.
   */
  const podeVerOutros = veAlemDeSi('dashboard', temPermissao);

  const { equipes: equipesConhecidas, carregado: equipesCarregadas } =
    useEquipesDisponiveis(empresa?.id, setorId, podeVerOutros, mes);

  /**
   * O escopo sai dos filtros do DASHBOARD, na mesma ordem que
   * `useEscopoAnalitico` aplica: operador vence equipe, que vence setor.
   *
   * Quem não enxerga outros é forçado ao próprio id. O Dashboard trava
   * `setorFiltro` no setor do operador, e sem esta linha ele cairia no escopo
   * de setor — veria a meta do setor no lugar da dele.
   */
  const operadorEfetivo = podeVerOutros
    ? (operadorId ?? null)
    : (perfil?.id ?? null);
  const equipeSelecionadaId = podeVerOutros ? (equipeId ?? null) : null;
  const modo: 'eu' | 'equipe' | 'setor' =
    operadorEfetivo ? 'eu'
    : equipeSelecionadaId ? 'equipe'
    : (podeVerOutros && setorId) ? 'setor'
    : 'eu';

  /** Divisão escolhida: só no modo setor — equipe e pessoa já são recortes menores. */
  const divisaoEmFoco = modo === 'setor' ? (params.divisaoId ?? null) : null;
  const equipeSelecionada = equipesConhecidas.find(e => e.id === equipeSelecionadaId) ?? null;
  /** A equipe do próprio usuário — dá o início de treinamento no escopo pessoal. */
  const minhaEquipe = equipesConhecidas.find(e => e.id === perfilEquipeId) ?? null;

  /*
   * ── Tempo real das consultas que batem em `acordos` ────────────────────────
   *
   * Só um contador: as quatro consultas dependentes de acordos o trazem na
   * lista de dependências, e subir o número refaz as quatro. É de propósito que
   * ele não carregue o payload do evento — reagir a "mudou alguma coisa"
   * relendo é a única forma de manter o agendado por dia e o Direto/Extra
   * certos sem reimplementar no cliente a agregação que o serviço faz.
   *
   * O canal é o CENTRAL (`useRealtimeAcordos`), não um novo: o provider já
   * mantém um por empresa, com reconexão.
   */
  const { subscribe, unsubscribe } = useRealtimeAcordos();
  const idAssinatura = useRef(`painel-metas-${Math.random().toString(36).slice(2, 10)}`).current;
  const [versaoAcordos, setVersaoAcordos] = useState(0);
  const leve = useModoLeve();

  useEffect(() => {
    if (!ativo) return;
    // Modo leve junta os avisos por mais tempo (`esperaDaReleitura`).
    const grupo = criarAgrupador(() => setVersaoAcordos(v => v + 1), esperaDaReleitura());
    subscribe(idAssinatura, () => grupo.avisar());
    return () => { grupo.cancelar(); unsubscribe(idAssinatura); };
  }, [ativo, subscribe, unsubscribe, idAssinatura, leve]);

  // ── Analítico + escopo — a MESMA base do AnalyticsPanel ────────────────────
  const analitico = useAnaliticoDashboard(ativo, mes);

  const {
    escopo, pendente: escopoPendente, divisoesDoSetor: divisoesDoSetorEmFoco,
  } = useEscopoAnalitico({
    ativo,
    empresaId:   empresa?.id,
    isPaguePlay: tenant.isPaguePlay,
    // 'setor' deixa só o setor em pé: `escopoDeSetor` soma as equipes pela
    // regra do projeto (carimbo do relatório, ou soma dos usuários quando o
    // setor é alternativo). Não é preciso somar equipe a equipe aqui.
    setorId,
    equipeId:    equipeSelecionadaId,
    operadorId:  operadorEfetivo,
    divisaoId:   modo === 'setor' ? divisaoEmFoco : null,
    mes,
    linhas:      analitico.linhas,
  });

  const agregado = useMemo(
    () => agregarAnalitico(analitico.linhas, escopo ?? ESCOPO_EMPRESA),
    [analitico.linhas, escopo],
  );

  /*
   * Setor inteiro na tela: o total é o do card do setor no Painel do Líder
   * (12/11/2026) — Cofen pela conciliação, os demais pelo acumulado do setor
   * (origens excluídas fora, Receptivo digitado dentro). Ver
   * `pages/Dashboard/setorDoDashboard.ts`. Divisão, equipe e pessoa seguem
   * pelo analítico, como no Painel. Sem acesso à conciliação, `dados` é nulo e
   * o analítico responde.
   */
  const setorDoPainel = useSetorDoDashboard(
    modo === 'setor' && !divisaoEmFoco ? (setorId ?? null) : null,
    mes,
  );
  const totalDoPainel = setorDoPainel.dados;
  /** O dia a dia do gráfico: a conciliação no Cofen, o analítico nos demais. */
  const porDiaEfetivo = totalDoPainel?.porDia ?? agregado.porDia;

  // ── Config do mês (feriados, quartis, contar_dia_atual) ────────────────────
  const [config, setConfig] = useState<MetasConfigMes | null>(null);
  /** Exceções de dias úteis por setor — ver `lib/diasUteisDoSetor`. */
  const [porSetor, setPorSetor] = useState<DiasUteisPorSetor>({});
  /** Dias úteis próprios de quem tem meta proporcional (09/11/2026). */
  const [porPessoa, setPorPessoa] = useState<DiasUteisPorPessoa>({});
  const [configCarregada, setConfigCarregada] = useState(false);
  useEffect(() => {
    let cancelado = false;
    if (!empresa?.id) { setConfigCarregada(true); return; }
    setConfigCarregada(false);
    void getMetasConfig(empresa.id, mesNum, ano).then(({ data, porSetor: excecoes, porPessoa: dasPessoas }) => {
      if (cancelado) return;
      setConfig(data);
      setPorSetor(excecoes ?? {});
      setPorPessoa(dasPessoas ?? {});
      setConfigCarregada(true);
    });
    return () => { cancelado = true; };
  }, [empresa?.id, mesNum, ano]);

  // ── Meta do escopo ─────────────────────────────────────────────────────────
  // "Eu"     → meta do tipo `operador`.
  // "equipe" → só a meta do tipo `equipe`. Sem ela, sem meta (03/12/2026) —
  //            a soma das individuais não vale como meta da equipe.
  // "setor"  → só a meta do tipo `setor`. Sem ela, sem meta — a soma das
  //            individuais não vale como meta do setor. Igual a `useAnalytics`.
  const [meta, setMeta] = useState<number | null>(null);
  /** Meta INDIRETA `[PP]`, em BRUTO. `null` = a opção está desligada. */
  const [metaIndireta, setMetaIndireta] = useState<number | null>(null);
  /** `metas_extras` da pessoa, em BRUTO. Só no escopo "eu". */
  const [metasExtrasBrutas, setMetasExtrasBrutas] = useState<number[]>([]);
  /** Recebimento indireto do mês, em BRUTO — acordos extra pagos. */
  const [recebidoIndiretoBruto, setRecebidoIndiretoBruto] = useState(0);
  const [metaCarregada, setMetaCarregada] = useState(false);

  useEffect(() => {
    let cancelado = false;
    async function carregar() {
      if (!empresa?.id || !perfil?.id) { setMeta(null); setMetaCarregada(true); return; }
      setMetaCarregada(false);
      try {
        if (modo === 'eu') {
          // `select('*')` e não a lista de colunas: as duas da meta indireta só
          // existem depois da migration 20260818160000, e a Vercel publica no
          // push, antes de ela ser aplicada. Nomear coluna ausente derruba a
          // consulta inteira — o painel ficaria sem meta nenhuma no intervalo.
          const { data } = await supabase.from('metas')
            .select('*')
            .eq('empresa_id', empresa.id).eq('tipo', 'operador')
            .eq('referencia_id', operadorEfetivo ?? perfil.id)
            .eq('mes', mesNum).eq('ano', ano)
            .maybeSingle();
          const linha = data as {
            meta_valor: number;
            metas_extras?: unknown;
            meta_indireta_ativa?: boolean | null;
            meta_indireta_valor?: number | null;
          } | null;
          if (!cancelado) {
            setMeta(Number(linha?.meta_valor) || null);
            setMetasExtrasBrutas(lerMetasExtras(linha?.metas_extras));
            // Meta indireta é INDIVIDUAL: só existe no escopo "eu". Nos escopos
            // de equipe e setor ela é zerada de propósito — somar ali contaria o
            // mesmo dinheiro duas vezes, porque o extra já entra no recebimento
            // do titular direto, que está na mesma equipe.
            setMetaIndireta(lerMetaIndiretaDaLinha(linha));
          }
          return;
        }
        if (!cancelado) { setMetaIndireta(null); setMetasExtrasBrutas([]); }

        // Escopo agregado: a meta própria do grupo manda, quando existir.
        // 'setor' procura meta de setor; equipe procura meta de equipe.
        // Divisão escolhida: a meta DELA (aba Metas), nunca a do setor inteiro.
        const alvo = modo === 'setor'
          ? (divisaoEmFoco
              ? { tipo: 'divisao', id: divisaoEmFoco }
              : { tipo: 'setor',  id: setorId ?? '' })
          : { tipo: 'equipe', id: equipeSelecionadaId ?? '' };

        if (alvo.id) {
          const { data: doGrupo } = await supabase.from('metas')
            .select('meta_valor')
            .eq('empresa_id', empresa.id).eq('tipo', alvo.tipo)
            .eq('referencia_id', alvo.id)
            .eq('mes', mesNum).eq('ano', ano)
            .maybeSingle();
          const valorGrupo = Number((doGrupo as { meta_valor: number } | null)?.meta_valor) || 0;
          if (valorGrupo > 0) { if (!cancelado) setMeta(valorGrupo); return; }
        }

        /*
         * Setor sem meta própria = sem meta (02/10/2026).
         *
         * Até aqui o setor também caía na soma das individuais, e o card dizia
         * «Meta do setor: R$ 784.000,00» para o Play 1 de outubro, que não tinha
         * meta de setor — eram as metas de 16 operadores somadas, e com elas
         * vinham projeção de 700%, % da meta e quartil que ninguém definiu.
         * Pedido: «quando não tem meta cadastrada fica como o Play 4, sem
         * informações». A meta do setor é digitada (e validada) na aba Metas;
         * a soma não a substitui. Igual a `useAnalytics` e ao Painel Diretoria,
         * que já liam só a meta própria do setor.
         *
         * A equipe continua somando: equipe quase nunca tem meta própria, e a
         * meta dela é, na prática, a dos seus membros.
         */
        /*
         * Equipe sem meta própria = sem meta (03/12/2026).
         *
         * A equipe também somava as individuais dos membros, e o card dizia
         * «Meta da equipe SEGUNDO TURNO: R$ 232.897,00» para o Playmix de
         * dezembro, que não tinha meta de equipe — eram as metas de 8
         * operadores somadas. A líder leu como meta configurada que não existe.
         * Decisão do Cleber: equipe sem meta própria fica sem meta, como o
         * setor. A meta da equipe é a digitada na aba Metas.
         */
        if (!cancelado) setMeta(null);
      } catch {
        if (!cancelado) setMeta(null);
      } finally {
        if (!cancelado) setMetaCarregada(true);
      }
    }
    void carregar();
    return () => { cancelado = true; };
  }, [empresa?.id, perfil?.id, operadorEfetivo, equipeSelecionadaId, setorId, modo,
      mesNum, ano, divisaoEmFoco]);

  // ── Direto/Extra (tabulação) ───────────────────────────────────────────────
  // Só busca quando o setor tem a lógica — sem ela os cards nem aparecem, e a
  // query seria trabalho jogado fora a cada troca de mês.
  const [dxDaTabela, setDxDaTabela] = useState<TotaisDiretoExtra | null>(null);
  const [dxTabelaCarregado, setDxTabelaCarregado] = useState(false);

  /*
   * De onde vem o Direto × Extra (17/12/2026). A leitura da tabela passa pela
   * RLS, que só entrega linha de outra pessoa com `fn_user_escopo('analitico')
   * >= 2`. O operador em «Minha equipe» ou «Meu setor» recebia só as dele e via
   * o próprio direto ao lado do total da equipe. Quem olha só a si mesmo segue
   * na tabela; os demais perguntam ao banco (a mesma função da RLS) e, sem esse
   * alcance, somam as linhas do analítico do Dashboard — as do total.
   */
  const soEuMesmo = escopo?.tipo === 'operador' && escopo.operadorId === perfil?.id;
  const [leTabelaDosOutros, setLeTabelaDosOutros] = useState<boolean | null>(null);
  useEffect(() => {
    if (!temLogicaDiretoExtra || soEuMesmo || leTabelaDosOutros !== null) return;
    let cancelado = false;
    void leSetorNoAnalitico().then(v => { if (!cancelado) setLeTabelaDosOutros(v); });
    return () => { cancelado = true; };
  }, [temLogicaDiretoExtra, soEuMesmo, leTabelaDosOutros]);
  const dxPelasLinhas = !soEuMesmo && leTabelaDosOutros === false;
  const dxDasLinhas = useMemo(
    () => (dxPelasLinhas && temLogicaDiretoExtra && escopo
      ? diretoExtraDasLinhas(analitico.linhas, escopo) : null),
    [dxPelasLinhas, temLogicaDiretoExtra, escopo, analitico.linhas],
  );

  useEffect(() => {
    let cancelado = false;
    if (!temLogicaDiretoExtra || !empresa?.id || escopoPendente) {
      setDxDaTabela(null);
      setDxTabelaCarregado(!temLogicaDiretoExtra);
      return;
    }
    // Ainda sem saber o alcance, ou somando pelas linhas: a tabela não é lida.
    if (!soEuMesmo && leTabelaDosOutros !== true) {
      setDxDaTabela(null);
      setDxTabelaCarregado(false);
      return;
    }
    setDxTabelaCarregado(false);
    void buscarDiretoExtraDoMes({
      empresaId: empresa.id,
      mes,
      escopo,
    }).then(t => {
      if (cancelado) return;
      setDxDaTabela(t);
      setDxTabelaCarregado(true);
    });
    return () => { cancelado = true; };
    // `versaoAcordos`: Direto/Extra sai da TABULACAO, ou seja, de `acordos`.
  }, [temLogicaDiretoExtra, empresa?.id, mes, escopo, escopoPendente, versaoAcordos,
      soEuMesmo, leTabelaDosOutros]);
  const diretoExtra = dxPelasLinhas ? dxDasLinhas : dxDaTabela;
  const dxCarregado = !temLogicaDiretoExtra
    || (dxPelasLinhas ? analitico.carregado : dxTabelaCarregado);

  // ── Extra por tabulação (só PaguePlay) ─────────────────────────────────────
  //
  // Na PaguePlay o extra NÃO vem no relatório de recebimento, então o caminho
  // acima devolve zero por construção: das 792 linhas com acordo em agosto/2026,
  // nenhuma aponta para um acordo extra. Ver `buscarExtraTabuladoDoMes` para o
  // levantamento e para o porquê de este número ficar fora do total e da meta.
  //
  // Na BookPlay `tipo_comissao` vem preenchido e o caminho normal está certo —
  // buscar aqui seria uma segunda ida ao banco para contradizer a primeira.
  const extraPorTabulacao = tenant.isPaguePlay && !!temLogicaDiretoExtra;
  const [extraTabulado, setExtraTabulado] = useState<ExtraTabulado | null>(null);
  const [extraCarregado, setExtraCarregado] = useState(false);
  useEffect(() => {
    let cancelado = false;
    if (!extraPorTabulacao || !empresa?.id || escopoPendente) {
      setExtraTabulado(null);
      setExtraCarregado(!extraPorTabulacao);
      return;
    }
    setExtraCarregado(false);
    void buscarExtraTabuladoDoMes({ empresaId: empresa.id, mes, escopo }).then(t => {
      if (cancelado) return;
      setExtraTabulado(t);
      setExtraCarregado(true);
    });
    return () => { cancelado = true; };
    // `versaoAcordos`: o extra tabulado tambem e lido de `acordos`.
  }, [extraPorTabulacao, empresa?.id, mes, escopo, escopoPendente, versaoAcordos]);

  // ── Agendado por dia (mesmo escopo do recebimento) ─────────────────────────
  const [agendadoPorDia, setAgendadoPorDia] = useState<PontoAgendadoDia[]>([]);
  const [agendadoCarregado, setAgendadoCarregado] = useState(false);
  useEffect(() => {
    let cancelado = false;
    if (!empresa?.id || escopoPendente || !escopo) {
      setAgendadoPorDia([]);
      setAgendadoCarregado(false);
      return;
    }
    setAgendadoCarregado(false);
    void buscarAgendadoPorDia({ empresaId: empresa.id, mes, escopo }).then(p => {
      if (cancelado) return;
      setAgendadoPorDia(p);
      setAgendadoCarregado(true);
    });
    return () => { cancelado = true; };
    // `versaoAcordos`: e ESTA a serie do grafico que nao se movia ao salvar
    // ou apagar um acordo — o agendado por dia vem inteiro de `acordos`.
  }, [empresa?.id, mes, escopo, escopoPendente, versaoAcordos]);

  // Ranking não mora aqui. Morava no `MetaProgressoHeader` (abaixo da saudação),
  // removido em 16/08/2026 — hoje o Dashboard não mostra ranking pessoal. Se
  // voltar, custa uma ida a `fn_analitico_resumo_por_operador`.

  // ── Dias úteis ─────────────────────────────────────────────────────────────
  // O início de treinamento é o da equipe em foco: no modo "eu", a do próprio
  // usuário — ignorá-lo cobraria dele os dias anteriores à entrada. No modo
  // setor não se aplica: o setor não entra em treinamento, as equipes é que
  // entram, e cada uma na sua data.
  const inicioTreino = (modo === 'eu' ? minhaEquipe : equipeSelecionada)
    ?.treinamentoInicio ?? undefined;
  //
  // A régua é a DO SETOR em foco (21/10/2026): o setor que trabalha diferente
  // tem feriados e `contar_dia_atual` próprios. Sem setor no filtro, vale o
  // setor do perfil.
  //
  // Memoizada porque a régua devolve um array NOVO a cada cálculo — e os dois
  // `useMemo` de dias úteis logo abaixo, que dependem dele, recalculariam em
  // toda renderização.
  const setorDaRegua = setorId ?? perfil?.setor_id ?? null;
  // No modo "eu", a pessoa em foco pode ter dias úteis próprios (meta
  // proporcional com dias personalizados, 09/11/2026).
  const pessoaDaRegua = modo === 'eu' ? (operadorEfetivo ?? perfil?.id ?? null) : null;
  const regua = useMemo(
    () => diasUteisDoSetor({ data: config, porSetor, porPessoa }, setorDaRegua, pessoaDaRegua),
    [config, porSetor, porPessoa, setorDaRegua, pessoaDaRegua],
  );
  const feriados = regua.feriados;
  const contarDiaAtual = regua.contarDiaAtual;

  const diasUteisTotal = useMemo(
    () => diasUteisDoMes(ano, mesNum, feriados, inicioTreino),
    [ano, mesNum, feriados, inicioTreino],
  );
  const diasUteisPassados = useMemo(
    () => diasUteisDecorridos(
      ano, mesNum, feriados, getTodayISO(), inicioTreino, contarDiaAtual,
    ),
    [ano, mesNum, feriados, inicioTreino, contarDiaAtual],
  );

  const quartis = config?.quartis?.length ? config.quartis : QUARTIS_PADRAO;

  /**
   * Recebimento indireto — só quando existe meta indireta para cobrar.
   *
   * Sem a opção ligada não há consulta: o número não teria onde aparecer, e a
   * pergunta "quanto entrou de extra" não é do dashboard de quem nunca foi
   * cobrado por isso.
   */
  const alvoIndireto = metaIndireta !== null ? (operadorEfetivo ?? perfil?.id ?? null) : null;
  useEffect(() => {
    if (!empresa?.id || !alvoIndireto) { setRecebidoIndiretoBruto(0); return; }
    let cancelado = false;
    void buscarRecebimentoIndireto({
      empresaId: empresa.id, mes, operadores: [alvoIndireto],
    }).then(m => { if (!cancelado) setRecebidoIndiretoBruto(m[alvoIndireto]?.bruto ?? 0); });
    return () => { cancelado = true; };
    // `versaoAcordos`: o indireto sao os acordos EXTRA pagos do mes.
  }, [empresa?.id, mes, alvoIndireto, versaoAcordos]);

  // ── Unidade ────────────────────────────────────────────────────────────────
  // Recebido: campo já agregado, nunca convertido — `ho` vem do relatório.
  // Meta: convertida, porque só existe gravada em bruto — pelo percentual da
  // aba Metas, ao centavo, para ser o mesmo número de lá. Ver `metaNaUnidade`.
  const brutoEfetivo = totalDoPainel ? totalDoPainel.bruto : agregado.bruto;
  const hoEfetivo    = totalDoPainel ? totalDoPainel.ho    : agregado.ho;
  const recebidoNaUnidade = unidade === 'ho' ? hoEfetivo : brutoEfetivo;
  const recebidoOposto    = unidade === 'ho' ? brutoEfetivo : hoEfetivo;
  const metaNaUnidadeAtiva = metaNaUnidade(meta, unidade);
  const metaOposta         = metaNaUnidade(meta, unidade === 'ho' ? 'bruto' : 'ho');
  const metasExtras = metasExtrasBrutas
    .map(v => metaNaUnidade(v, unidade) ?? 0)
    .filter(v => v > 0);

  /**
   * As duas frentes, já na unidade ativa.
   *
   * `combinarMetaDupla` é agnóstico de unidade: entra o par convertido, sai o
   * par convertido. Converter aqui, e não lá dentro, mantém a regra de negócio
   * separada da apresentação — e é o que permite a mesma função servir a aba
   * Quartis, que trabalha só em bruto.
   *
   * Com a opção desligada o resultado é idêntico ao de antes: `metaTotal` é a
   * meta e `recebidoTotal` é o recebido. Quem não usa não sente.
   */
  const metaDupla = useMemo(
    () => combinarMetaDupla({
      metaDireta: metaNaUnidadeAtiva,
      metaIndireta: metaNaUnidade(metaIndireta, unidade),
      recebidoDireto: recebidoNaUnidade,
      // O extra pago é ACORDO, sem H.O. de relatório: converte pelo mesmo
      // percentual da meta, para as duas metades somarem na mesma escala.
      recebidoIndireto: unidade === 'ho'
        ? recebidoIndiretoBruto * hoPct
        : recebidoIndiretoBruto,
    }),
    [metaNaUnidadeAtiva, metaIndireta, unidade, recebidoNaUnidade, recebidoIndiretoBruto, hoPct],
  );

  // A projeção e o quartil passam pelo TOTAL — a mesma decisão da aba Quartis.
  // Cobrar só a metade direta puniria justamente quem foi bem no extra.
  const projecao = useMemo(
    () => calcularProjecao({
      meta: metaDupla.metaTotal, recebido: metaDupla.recebidoTotal,
      totalUteis: diasUteisTotal, decorridos: diasUteisPassados, quartis,
    }),
    [metaDupla, diasUteisTotal, diasUteisPassados, quartis],
  );

  /**
   * A projeção pela 2ª, 3ª e 4ª metas (pedido de 05/10/2026). Mesma conta,
   * mesma soma das duas frentes: só a meta direta troca de degrau. A meta
   * indireta não tem degraus e entra igual em todas as leituras.
   *
   * `metasExtras` vira chave em texto porque é um array novo a cada render.
   */
  const chaveExtras = metasExtras.slice(0, 3).join('|');
  const projecoesMetasExtras = useMemo(() => {
    const extras = chaveExtras ? chaveExtras.split('|').map(Number) : [];
    return extras
      .map(valor => {
        const dupla = combinarMetaDupla({
          metaDireta: valor,
          metaIndireta: metaDupla.metaIndireta,
          recebidoDireto: metaDupla.recebidoDireto,
          recebidoIndireto: metaDupla.recebidoIndireto,
        });
        return calcularProjecao({
          meta: dupla.metaTotal, recebido: dupla.recebidoTotal,
          totalUteis: diasUteisTotal, decorridos: diasUteisPassados, quartis,
        });
      })
      .filter((p): p is ResultadoProjecao => p !== null);
  }, [chaveExtras, metaDupla, diasUteisTotal, diasUteisPassados, quartis]);

  /** Formas na unidade ativa — o donut usa uma unidade só. */
  const porFormaNaUnidade = useMemo(() => {
    const saida: Record<string, { valor: number; qtd: number }> = {};
    for (const [rotulo, f] of Object.entries(agregado.porForma)) {
      saida[rotulo] = { valor: unidade === 'ho' ? f.ho : f.bruto, qtd: f.qtd };
    }
    return saida;
  }, [agregado.porForma, unidade]);

  // ── Baixa anterior ─────────────────────────────────────────────────────────
  // Mês fechado não tem "hoje": todos os dias ficam elegíveis.
  const noMesAtual = ehMesAtual(mes);
  const hojeDia = noMesAtual
    ? Number(getTodayISO().slice(8, 10))
    : diasNoMes(mes) + 1;

  /**
   * QUAL dia é sempre decidido pelo bruto — "houve movimento" é um fato do
   * calendário, não da unidade. Só o VALOR muda com o alternador. Procurar pelo
   * H.O. faria o card apontar um dia diferente do que o gráfico ao lado destaca.
   */
  const baixaAnterior = useMemo(() => {
    const dia = ultimoDiaComRecebimento(porDiaEfetivo, hojeDia);
    if (!dia || unidade === 'bruto') return dia;
    return { ...dia, bruto: porDiaEfetivo[dia.dia]?.ho ?? 0 };
  }, [porDiaEfetivo, hojeDia, unidade]);

  /**
   * Segura a tela enquanto QUALQUER peça do número faltar.
   *
   * ⚠️ NÃO acrescente `fontes === null` aqui. `useEscopoAnalitico` resolve as
   * fontes com `.then()` sem `.catch()`, e `buscarFontesDeEscopo` lê `equipes`
   * e `perfis` — leitura que a RLS nega ao OPERADOR (a policy `perfis_select`
   * só libera perfis de terceiros para lider/administrador/super_admin). Numa
   * rejeição, `fontes` fica `null` para sempre, e esperar por ela deixava o
   * painel do operador no esqueleto eterno enquanto o do líder carregava.
   *
   * `escopoPendente` é o gate certo: ele já é `true` exatamente nos casos que
   * dependem das fontes (equipe e setor) e `false` no escopo de operador, que
   * não depende delas.
   */
  const faltaAlgumaPeca = !analitico.carregado || escopoPendente || !configCarregada
    || !metaCarregada || !dxCarregado || !extraCarregado || !equipesCarregadas
    || !agendadoCarregado || setorDoPainel.pendente;

  /*
   * `carregando` é a PRIMEIRA pintura deste recorte, não "há busca em curso".
   *
   * Cada uma das buscas acima liga o próprio `carregado = false` antes de sair,
   * e agora elas também rodam a cada evento de tempo real. Sem esta distinção, o
   * painel voltaria a ser trocado por esqueleto toda vez que alguém salvasse um
   * acordo — que é exatamente o defeito que o trabalho de 23/08 tirou da tela.
   *
   * O recorte é montado só com os parâmetros PRIMITIVOS que definem a pergunta.
   * `escopo` fica de fora de propósito: ele é derivado destes, e carrega `Set`,
   * que não tem representação estável em texto.
   */
  const recorte = [
    empresa?.id ?? '', mes, setorId ?? '', equipeSelecionadaId ?? '',
    operadorEfetivo ?? '', modo, unidade,
  ].join('|');

  const recorteAnterior = useRef(recorte);
  const jaPintou = useRef(false);
  if (recorteAnterior.current !== recorte) {
    recorteAnterior.current = recorte;
    jaPintou.current = false;
  }
  useEffect(() => {
    if (!faltaAlgumaPeca) jaPintou.current = true;
  }, [faltaAlgumaPeca]);

  const carregando = faltaAlgumaPeca && !jaPintou.current;

  // Segue `modo`, e não a mera presença de `equipeSelecionada`: com operador E
  // equipe escolhidos o operador vence (mesma ordem do `useEscopoAnalitico`), e
  // rotular de "da equipe X" contaria uma história diferente da do número.
  const escopoRotulo =
    modo === 'setor' && divisaoEmFoco
      ? `da divisão ${divisoesDoSetorEmFoco.find(d => d.id === divisaoEmFoco)?.nome ?? ''}`.trim()
    : modo === 'setor'  ? 'do setor'
    : modo === 'equipe' && equipeSelecionada ? `da equipe ${equipeSelecionada.nome}`
    : 'individual';

  return {
    carregando,
    dbAtiva: ativo && analitico.dbAtiva,
    semRelatorio: analitico.carregado && !analitico.erro && analitico.linhas.length === 0,
    erro: !!analitico.erro,
    tentando: !!analitico.tentando,
    tentarDeNovo: () => { void analitico.refetch(); },

    diasUteisTotal,
    feriados,
    diasUteisPassados,
    // Sempre derivado, nunca recalculado por outro caminho: os três números
    // precisam fechar entre si na tela.
    diasUteisRestantes: Math.max(diasUteisTotal - diasUteisPassados, 0),

    unidade,
    totalRecebido: recebidoNaUnidade,
    totalRecebidoOposto: recebidoOposto,
    diretoExtra,
    extraTabulado,
    naoTabulado: unidade === 'ho'
      ? agregado.naoTabuladoHO
      : agregado.naoTabuladoBruto,
    naoTabuladoQtd: agregado.naoTabuladoQtd,
    porForma: porFormaNaUnidade,

    meta: metaNaUnidadeAtiva,
    metasExtras,
    metaOposta,
    metaDupla,
    quartis,
    projecao,
    projecoesMetasExtras,

    porDia: porDiaEfetivo,
    agendadoPorDia,
    baixaAnterior,

    escopoRotulo,
    modoAgregado: modo !== 'eu',
    operadorEmTela: modo === 'eu' ? (operadorEfetivo ?? perfil?.id ?? null) : null,
    noMesAtual,
  };
}
