/**
 * PainelLider.tsx — painel analítico da liderança (líder/elite/gerência/admin)
 *
 * Seletor de mês no topo (vale para todo o painel) e quatro abas: Desempenho
 * Equipes, Quartis, Gráfico de recebimento e Ajuste de recebimento. Um único
 * recorte de setor/equipe serve as quatro — trocar de aba não troca o recorte.
 *
 * «Agendados» (23/11/2026): a agenda dos acordos por vencimento, pessoa a
 * pessoa — hoje, amanhã, próximos dias, e como foi o que já venceu. Usa o mês e
 * o recorte de setor/equipe das outras abas; lê `acordos` só quando é aberta
 * (ver `services/agendados`).
 *
 * Na BookPlay há uma quinta, «Plantão Elite» (19/09/2026): o recebimento hora
 * a hora da dupla de plantão do Receptivo. Ela tem data e dupla próprias, e não
 * usa o mês nem o recorte de setor/equipe.
 *
 * A aba "Acompanhamento" foi REMOVIDA em 31/08/2026. Ela trazia todo acordo do
 * mês de todos os operadores no alcance para montar KPIs e uma lista ordenável,
 * e não era mais usada — as mesmas perguntas passaram a ser respondidas pelas
 * abas analíticas, que leem agregados. Com ela saiu a carga da tabela `acordos`
 * e o realtime que a mantinha viva. A lista de operadores continua sendo carregada:
 * o seletor do Ajuste de recebimento depende dela.
 *
 * Métricas são SEMPRE do mês selecionado (por vencimento), refletindo a
 * atribuição de recebimento por vencimento usada no resto do sistema.
 */
import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Users, Calendar, ChevronRight, ChevronLeft, RefreshCw, Loader2,
  TrendingUp, Radio, BarChart3, LineChart, SlidersHorizontal, Clock, CalendarClock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase, Perfil } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useCargoPermissoes } from '@/hooks/useCargoPermissoes';
import { PERFIS_QUE_CONTAM_NO_RECEBIMENTO, PERFIS_LIDERANCA_AJUSTE } from '@/lib/index';
import { useTenant } from '@/lib/tenant-config';
import { cn } from '@/lib/utils';
import {
  buscarEquipesComOperadores, buscarResumoOperadoresAnalitico, buscarSetoresDoRetrato, buscarAlternativosDoRetrato,
  buscarTotalOrfaosPorSetor, buscarTotalPorSetor, buscarCreditosDeOrigem, buscarAjustesComoLinhasDia,
  mapaSetorDaEquipe, operadoresDoSetor, operadoresDaEquipe,
  type EquipeAnalitico, type OperadorEquipeInfo, type ResumoOperadorAnalitico,
} from '@/services/analitico/analitico.service';
import type { CreditoDeOrigem } from '@/services/analitico/fantasmaTransferencia';
import { aplicarOrdemSetores } from '@/lib/setores-ordem';
import { buscarExclusoesSetor } from '@/services/analitico/exclusoesSetor.service';
import type { OrigemKey } from '@/services/analitico/composicaoAcumulado';
import {
  escopoDeSetor, escopoUniao, setorSomaPorUsuarios, ESCOPO_EMPRESA,
} from '@/services/analitico/escopoAnalitico';
import {
  buscarResumoMensalDiario, type ResumoMensalDiario,
} from '@/services/diario/diario.service';
import {
  carregarPagamentoSetorPorDia, graficoPeloPagamento, linhasDoPagamento, type PagamentoSetor,
} from '@/services/relatorioPaguePlay/pagamentoSetor';
import { DesempenhoEquipes } from '@/pages/Dashboard/Analitico/DesempenhoEquipes';
import { QuartisOperadores } from '@/pages/Dashboard/Analitico/QuartisOperadores';
import { GraficoRecebimento } from '@/pages/Dashboard/Analitico/GraficoRecebimento';
import AjusteRecebimento from '@/pages/Dashboard/Analitico/AjusteRecebimento';
import { PlantaoElite } from '@/pages/Dashboard/Analitico/PlantaoElite';
import { AgendadosOperadores } from '@/pages/Dashboard/Analitico/AgendadosOperadores';
import { FiltrosEscopo } from '@/pages/Dashboard/Analitico/FiltrosEscopo';
import { resolverEscopoPainel } from '@/pages/Dashboard/Analitico/escopoDoPainel';
import { useDivisoes } from '@/hooks/useDivisoes';
import { divisoesDoSetor } from '@/services/setores/divisoes';
import { useDivisaoTravada } from '@/hooks/useDivisaoTravada';
import { rotuloDaDivisao } from '@/services/setores/divisaoTravada';
import { escopoEfetivo, niveisLiberados } from '@/lib/permissoes-escopo';
import { useSubAbaUso } from '@/providers/RastreioUsoProvider';
import {
  deslocarMes, ehMesAtual as ehMesAtualRef, mesAtual, primeiroDiaDoMes,
  rotuloDoMes, ultimoDiaDoMes, type MesRef,
} from '@/lib/mesReferencia';
import { useMesGlobal } from '@/providers/MesProvider';
import { useLugarNoMes } from '@/hooks/useLugarNoMes';
import { setoresDosFiltros } from '@/lib/setoresDosFiltros';
import { assinarSinal } from '@/lib/sinais';

// ─── Tipos ────────────────────────────────────────────────────────────────




/** Abas do painel. A aba Acompanhamento saiu em 31/08/2026; as demais são
 *  as antigas abas do Analítico, agora alimentadas pelo recebimento diário. */
type AbaPainel = 'desempenho' | 'quartis' | 'grafico' | 'agendados' | 'elite' | 'ajuste';

// ─── Helpers de período ─────────────────────────────────────────────────────

/**
 * O período do mês de referência (`yyyy-MM`).
 *
 * A conta de calendário — inclusive o último dia e a virada de ano — sai de
 * `mesReferencia`, que é onde ela mora para todas as telas. A versão anterior
 * refazia tudo à mão com `new Date(ano, mes + 1, 0)`.
 */
function periodoDoMes(mes: MesRef) {
  return {
    inicio: primeiroDiaDoMes(mes),
    fim:    ultimoDiaDoMes(mes),
    label:  rotuloDoMes(mes),
  };
}



// ─── Componente principal ─────────────────────────────────────────────────

export default function PainelLider() {
  const { perfil } = useAuth();
  const { empresa } = useEmpresa();
  const { temPermissao } = useCargoPermissoes();
  /*
   * Segunda ponta solta da fase 2: esta linha ainda lia a chave GLOBAL
   * `ver_todos_setores` para recortar a consulta do Acompanhamento, enquanto a
   * régua de filtros da mesma tela já usava `painel_lider_escopo_*`. Uma aba
   * com duas fontes de alcance é exatamente o que o §2 do pedido proíbe.
   *
   * A troca é comprovadamente inerte: nas duas empresas,
   * `painel_lider_escopo_todos_setores` e `ver_todos_setores` valem o mesmo em
   * todos os dezesseis cargos — a derivação da fase 2 saiu dessa chave.
   */
  const verTodosSetores = escopoEfetivo('painel_lider', temPermissao) === 'todos_setores';
  const tenant = useTenant();
  const isPP = tenant.isPaguePlay;
  // Item 4 (BookPlay): a coluna "Recebido" do painel passa a espelhar o valor do
  // relatório analítico (o mesmo que aparece na lista de operadores do Analítico),
  // não a soma dos acordos pagos tabulados.
  const isBookplay = tenant.slug === 'bookplay';
  // As abas Desempenho Equipes / Quartis / Gráfico moram no Painel Líder nos dois
  // tenants. Fonte: PaguePlay = analítico (Gráfico = diário); BookPlay = analítico.
  const mostrarAbasAnaliticas = isPP || isBookplay;

  /*
   * As quatro abas internas, cada uma com permissão própria.
   *
   * Nenhuma era escondida antes, então todas nasceram ligadas para quem tem o
   * Painel Líder — ninguém perdeu conteúdo nesta entrega. A partir daqui dá
   * para desligar uma sem mexer nas outras, que era o pedido.
   */
  const abasInternas = useMemo(() => ([
    { key: 'desempenho', label: 'Desempenho Equipes',  Icon: BarChart3,   permissao: 'painel_lider_sub_desempenho_equipes' },
    { key: 'quartis',    label: 'Quartis',             Icon: TrendingUp,  permissao: 'painel_lider_sub_quartis' },
    { key: 'grafico',    label: 'Gráfico recebimento', Icon: LineChart,   permissao: 'painel_lider_sub_grafico_recebimento' },
    // A agenda dos acordos por vencimento, pessoa a pessoa (23/11/2026).
    { key: 'agendados',  label: 'Agendados',           Icon: CalendarClock, permissao: 'painel_lider_sub_agendados' },
    // Plantão das Elites do Receptivo. A chave é só da BookPlay e nasce só no
    // cargo Elite; a gerência do Receptivo a recebe por exceção na pessoa.
    { key: 'elite',      label: 'Plantão Elite',       Icon: Clock,       permissao: 'painel_lider_sub_elite' },
    // Correção TEMPORÁRIA do relatório do ERP. Fica por último de propósito:
    // é conserto, não rotina, e não devia disputar a atenção com as quatro
    // abas que a liderança abre todo dia.
    { key: 'ajuste',     label: 'Ajuste de recebimento', Icon: SlidersHorizontal, permissao: 'painel_lider_sub_ajuste_recebimento' },
  ] as const).filter(a => temPermissao(a.permissao)), [temPermissao]);

  /*
   * «Fico preso ao meu setor nesta aba?»
   *
   * O Painel Líder tem dois níveis e só dois: `setor` e `todos_setores`. Estar
   * preso ao próprio setor é ter o primeiro sem o segundo — e é a única coisa
   * que `isAdmin`/`isLiderOuSimilar` decidiam aqui.
   *
   * Eram `isPerfilAdmin(cargo) || cargo === 'diretoria'` e `isPerfilLider(cargo)
   * && !isAdmin`, ao lado de `verTodosSetores`, que já vinha do painel. Duas
   * autoridades no mesmo arquivo: dar `painel_lider_escopo_todos_setores` a um
   * líder ampliava metade da tela e a outra metade continuava travada no setor
   * dele.
   */
  const soMeuSetor = niveisLiberados('painel_lider', temPermissao).includes('setor')
    && !verTodosSetores;

  /*
   * O mês do sistema inteiro (`MesProvider`): escolher agosto aqui vale no
   * Dashboard, nos Acordos e no Analítico, e sobrevive à troca de página.
   */
  const { mes: mesRef, setMes: setMesRef } = useMesGlobal();
  const periodo = useMemo(() => periodoDoMes(mesRef), [mesRef]);
  const noMesAtual = ehMesAtualRef(mesRef);

  const [operadores, setOperadores] = useState<Perfil[]>([]);
  /*
   * Liderança do escopo — só para o Ajuste de recebimento.
   *
   * Ela fica FORA de `operadores` de propósito: essa lista é a base do
   * ranking, dos quartis, do gráfico e do Desempenho Equipes, e um líder
   * dentro dela apareceria disputando quartil com o próprio time. Aqui a
   * pergunta é outra — «quem pode receber um lançamento manual» — e um valor
   * por fora no nome do líder ou do gerente é lançamento legítimo.
   */
  const [liderancaAjuste, setLiderancaAjuste] = useState<Perfil[]>([]);
  const [loading, setLoading]       = useState(true);
  const [erro, setErro]             = useState<string | null>(null);

  // ── Abas do painel (PP): Desempenho Equipes / Quartis / Gráfico ───────────
  // Alimentadas pelo relatório de RECEBIMENTO DIÁRIO (diario_recebimentos):
  // soma-se o mês inteiro (dia_referencia). Antes moravam no Analítico e
  // liam o relatório analítico — na PaguePlay a fonte agora é o diário.
  /*
   * O modelo novo do painel (06/11/2026) é o padrão para todos. A versão
   * anterior segue a um clique («Versão anterior»): é nela que se troca a foto
   * do setor, que o modelo novo ainda não tem.
   */
  const [visualNovo, setVisualNovo] = useState<boolean>(true);
  const [abaAtiva, setAbaAtiva] = useState<AbaPainel>('desempenho');
  // Abas já visitadas ficam MONTADAS (escondidas com CSS): trocar de aba não
  // remonta o componente nem refaz os fetches internos (metas, líderes, etc.)
  const [abasVisitadas, setAbasVisitadas] = useState<Set<AbaPainel>>(() => new Set(['desempenho']));
  const mudarAba = useCallback((k: AbaPainel) => {
    setAbaAtiva(k);
    setAbasVisitadas(prev => (prev.has(k) ? prev : new Set(prev).add(k)));
  }, []);

  /*
   * A aba que a tela realmente mostra.
   *
   * `abaAtiva` nasce numa aba fixa, e desligar a permissão dela pela régua
   * deixaria essa aba no ar como tela de entrada — permissão que esconde o
   * caminho e serve o destino não é permissão. Por isso o conteúdo pergunta
   * por `abaVisivel`, que cai na primeira aba LIBERADA.
   */
  const abaVisivel = abasInternas.some(a => a.key === abaAtiva)
    ? abaAtiva
    : (abasInternas[0]?.key ?? null);

  // Monitoramento de uso: a URL não muda ao trocar de aba aqui, então sem isto
  // "quais líderes abrem o Desempenho Equipes" ficaria sem resposta — as quatro
  // abas apareceriam somadas como um único `/lider`.
  // Aceita `null` — nenhuma aba liberada é um fato a registrar, e não uma aba
  // inventada que sujaria a contagem.
  useSubAbaUso(abaVisivel);
  const mesStr = mesRef;
  // O setor de quem olha NO MÊS: no mês fechado, o do retrato — quem mudou de
  // setor vê o mês onde estava (decisão do Cleber, 31/10/2026).
  const setorNoMes = useLugarNoMes(mesStr).setorId;

  // ── Recorte das abas analíticas: setor + equipe, um só para as três ────────
  //
  // Antes cada aba resolvia sozinha, e as três discordavam: Quartis tinha
  // seletor próprio com lista de cargo escrita à mão (e a opção "Todos os
  // setores" voltava para um setor só), Desempenho e Gráfico não tinham nenhum, e
  // este arquivo passava `null` que os filhos completavam com `perfil.setor_id`.
  // Agora quem decide é `resolverEscopoPainel`, e o valor desce pronto.
  //
  // Desde 17/09/2026 os dois filtros são de MARCAÇÃO MÚLTIPLA: lista vazia é
  // "todos", e marcar três setores mostra exatamente esses três. O caso de um
  // continua sendo o de sempre — é o conjunto de tamanho 1.
  const [filtroSetores, setFiltroSetores] = useState<string[]>([]);
  const [filtroEquipes, setFiltroEquipes] = useState<string[]>([]);
  const [setoresLista, setSetoresLista]   = useState<{ id: string; nome: string; ativo?: boolean | null; tipo?: string | null }[]>([]);
  /** O seletor oferece só os setores que entram em filtro NO MÊS OLHADO
   *  (`lib/setoresDosFiltros`); `setoresLista` inteira continua sendo o mapa
   *  de nomes. */
  const setoresDoFiltro = useMemo(
    () => setoresDosFiltros(setoresLista, { mes: mesStr }), [setoresLista, mesStr]);

  // Mexer nos setores descarta as equipes marcadas antes: elas podem ser de um
  // setor que saiu do recorte, e o cruzamento devolveria lista vazia parecendo
  // "não há ninguém". `resolverEscopoPainel` já ignora a equipe órfã; limpar o
  // estado evita que o seletor continue exibindo um nome que não vale mais.
  const mudarFiltroSetores = useCallback((ids: string[]) => {
    setFiltroSetores(ids);
    setFiltroEquipes([]);
  }, []);

  const [equipesInfo, setEquipesInfo] = useState<{
    equipes: EquipeAnalitico[];
    operadorEquipeMap: Record<string, OperadorEquipeInfo>;
    equipesExtrasPorOperador: Record<string, string[]>;
  } | null>(null);

  /*
   * Divisão travada (02/12/2026): líder e elite de setor com divisão — o
   * Receptivo «0800» / «A Vencer» — só veem as equipes da divisão deles, em
   * todas as abas. A gerência segue com o setor e o atalho de divisão.
   */
  const { travada: divisaoTravada } = useDivisaoTravada();
  const divisaoDoPainel = divisaoTravada && setorNoMes === divisaoTravada.setorId ? divisaoTravada : null;

  const escopoAbas = useMemo(() => resolverEscopoPainel({
    cargo:           perfil?.perfil,
    temPermissao,
    setorDoPerfil:   setorNoMes,
    setoresEscolhidos: filtroSetores,
    equipesEscolhidas: filtroEquipes,
    equipes:           equipesInfo?.equipes ?? [],
    equipesPermitidas: divisaoDoPainel?.equipes ?? null,
  }), [perfil?.perfil, setorNoMes, temPermissao, filtroSetores, filtroEquipes, equipesInfo?.equipes,
      divisaoDoPainel]);

  /** Setores em foco. Lista vazia = todos. É este valor que as abas recebem. */
  const setoresAbas = escopoAbas.setorIds;

  // Divisões do setor em foco (05/11/2026): só com UM setor no recorte.
  const { divisoes: todasDivisoes } = useDivisoes();
  // Quem está travado na divisão não ganha o atalho: não há outra para escolher.
  const divisoesDoFiltro = useMemo(
    () => (divisaoDoPainel ? [] : divisoesDoSetor(todasDivisoes, setoresAbas.length === 1 ? setoresAbas[0] : null)),
    [todasDivisoes, setoresAbas, divisaoDoPainel],
  );

  /**
   * As pessoas que o seletor do Ajuste de recebimento oferece.
   *
   * Sai da MESMA lista de operadores que o Acompanhamento já carregou — a RLS
   * define quem cabe ali, e reaproveitá-la evita uma consulta a mais e evita
   * que a aba de ajuste enxergue alguém que o resto do painel não enxerga.
   *
   * Setor e equipe vêm do mapa de equipes quando ele já chegou, com o cadastro
   * do perfil como reserva: o ajuste carimba os dois na linha, e um carimbo
   * vazio tiraria o valor da soma do setor.
   */
  const operadoresParaAjuste = useMemo(
    () => {
      // Operadores + liderança do escopo, sem repetir quem já veio nas duas
      // listas (um `elite` que também lidera equipe, por exemplo).
      const vistos = new Set<string>();
      return [...operadores, ...liderancaAjuste]
        .filter(o => (vistos.has(o.id) ? false : (vistos.add(o.id), true)))
        // Divisão travada: só lança para quem é da divisão.
        .filter(o => !divisaoDoPainel || divisaoDoPainel.pessoas.has(o.id))
        .map(o => ({
          id: o.id,
          nome: o.nome ?? o.email ?? 'Sem nome',
          setorId:  equipesInfo?.operadorEquipeMap[o.id]?.setor_id ?? o.setor_id ?? null,
          equipeId: equipesInfo?.operadorEquipeMap[o.id]?.equipe_id ?? null,
        }))
        .sort((a, b) => a.nome.localeCompare(b.nome));
    },
    [operadores, liderancaAjuste, equipesInfo, divisaoDoPainel],
  );
  /*
   * Equipes e setores que o Ajuste de recebimento oferece (26/10/2026): os do
   * recorte do painel. Quem lança para a equipe conta na equipe e no setor;
   * para o setor, só no setor. A RLS repete o alcance.
   */
  const equipesParaAjuste = useMemo(
    () => (equipesInfo?.equipes ?? [])
      .filter(e => !setoresAbas.length || (e.setor_id != null && setoresAbas.includes(e.setor_id)))
      .filter(e => !divisaoDoPainel || divisaoDoPainel.equipes.has(e.id))
      .map(e => ({ id: e.id, nome: e.nome, setorId: e.setor_id }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [equipesInfo, setoresAbas, divisaoDoPainel],
  );
  const setoresParaAjuste = useMemo(
    () => setoresDoFiltro
      .filter(s => (setoresAbas.length ? setoresAbas.includes(s.id) : (escopoAbas.podeFiltrarSetor || s.id === setorNoMes)))
      .map(s => ({ id: s.id, nome: s.nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [setoresDoFiltro, setoresAbas, escopoAbas.podeFiltrarSetor, setorNoMes],
  );
  const nomeSetorTravado = useMemo(() => {
    if (escopoAbas.podeFiltrarSetor || !escopoAbas.setorUnico) return null;
    const nome = setoresLista.find(s => s.id === escopoAbas.setorUnico)?.nome ?? null;
    return divisaoDoPainel ? rotuloDaDivisao(divisaoDoPainel, nome) : nome;
  }, [escopoAbas.podeFiltrarSetor, escopoAbas.setorUnico, setoresLista, divisaoDoPainel]);

  /**
   * O recorte em palavras, para o cabeçalho do gráfico.
   *
   * O gráfico buscava o nome do setor sozinho e dizia "Todos os setores" quando
   * não havia setor — o que passou a mentir com filtro só de equipe, caso de quem
   * enxerga a empresa toda.
   */
  const rotuloDoEscopo = useMemo(() => {
    const nomes = (ids: readonly string[], acha: (id: string) => string | null) => {
      if (ids.length === 0) return null;
      // Até dois nomes cabem no cabeçalho e dizem mais que a contagem; de três
      // em diante o título ficaria mais longo que o próprio gráfico.
      if (ids.length > 2) return null;
      const lista = ids.map(acha).filter(Boolean) as string[];
      return lista.length ? lista.join(' + ') : null;
    };
    const nomeSetor = nomes(setoresAbas, id => setoresLista.find(s => s.id === id)?.nome ?? null)
      ?? (setoresAbas.length > 2 ? `${setoresAbas.length} setores` : null);
    const nomeEquipe = nomes(escopoAbas.equipeIds,
      id => escopoAbas.equipesDisponiveis.find(e => e.id === id)?.nome ?? null);
    const partes = [
      nomeSetor,
      nomeEquipe
        ? `Equipe${escopoAbas.equipeIds.length > 1 ? 's' : ''} ${nomeEquipe}`
        : (escopoAbas.equipeIds.length > 2 ? `${escopoAbas.equipeIds.length} equipes` : null),
    ].filter(Boolean);
    return partes.length ? partes.join(' · ') : null;
  }, [setoresAbas, setoresLista, escopoAbas.equipeIds, escopoAbas.equipesDisponiveis]);
  // Abas Desempenho Equipes / Quartis (e Gráfico na BookPlay) são alimentadas
  // pelo relatório ANALÍTICO nos dois tenants: resumos por operador + órfãos +
  // total do relatório por setor + setores alternativos. (PP: Gráfico = diário.)
  const [analiticoResumos, setAnaliticoResumos] = useState<ResumoOperadorAnalitico[]>([]);
  const [analiticoOrfaos,  setAnaliticoOrfaos]  = useState<Record<string, { total: number; qtd: number }>>({});
  // BookPlay: o que fica na equipe de origem de quem mudou de setor no mês.
  const [creditosDeOrigem, setCreditosDeOrigem] = useState<CreditoDeOrigem[]>([]);
  const [analiticoTotalPorSetor, setAnaliticoTotalPorSetor] = useState<Record<string, { total: number; ho: number; qtd: number }>>({});
  const [analiticoSetoresAlt, setAnaliticoSetoresAlt] = useState<Set<string>>(new Set());
  // Origens fora do acumulado (migration 20260812e). Guardadas em estado porque
  // o GRÁFICO também precisa delas — ele mostra o mesmo dinheiro do card, por dia.
  const [analiticoExclusoes, setAnaliticoExclusoes] = useState<Record<string, Set<OrigemKey>>>({});
  const [loadingAnalitico, setLoadingAnalitico] = useState(false);
  const [resumoDiario, setResumoDiario]   = useState<ResumoMensalDiario | null>(null);
  /** Relatório 945 de pagamento do setor Cofen, por dia — o do Painel Diretoria. */
  const [pagamento945, setPagamento945]   = useState<PagamentoSetor | null>(null);
  /** Gráfico pelo 945 da diretoria: setor Cofen inteiro em tela (19/11/2026). */
  const graficoDo945 = graficoPeloPagamento(pagamento945, setoresAbas, escopoAbas.equipeIds);
  const [loadingDiario, setLoadingDiario] = useState(false);
  // Incrementado pelo botão de recarregar do cabeçalho — força nova busca
  const [diarioReloadKey, setDiarioReloadKey] = useState(0);
  // Sobe quando o analítico muda no banco (sinal `analitico`: o 59 de hora em
  // hora, ou um 58 importado). Antes o painel só relia no botão acima, e quem o
  // deixava aberto via o número de horas atrás enquanto o Dashboard, que ouve o
  // mesmo sinal, já mostrava o novo (13/10/2026).
  const [analiticoVersao, setAnaliticoVersao] = useState(0);
  // Qual carga foi a última com esqueleto. A releitura pelo sinal é silenciosa:
  // o número troca no lugar, sem a tela piscar de hora em hora.
  const ultimaCargaAnalitico = useRef<string | null>(null);

  // A composição DEPENDE do mês, e recarrega ao trocá-lo.
  //
  // Antes carregava uma vez só, lendo as equipes de hoje: ao filtrar o mês
  // passado, o operador aparecia na equipe para a qual foi movido depois, e
  // quem entrou de férias esta semana sumia do ranking de um mês que trabalhou
  // inteiro. Agora mês fechado lê o retrato congelado (migration 20260803c).
  useEffect(() => {
    if (!mostrarAbasAnaliticas || !empresa?.id) return;
    let cancel = false;
    void buscarEquipesComOperadores(empresa.id, mesStr).then(eqs => {
      if (!cancel) setEquipesInfo(eqs);
    });
    return () => { cancel = true; };
  }, [mostrarAbasAnaliticas, empresa?.id, mesStr]);

  // Resumo mensal do diário: pré-carrega no mount (e ao trocar o mês) — quando
  // o usuário clica numa das abas, os dados já estão prontos. Antes a busca só
  // começava no clique e refazia tudo a cada visita.
  useEffect(() => {
    if (!isPP || !empresa?.id) return;
    let cancel = false;
    setLoadingDiario(true);
    // O gráfico da regra Cofen lê o diário; o ajuste de recebimento (que não
    // está no diário) vem junto, cada um no dia em que foi lançado — a mesma
    // composição de `carregarGraficoEquipe` no celular.
    // O 945 do setor Cofen vem junto: com o setor inteiro em tela, o gráfico
    // lê ele em vez do diário (ver `graficoPeloPagamento`).
    void Promise.all([
      buscarResumoMensalDiario(empresa.id, mesStr),
      buscarAjustesComoLinhasDia(empresa.id, mesStr),
      carregarPagamentoSetorPorDia(empresa.id, mesStr).catch((): PagamentoSetor | null => null),
    ]).then(([res, ajustes, pagamento]) => {
      if (cancel) return;
      setResumoDiario({ ...res, linhasDia: [...res.linhasDia, ...ajustes] });
      setPagamento945(pagamento);
      setLoadingDiario(false);
    });
    return () => { cancel = true; };
  }, [isPP, empresa?.id, mesStr, diarioReloadKey]);

  // Resumos do analítico (Desempenho / Quartis / Gráfico-BookPlay / coluna
  // "Recebido" da BookPlay) + órfãos + total do relatório por setor + setores
  // alternativos. Roda nos dois tenants.
  useEffect(() => {
    if (!mostrarAbasAnaliticas || !empresa?.id) {
      setAnaliticoResumos([]); setAnaliticoOrfaos({}); setCreditosDeOrigem([]);
      setAnaliticoTotalPorSetor({}); setAnaliticoSetoresAlt(new Set());
      return;
    }
    let cancel = false;
    // Mesmo mês, mesma empresa e sem clique em recarregar = veio do sinal.
    const carga = `${empresa.id}|${mesStr}|${diarioReloadKey}`;
    if (ultimaCargaAnalitico.current !== carga) setLoadingAnalitico(true);
    ultimaCargaAnalitico.current = carga;
    // As exclusões entram no `buscarTotalPorSetor`, senão este painel mostraria
    // o setor com as origens que a aba Analítico já tirou do acumulado.
    void buscarExclusoesSetor(empresa.id, mesStr).then(({ porSetor: exclusoes }) => {
      if (!cancel) setAnaliticoExclusoes(exclusoes);
      return Promise.all([
        buscarResumoOperadoresAnalitico(empresa.id, mesStr),
        buscarTotalOrfaosPorSetor(empresa.id, mesStr),
        buscarCreditosDeOrigem(empresa.id, mesStr),
        buscarTotalPorSetor(empresa.id, mesStr, exclusoes),
        // `nome` entrou junto: o seletor de setor do cabeçalho precisa dele, e
        // uma segunda query para a mesma tabela no mesmo efeito seria desperdício.
        supabase.from('setores').select('id, nome, alternativo, ativo, tipo').eq('empresa_id', empresa.id),
        // Mês fechado: a chave «alternativo» DAQUELE mês (01/10/2026).
        buscarAlternativosDoRetrato(empresa.id, mesStr),
      ]);
    }).then(([{ data }, orfaos, creditos, totSetor, setoresRes, altDoMes]) => {
      if (cancel) return;
      setAnaliticoResumos(data);
      setAnaliticoOrfaos(orfaos);
      setCreditosDeOrigem(creditos);
      setAnaliticoTotalPorSetor(totSetor);
      const alt = new Set<string>();
      const lista: { id: string; nome: string; ativo: boolean; tipo: string | null }[] = [];
      if (!setoresRes.error) {
        for (const s of (setoresRes.data as unknown as { id: string; nome: string; alternativo: boolean | null; ativo: boolean; tipo: string | null }[] | null) ?? []) {
          if (altDoMes?.get(s.id) ?? s.alternativo) alt.add(s.id);
          lista.push({ id: s.id, nome: s.nome, ativo: s.ativo, tipo: s.tipo });
        }
      }
      // Mesma ordem que o admin arrastou na aba Setores — o seletor e os grupos
      // de cards precisam concordar, senão o filtro lista numa ordem e a tela
      // renderiza em outra.
      setSetoresLista(aplicarOrdemSetores(lista, empresa.id));
      setAnaliticoSetoresAlt(alt);
      setLoadingAnalitico(false);

      // Mês fechado: o seletor mostra o NOME daquele mês, igual ao card.
      // Sem isto o filtro dizia "Marília Digital" e o card dizia "Amauri
      // Digital" — o mesmo setor com dois nomes na mesma tela.
      if (!ehMesAtualRef(mesStr)) {
        void buscarSetoresDoRetrato(empresa.id, mesStr).then(doMes => {
          if (cancel || !doMes) return;
          setSetoresLista(aplicarOrdemSetores(
            lista.map(s => ({ ...s, nome: doMes[s.id] ?? s.nome })), empresa.id,
          ));
        });
      }
    });
    return () => { cancel = true; };
  }, [mostrarAbasAnaliticas, empresa?.id, mesStr, diarioReloadKey, analiticoVersao]);

  // O analítico mudou no banco → relê os resumos. Mesmo sinal, mesmo debounce e
  // mesmo piso para «só UPDATE» do `useAnaliticoDashboard`: a importação manda
  // vários avisos seguidos, e tabulação (UPDATE) não muda o recebido.
  useEffect(() => {
    if (!mostrarAbasAnaliticas || !empresa?.id) return;
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const reler = () => setAnaliticoVersao(v => v + 1);
    const cancelar = assinarSinal('analitico', empresa.id, {
      onMudou: () => {
        if (debounce) clearTimeout(debounce);
        debounce = setTimeout(() => { debounce = null; reler(); }, 1_500);
      },
      onReconectado: reler,
    }, { minimoSoUpdateMs: 5 * 60_000 });
    return () => {
      if (debounce) clearTimeout(debounce);
      cancelar();
    };
  }, [mostrarAbasAnaliticas, empresa?.id]);

  /**
   * A regra do gráfico é a MESMA do card Total recebido.
   *
   * O gráfico tinha regra própria — somava sempre por operador/clone, mesmo em
   * setor normal, que soma pelo carimbo do relatório. Em agosto/2026 isso dava
   * R$ 144.380,95 no card do Play 5 e R$ 142.447,74 no gráfico, sem nada na
   * tela explicando a diferença. Agora os dois passam por `linhaNoEscopo`, e a
   * origem desmarcada some dos dois juntos.
   */
  const escopoDoGrafico = useMemo(() => {
    if (!equipesInfo) return null;
    const fontes = {
      setoresAlternativos:      analiticoSetoresAlt,
      operadorEquipeMap:        equipesInfo.operadorEquipeMap,
      equipesExtrasPorOperador: equipesInfo.equipesExtrasPorOperador,
      setorDaEquipe:            mapaSetorDaEquipe(equipesInfo.equipes),
    };

    // Filtro de EQUIPE manda sobre o de setor: é o recorte mais estreito, e a
    // equipe já pertence a um setor. `linhaNoEscopo` no ramo 'equipe' deixa a
    // linha órfã de fora de propósito — ela tem setor, não tem equipe.
    //
    // Com várias equipes marcadas os operadores entram num conjunto só: quem
    // está em duas delas conta uma vez, que é o que o `Set` garante.
    if (escopoAbas.equipeIds.length) {
      const operadores = new Set<string>();
      for (const eq of escopoAbas.equipeIds) {
        for (const id of operadoresDaEquipe(eq, fontes)) operadores.add(id);
      }
      return { tipo: 'equipe' as const, operadores };
    }

    // Sem setor em foco o gráfico soma a empresa: é o mesmo total do relatório,
    // e `linhaNoEscopo` no ramo 'empresa' aceita tudo, inclusive as órfãs.
    // Antes esta função devolvia `null` aqui, e o gráfico caía numa regra
    // própria — a que divergia do card em R$ 1.933,21.
    if (setoresAbas.length === 0) return ESCOPO_EMPRESA;

    // Vários setores marcados viram a UNIÃO dos escopos deles: cada um mantém a
    // regra que é dele (carimbo no normal, soma dos usuários no alternativo, as
    // origens que cada um tirou do acumulado), e a linha entra uma vez só.
    return escopoUniao(setoresAbas.map(sid => escopoDeSetor({
      setorId:     sid,
      alternativo: setorSomaPorUsuarios({
        isPaguePlay: isPP,
        alternativo: analiticoSetoresAlt.has(sid),
      }),
      operadores:  operadoresDoSetor(sid, fontes),
      // As linhas do analítico sempre trazem o carimbo desde a 20260802a; na
      // PaguePlay ele nem é usado (cai no ramo alternativo acima).
      temCarimbo:  true,
      origensExcluidas: analiticoExclusoes[sid],
      setorDoOperador:  id => equipesInfo.operadorEquipeMap[id]?.setor_id ?? null,
    })));
  }, [setoresAbas, escopoAbas.equipeIds, equipesInfo, analiticoSetoresAlt, analiticoExclusoes, isPP]);

  /** A composição do mês na forma que a aba Agendados pede (`setoresDoOperador`). */
  const fontesAgendados = useMemo(() => (equipesInfo ? {
    operadorEquipeMap:        equipesInfo.operadorEquipeMap,
    equipesExtrasPorOperador: equipesInfo.equipesExtrasPorOperador,
    setorDaEquipe:            mapaSetorDaEquipe(equipesInfo.equipes),
  } : null), [equipesInfo]);

  /*
   * Os carregadores abaixo leem do perfil só a identidade e o setor. Em
   * primitivos, e não o objeto: o `useAuth` recria `perfil` a cada releitura
   * da sessão com os mesmos valores, e depender do objeto refaria a carga
   * inteira do painel sem nada ter mudado. As dependências já eram por campo;
   * o corpo é que lia `perfil` inteiro, e o lint acusava a diferença.
   */
  const perfilId      = perfil?.id;
  const perfilSetorId = perfil?.setor_id;

  // ── Carregar operadores (não depende do mês) ──────────────────────────────
  const carregarOperadores = useCallback(async (): Promise<Perfil[]> => {
    if (!perfilId || !empresa?.id) return [];
    const escopoSetorId = soMeuSetor && perfilSetorId ? perfilSetorId : null;

    // BookPlay: um setor pode ser formado SÓ por operadores CLONADOS (setor de
    // origem diferente). O filtro por setor_id os deixaria de fora e o painel
    // ficaria zerado. Inclui também os clonados em equipes do setor do líder.
    let cloneIds: string[] = [];
    if (escopoSetorId && isBookplay) {
      const { data: eqs } = await supabase
        .from('equipes').select('id').eq('empresa_id', empresa.id).eq('setor_id', escopoSetorId);
      const eqIds = ((eqs as { id: string }[]) ?? []).map(e => e.id);
      if (eqIds.length) {
        const { data: cl } = await supabase
          .from('equipe_operadores_clones').select('operador_id')
          .eq('empresa_id', empresa.id).in('equipe_id', eqIds);
        cloneIds = [...new Set(((cl as { operador_id: string }[]) ?? []).map(c => c.operador_id))];
      }
    }

    let q = supabase
      .from('perfis')
      .select('*, setores!perfis_setor_id_fkey(id, nome)')
      .eq('empresa_id', empresa.id)
      // Mesma lista do Pix, dos quartis e do ranking — ver
      // `PERFIS_QUE_CONTAM_NO_RECEBIMENTO`.
      .in('perfil', [...PERFIS_QUE_CONTAM_NO_RECEBIMENTO])
      .eq('ativo', true);
    if (escopoSetorId) {
      q = cloneIds.length
        ? q.or(`setor_id.eq.${escopoSetorId},id.in.(${cloneIds.join(',')})`)
        : q.eq('setor_id', escopoSetorId);
    }
    const { data, error } = await q.order('nome');
    if (error) throw new Error(`Operadores: ${error.message}`);
    return (data as Perfil[]) ?? [];
  }, [perfilId, perfilSetorId, empresa?.id, isBookplay, soMeuSetor]);

  /**
   * Líderes e gerentes do escopo, para o Ajuste de recebimento.
   *
   * O mesmo recorte de setor de `carregarOperadores` — sem os clones, que são
   * um arranjo de operador. Falha aqui não derruba o painel: o ajuste continua
   * oferecendo os operadores, que é o caso comum.
   */
  const carregarLiderancaAjuste = useCallback(async (): Promise<Perfil[]> => {
    if (!perfilId || !empresa?.id) return [];
    let q = supabase
      .from('perfis')
      .select('*, setores!perfis_setor_id_fkey(id, nome)')
      .eq('empresa_id', empresa.id)
      .in('perfil', [...PERFIS_LIDERANCA_AJUSTE])
      .eq('ativo', true);
    if (soMeuSetor && perfilSetorId) q = q.eq('setor_id', perfilSetorId);
    const { data, error } = await q.order('nome');
    if (error) {
      console.warn('[PainelLider] liderança para o ajuste:', error.message);
      return [];
    }
    return (data as Perfil[]) ?? [];
  }, [perfilId, perfilSetorId, empresa?.id, soMeuSetor]);

  // ── Carregar acordos do mês para os operadores ────────────────────────────
  // ── Orquestra a carga (operadores) ────────────────────────────────────────
  const carregarTudo = useCallback(async () => {
    if (!perfilId || !empresa?.id) return;
    setLoading(true);
    setErro(null);
    try {
      const [ops, lids] = await Promise.all([
        carregarOperadores(),
        carregarLiderancaAjuste(),
      ]);
      setOperadores(ops);
      setLiderancaAjuste(lids);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  }, [perfilId, empresa?.id, carregarOperadores, carregarLiderancaAjuste]);

  useEffect(() => { void carregarTudo(); }, [carregarTudo]);

  const irMes = (delta: number) => setMesRef(deslocarMes(mesRef, delta));

  // ── Guard ──────────────────────────────────────────────────────────────────
  if (!perfil || !empresa?.id) return null;

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto space-y-5">

      {/* ── Modelo novo (06/11/2026) ──────────────────────────────────────── */}
      {visualNovo && (
        <header className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Painel do Líder
                <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium text-success">
                  <span className="relative flex w-1.5 h-1.5">
                    <span className="absolute inset-0 rounded-full bg-success motion-safe:animate-ping opacity-60" />
                    <span className="relative w-1.5 h-1.5 rounded-full bg-success" />
                  </span>
                  ao vivo
                </span>
              </p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight truncate">
                {rotuloDoEscopo ?? nomeSetorTravado ?? 'Todos os setores'}
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {periodo.label} · {operadores.length} pessoa{operadores.length !== 1 ? 's' : ''} no alcance
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 rounded-full border border-border bg-card px-1.5 py-1 shadow-sm">
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => irMes(-1)} title="Mês anterior">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-sm font-semibold min-w-[118px] text-center">{periodo.label}</span>
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => irMes(1)} title="Próximo mês">
                  <ChevronRight className="w-4 h-4" />
                </Button>
                {!noMesAtual && (
                  <Button variant="ghost" size="sm" className="h-8 rounded-full text-xs px-3 text-primary"
                    onClick={() => setMesRef(mesAtual())}>
                    Mês atual
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full"
                  onClick={() => { void carregarTudo(); if (mostrarAbasAnaliticas) setDiarioReloadKey(k => k + 1); }}
                  disabled={loading} title="Recarregar">
                  <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
                </Button>
              </div>
              <Button variant="outline" size="sm" className="h-9 rounded-full text-xs" onClick={() => setVisualNovo(false)}
                title="Abre a versão anterior do Painel do Líder (é nela que se troca a foto do setor)">
                Versão anterior
              </Button>
            </div>
          </div>

          {mostrarAbasAnaliticas && (
            <nav className="flex items-center gap-1 overflow-x-auto rounded-full bg-muted/70 p-1 w-fit max-w-full">
              {abasInternas.map(({ key, label, Icon }) => (
                <button key={key} type="button" onClick={() => mudarAba(key)}
                  aria-current={abaVisivel === key ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    abaVisivel === key
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="w-3.5 h-3.5" /> {key === 'desempenho' ? 'Visão do setor' : label}
                </button>
              ))}
            </nav>
          )}
        </header>
      )}

      {!visualNovo && (<>
      {/* ── Cabeçalho + navegador de mês ─────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 shrink-0">
            <Users className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              Painel do Líder
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
                <Radio className="w-3 h-3" /> ao vivo
              </span>
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {operadores.length} operador{operadores.length !== 1 ? 'es' : ''} no alcance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-card border border-border rounded-xl px-2 py-1.5">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => irMes(-1)} title="Mês anterior">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="flex items-center gap-1.5 text-sm font-semibold min-w-[130px] justify-center">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
            {periodo.label}
          </span>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => irMes(1)} title="Próximo mês">
            <ChevronRight className="w-4 h-4" />
          </Button>
          {!noMesAtual && (
            <Button variant="ghost" size="sm" className="h-7 text-xs px-2 text-primary"
              onClick={() => setMesRef(mesAtual())}>
              Hoje
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => { void carregarTudo(); if (mostrarAbasAnaliticas) setDiarioReloadKey(k => k + 1); }}
            disabled={loading} title="Recarregar">
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs px-2" onClick={() => setVisualNovo(true)}
            title="Volta para o modelo novo do Painel do Líder">
            Ver modelo novo
          </Button>
        </div>
      </div>

      {/* ── Abas: acompanhamento × desempenho × quartis × gráfico ───────── */}
      {mostrarAbasAnaliticas && (
        <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
          {abasInternas.map(({ key, label, Icon }) => (
            <button key={key} onClick={() => mudarAba(key)}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px whitespace-nowrap',
                abaVisivel === key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border',
              )}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      )}
      </>)}

      {/* Recorte de setor/equipe: um só, valendo para as três abas analíticas.
          Fica fora do conteúdo das abas de propósito — trocar de aba não deve
          trocar o recorte, que era o efeito de cada aba ter o seu. */}
      {/* O Plantão Elite tem dupla e data próprias: o recorte não vale para ele. */}
      {mostrarAbasAnaliticas && abaVisivel !== 'elite' && (
        <FiltrosEscopo
          escopo={escopoAbas}
          setores={setoresDoFiltro}
          onSetores={mudarFiltroSetores}
          onEquipes={setFiltroEquipes}
          nomeSetorTravado={nomeSetorTravado}
          divisoes={divisoesDoFiltro}
        />
      )}

      {erro && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive flex items-center justify-between">
          <span>{erro}</span>
          <Button size="sm" variant="link" className="text-destructive h-auto p-0" onClick={() => void carregarTudo()}>
            Tentar novamente
          </Button>
        </div>
      )}

      {/* Abas do diário ficam montadas após a 1ª visita (hidden via CSS):
          trocar de aba é instantâneo — nada é refeito, só reexibido. */}

      {/* ── Aba: Desempenho Equipes (relatório analítico, os dois tenants) ── */}
      {/* PaguePlay: só o card do setor usa o acumulado mensal da conciliação. */}
      {/* BookPlay: card do setor = total do relatório carimbado por setor_id.  */}
      {mostrarAbasAnaliticas && (abasVisitadas.has('desempenho') || abaVisivel === 'desempenho') && (
        <div className={cn(abaVisivel !== 'desempenho' && 'hidden')}>
          <DesempenhoEquipes
            empresaId={empresa.id}
            mes={mesStr}
            setorIds={setoresAbas}
            equipeIds={escopoAbas.equipeIds}
            equipes={equipesInfo?.equipes ?? []}
            resumos={analiticoResumos}
            operadorEquipeMap={equipesInfo?.operadorEquipeMap ?? {}}
            equipesExtrasPorOperador={equipesInfo?.equipesExtrasPorOperador ?? {}}
            orfaosPorSetor={analiticoOrfaos}
            creditosDeOrigem={creditosDeOrigem}
            totalPorSetor={isPP ? undefined : analiticoTotalPorSetor}
            setoresAlternativos={isPP ? undefined : analiticoSetoresAlt}
            setorSomaMembros={isPP}
            setorConciliacao={isPP}
            conciliacaoVersao={diarioReloadKey}
            loading={loadingAnalitico}
            fonteLabel="relatório analítico"
            visual={visualNovo ? 'novo' : 'classico'}
          />
        </div>
      )}

      {/* ── Aba: Quartis (relatório analítico, os dois tenants) ───────────── */}
      {mostrarAbasAnaliticas && (abasVisitadas.has('quartis') || abaVisivel === 'quartis') && (
        <div className={cn(abaVisivel !== 'quartis' && 'hidden')}>
          <QuartisOperadores
            empresaId={empresa.id}
            mes={mesStr}
            setorIds={setoresAbas}
            equipeIds={escopoAbas.equipeIds}
            equipes={equipesInfo?.equipes ?? []}
            resumos={analiticoResumos}
            operadorEquipeMap={equipesInfo?.operadorEquipeMap ?? {}}
            equipesExtrasPorOperador={equipesInfo?.equipesExtrasPorOperador ?? {}}
            loading={loadingAnalitico}
          />
        </div>
      )}

      {/* ── Aba: Gráfico recebimento ──────────────────────────────────────── */}
      {/* PaguePlay: recebimento diário (linhasExternas). BookPlay: analítico    */}
      {/* (o componente busca por dia internamente, sem linhasExternas).         */}
      {mostrarAbasAnaliticas && (abasVisitadas.has('grafico') || abaVisivel === 'grafico') && (
        <div className={cn(abaVisivel !== 'grafico' && 'hidden')}>
          {isPP && loadingDiario ? (
            <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Carregando recebimentos do mês…
            </div>
          ) : (
            /* `setorId` aqui é só o NOME do cabeçalho, e só quando há um setor
               e um só. Quem recorta é `escopo`, logo abaixo. */
            <GraficoRecebimento
              empresaId={empresa.id}
              mes={mesStr}
              setorId={escopoAbas.setorUnico}
              equipes={equipesInfo?.equipes ?? []}
              operadorEquipeMap={equipesInfo?.operadorEquipeMap ?? {}}
              equipesExtrasPorOperador={equipesInfo?.equipesExtrasPorOperador ?? {}}
              linhasExternas={!isPP ? undefined
                : graficoDo945 && pagamento945 ? linhasDoPagamento(pagamento945)
                : (resumoDiario?.linhasDia ?? [])}
              fonteLabel={!isPP ? 'relatório analítico'
                : graficoDo945 ? 'relatório 945 de pagamento (o mesmo do Painel Diretoria)'
                : 'relatório de recebimento diário'}
              /* No 945 cada linha já é o dia inteiro do setor: recortar por
                 origem tiraria dinheiro que a diretoria mostra. */
              escopo={graficoDo945 ? ESCOPO_EMPRESA : escopoDoGrafico}
              rotuloEscopo={rotuloDoEscopo}
            />
          )}
        </div>
      )}

      {/* ── Aba: Agendados (acordos por vencimento, pessoa a pessoa) ──────── */}
      {/* Monta só na primeira visita: é ela que dispara a leitura de `acordos`. */}
      {mostrarAbasAnaliticas && (abasVisitadas.has('agendados') || abaVisivel === 'agendados') && (
        <div className={cn(abaVisivel !== 'agendados' && 'hidden')}>
          <AgendadosOperadores
            empresaId={empresa.id}
            mes={mesStr}
            operadores={operadores}
            fontes={fontesAgendados}
            setorIds={setoresAbas}
            equipeIds={escopoAbas.equipeIds}
            setores={setoresLista}
            isPP={isPP}
            recarregarKey={diarioReloadKey}
          />
        </div>
      )}

      {/* ── Aba: Plantão Elite (BookPlay) ─────────────────────────────────── */}
      {isBookplay && (abasVisitadas.has('elite') || abaVisivel === 'elite') && (
        <div className={cn(abaVisivel !== 'elite' && 'hidden')}>
          <PlantaoElite empresaId={empresa.id} />
        </div>
      )}

      {/* ── Aba: Ajuste de recebimento (correção temporária) ──────────────── */}
      {(abasVisitadas.has('ajuste') || abaVisivel === 'ajuste') && (
        <div className={cn(abaVisivel !== 'ajuste' && 'hidden')}>
          <AjusteRecebimento mes={mesStr} operadores={operadoresParaAjuste}
            equipes={equipesParaAjuste} setores={setoresParaAjuste} />
        </div>
      )}

    </div>
  );
}
