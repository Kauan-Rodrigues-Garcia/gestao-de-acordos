import { useState, useCallback, useEffect, useMemo } from 'react';
import { useSubAbaUso } from '@/providers/RastreioUsoProvider';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BarChart2, User, Users, Building2, Trophy, Medal } from 'lucide-react';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { AbasSegmentadas, type AbaSegmentada } from '@/components/AbasSegmentadas';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useCargoPermissoes } from '@/hooks/useCargoPermissoes';
import { useTenant } from '@/lib/tenant-config';
import { getEstadoFromAcordo, getTodayISO, ROUTE_PATHS } from '@/lib/index';
import { niveisLiberados } from '@/lib/permissoes-escopo';
import { supabase } from '@/lib/supabase';
import { aplicarOrdemSetores } from '@/lib/setores-ordem';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { cn } from '@/lib/utils';
import { useAnalitico } from '@/hooks/useAnalitico';
import { AnaliticoOperador } from '@/pages/Dashboard/Analitico/AnaliticoOperador';
import { AnaliticoLider } from '@/pages/Dashboard/Analitico/AnaliticoLider';
import {
  ModalTabularAnalitico,
  type DadosTabulacaoAnalitico,
  type RespostaTabulacaoAnalitico,
} from '@/pages/Dashboard/Analitico/ModalTabularAnalitico';
import { AbaDesafios } from './Desafios';
import { AbaRankingQuitacao } from './RankingQuitacao';
import { useDivisaoTravada } from '@/hooks/useDivisaoTravada';
import { useSetoresDoRanking } from './RankingQuitacao/useSetoresDoRanking';
import { useSetoresDoDesafio } from '@/hooks/useDesafios';
import { useMesGlobal } from '@/providers/MesProvider';
import { ValidacaoRelatorioSetor } from './ValidacaoRelatorioSetor';
import { MudancasImportacao } from '@/pages/Dashboard/Analitico/MudancasImportacao';
import { SeletorRecorte } from './SeletorRecorte';
import { mesDoRecorte, recorteDaQuery, type Recorte } from './recorte';
import { COLUNAS_SETOR_DO_FILTRO, setoresDosFiltros } from '@/lib/setoresDosFiltros';
import { useLugarNoMes } from '@/hooks/useLugarNoMes';

/** O `Select` do shadcn recusa `value=""`; o "todos" precisa de um valor. */
const TODOS_SETORES = '__todos__';

// A aba Colchão saiu em 21/10/2026 (arquivo-morto/colchao-controle).
type AbaPrincipal = 'analitico' | 'ranking_quitacao' | 'desafios';

const ABAS_DE_VISAO: AbaSegmentada<'individual' | 'geral'>[] = [
  { key: 'individual', label: 'Minha visão', Icon: User },
  { key: 'geral',      label: 'Visão geral', Icon: Users },
];

export default function PaginaAnalitico() {
  // ── Todos os hooks ANTES de qualquer return condicional ──────────────────
  const { perfil }       = useAuth();
  const { empresa }      = useEmpresa();
  // `carregandoPermissoes` existe só para os avisos de "nada liberado": sem
  // ele, todo mundo veria a mensagem piscar antes do mapa chegar.
  const { temPermissao, loading: carregandoPermissoes } = useCargoPermissoes();
  const tenant           = useTenant();
  const navigate         = useNavigate();

  /*
   * Alcance DESTA aba, e de nenhuma outra.
   *
   * Antes saía de três lugares que discordavam de desenho: as listas de cargo
   * escritas aqui (`isLiderMais` para a visão de setor, `isPerfilAdmin ||
   * isPerfilDiretoria` para o filtro de setor) e a função `veTodosOsSetores`,
   * usada pela importação e pelo Recebimento Diário, que olhava cargo E
   * permissão. Hoje os três concordam por coincidência: nenhum cargo tem
   * `ver_analiticos_global` sem ser cúpula. Bastava alguém ligar essa chave
   * num líder para a régua da aba e a janela de importação passarem a
   * responder coisas diferentes sobre a mesma pessoa, na mesma tela.
   *
   * Agora há uma fonte só, e ela é configurável.
   */
  const niveis            = niveisLiberados('analitico', temPermissao);
  const podeVerIndividual = niveis.includes('individual');
  const podeVerSetor      = niveis.includes('setor');
  const veTodosSetores    = niveis.includes('todos_setores');
  // O setor de quem olha NO MÊS: no mês fechado, o do retrato — quem mudou de
  // setor vê o mês onde estava (decisão do Cleber, 31/10/2026).
  const { mes: mesDoLugar } = useMesGlobal();
  const setorProprio      = useLugarNoMes(mesDoLugar).setorId;
  // Validação de relatório. Nasceu como `isPerfilAdmin` — administrador e
  // super_admin, nunca diretoria —, e agora é chave: validar assina que o
  // número está certo, e quem assina é decisão de quem responde pelo dado.
  const podeValidarRelatorio = temPermissao('analitico_validar_relatorio');

  // O alternador de visão só faz sentido para quem tem os DOIS níveis — hoje,
  // o elite. Antes a condição era `perfil === 'elite'` escrita à mão.
  const [visao,         setVisao]         = useState<'individual' | 'geral'>('geral');
  const [filtroSetorId, setFiltroSetorId] = useState<string | null>(null);
  const [setores,       setSetores]       = useState<{ id: string; nome: string; ativo?: boolean | null; tipo?: string | null }[]>([]);
  const [searchParams] = useSearchParams();
  const [abaPrincipal,  setAbaPrincipal]  = useState<AbaPrincipal>(
    () => {
      const aba = searchParams.get('aba');
      if (aba === 'ranking_quitacao' || aba === 'desafios') return aba;
      return 'analitico';
    },
  );

  /*
   * A aba Desafios tem DUAS travas, e elas respondem perguntas diferentes: a
   * chave `analitico_sub_desafios` decide por CARGO, e `desafios_setores`
   * decide por SETOR. Um operador do Play 1 e um do Digital têm o mesmo cargo,
   * e a campanha pode ser de um só.
   *
   * Enquanto o mapa não chega, `carregando` segura a decisão: sem isso a aba
   * apareceria e sumiria meio segundo depois, em toda visita.
   */
  const setoresDoDesafio = useSetoresDoDesafio(temPermissao('analitico_sub_desafios'), perfil?.id);
  const desafiosNoMeuSetor = !setoresDoDesafio.carregando
    && setoresDoDesafio.participa(perfil?.setor_id ?? null);

  /*
   * Ranking de quitação (06/10/2026): as mesmas duas travas dos Desafios — a
   * chave `analitico_sub_ranking_quitacao` por CARGO e
   * `ranking_quitacao_setores` (Configurações → Geral) por SETOR. Quem vê
   * todos os setores escolhe no filtro; sem filtro, o primeiro habilitado.
   */
  const setoresDoRanking = useSetoresDoRanking(empresa?.id, temPermissao('analitico_sub_ranking_quitacao'));
  // Divisão travada (02/12/2026): a etiqueta do setor diz também a divisão.
  const { travada: divisaoTravada } = useDivisaoTravada();
  const setorDoRanking = veTodosSetores
    ? (filtroSetorId ?? setoresDoRanking.habilitados[0] ?? null)
    : (setorProprio && setoresDoRanking.habilitados.includes(setorProprio) ? setorProprio : null);
  const rankingNoMeuSetor = veTodosSetores ? setoresDoRanking.habilitados.length > 0 : !!setorDoRanking;

  /*
   * As abas internas, cada uma com a própria chave. Desligar uma não pode
   * mexer nas outras — é o §2 do pedido, aplicado dentro da aba.
   *
   * `extra` é a condição que NÃO é permissão: existir para esta operação, ou
   * haver algo para mostrar.
   */
  const abasPrincipais = useMemo(() => ([
    // «Recebimentos», e não «Analítico» (25/10/2026): a página inteira já se
    // chama Analítico, e uma seção com o nome da página não dizia o que tinha.
    // A chave continua `analitico` — URL, permissão e uso de tela não mudam.
    { key: 'analitico', label: 'Recebimentos', Icon: BarChart2, permissao: 'analitico_sub_analitico', extra: true },
    // A aba "Recebimento diário" virou o recorte Dia da lente, logo abaixo. A
    // chave `analitico_sub_recebimento_diario` continua existindo e continua
    // querendo dizer a mesma coisa — ela agora libera o recorte, não uma aba.
    { key: 'ranking_quitacao', label: 'Ranking de quitação', Icon: Medal, permissao: 'analitico_sub_ranking_quitacao', extra: rankingNoMeuSetor },
    { key: 'desafios',  label: 'Desafios',  Icon: Trophy,    permissao: 'analitico_sub_desafios', extra: desafiosNoMeuSetor },
  ] as const).filter(a => a.extra && temPermissao(a.permissao)),
  [temPermissao, desafiosNoMeuSetor, rankingNoMeuSetor]);

  /*
   * A aba que a tela realmente mostra.
   *
   * Sem isto, desligar uma aba interna tiraria o BOTÃO da régua e deixaria o
   * CONTEÚDO dela no ar sempre que ela fosse a aba de entrada — pelo padrão
   * `'analitico'` ou pelo `?aba=` da notificação de importação. Esconder o
   * botão e servir o conteúdo é o oposto do que a permissão promete.
   *
   * Derivado, não um `useEffect`: nada a sincronizar, nada a piscar.
   */
  const abaVisivel = abasPrincipais.some(a => a.key === abaPrincipal)
    ? abaPrincipal
    : (abasPrincipais[0]?.key ?? null);

  /*
   * A régua, já tipada.
   *
   * O tipo vem daqui e NÃO de `<AbasSegmentadas<AbaPrincipal>>`: o
   * `lovable-tagger`, que só roda em dev, injeta atributos logo depois do nome
   * do componente e não entende genérico em JSX — vira
   * `<AbasSegmentadas data-lov-id="…"<AbaPrincipal>` e o SWC recusa. O
   * typecheck e o build passam; só o servidor de dev quebra.
   */
  const abasDaRegua: AbaSegmentada<AbaPrincipal>[] = abasPrincipais.map(
    ({ key, label, Icon }) => ({ key, label, Icon }),
  );

  /*
   * O mês do sistema inteiro (`MesProvider`). Era um estado local montado com
   * `new Date()` — dois defeitos num só: sumia ao trocar de página e usava o
   * fuso da MÁQUINA, então das 21h do dia 31 em diante a tela já virava o mês
   * antes da empresa.
   */
  const { mes: mesFiltro, setMes: setMesFiltro } = useMesGlobal();

  /*
   * O recorte — a "lente" desta tela.
   *
   * Ele nasce da URL ou do mês do provider. `?aba=diario` é o link das
   * notificações de importação do diário já enviadas: ele não pode quebrar, e
   * `recorteDaQuery` o traduz para o recorte de dia.
   */
  const [recorte, setRecorteInterno] = useState<Recorte>(
    () => recorteDaQuery(searchParams, getTodayISO()) ?? { modo: 'mes', mes: mesFiltro },
  );

  /*
   * Trocar de recorte devolve o mês ao provider. Sem isto, olhar agosto aqui e
   * ir para o Painel Líder voltaria para setembro.
   */
  const setRecorte = useCallback((r: Recorte) => {
    setRecorteInterno(r);
    const m = mesDoRecorte(r);
    if (m !== mesFiltro) setMesFiltro(m);
  }, [mesFiltro, setMesFiltro]);

  // Monitoramento de uso: aba principal e, dentro do Analítico, o recorte. A
  // aba de dentro (Por operador, Ranking…) é declarada pela visão, no nível 3.
  useSubAbaUso(abaVisivel);
  useSubAbaUso(abaVisivel === 'analitico' ? recorte.modo : null, 2);

  /*
   * A aba aberta DENTRO da visão (Por operador, Ranking, Meus recebimentos…).
   *
   * Existe por causa do Ranking (30/09/2026): ele é o retrato do mês, sempre
   * atualizado, e não tem como voltar a um dia ou a um período. Com ele aberto
   * a lente fica só no Mês — e quem estava em Dia ou Período volta para o mês
   * daquele recorte, senão a régua diria «Mês» e os números seriam de um dia.
   */
  const [abaDaVisao, setAbaDaVisao] = useState<string | null>(null);
  // O Ranking de quitação também é do mês: o relatório que o alimenta é mensal.
  const lenteSoMes = (abaVisivel === 'analitico' && abaDaVisao === 'ranking') || abaVisivel === 'ranking_quitacao';
  useEffect(() => {
    if (lenteSoMes && recorte.modo !== 'mes') setRecorte({ modo: 'mes', mes: mesDoRecorte(recorte) });
  }, [lenteSoMes, recorte, setRecorte]);

  const mesDaLente = mesDoRecorte(recorte);

  // Clicar noutra notificação já estando na página só troca a query; o estado
  // inicial não roda de novo, então aba e recorte precisam acompanhar.
  const abaDaUrl = searchParams.get('aba');
  useEffect(() => {
    if (abaDaUrl === 'diario') {
      setAbaPrincipal('analitico');
      const r = recorteDaQuery(searchParams, getTodayISO());
      if (r) setRecorte(r);
      return;
    }
    if (abaDaUrl === 'analitico') setAbaPrincipal('analitico');
    if (abaDaUrl === 'ranking_quitacao') setAbaPrincipal('ranking_quitacao');
    if (abaDaUrl === 'desafios')  setAbaPrincipal('desafios');
  }, [abaDaUrl, searchParams, setRecorte]);

  // PP: janela que completa parcelamento/estado antes de abrir o Novo Acordo
  const [tabularPendente, setTabularPendente] = useState<{
    dados: DadosTabulacaoAnalitico;
    profissionalId: string | null;
    estadoConhecido: string | null;
  } | null>(null);

  /*
   * Quem tem um nível só não escolhe nada: o único que ele tem é o que vale, e
   * o estado `visao` fica inerte. Escrito assim de propósito — enquanto as
   * permissões carregam nenhum nível está liberado, e a tela não renderiza a
   * visão errada para corrigi-la um instante depois.
   */
  const podeAlternarVisao      = podeVerIndividual && podeVerSetor;
  const mostrarVisaoGeral      = podeVerSetor && (visao === 'geral' || !podeVerIndividual);
  const mostrarVisaoIndividual = podeVerIndividual && (visao === 'individual' || !podeVerSetor);

  // Somente operadores e elite-individual carregam seus próprios dados upfront
  const { dados: dadosProprios, loading: loadingProprios, novosCount, refetch: refetchProprios } = useAnalitico({
    mes: mesDaLente,
    operadorFiltro: perfil?.id ?? undefined,
  });

  const refetchOperador = useCallback(() => {
    void refetchProprios();
  }, [refetchProprios]);

  useEffect(() => {
    if (!empresa?.id) return;
    supabase
      .from('setores')
      .select(COLUNAS_SETOR_DO_FILTRO)
      .eq('empresa_id', empresa.id)
      .order('nome')
      // Ordem escolhida na aba Setores (o `order('nome')` vira o desempate).
      .then(({ data }) => setSetores(
        aplicarOrdemSetores((data as unknown as { id: string; nome: string; ativo: boolean; tipo: string | null }[] | null) ?? [], empresa.id),
      ));
  }, [empresa?.id]);

  // ── Guards (após todos os hooks) ─────────────────────────────────────────
  // Disponível para PaguePlay e BookPlay (ambas usam a aba Analítico).
  if (tenant.slug !== 'pagueplay' && tenant.slug !== 'bookplay') {
    return (
      <div className="p-6 text-center text-muted-foreground">
        Esta seção não está disponível para esta empresa.
      </div>
    );
  }

  if (!empresa?.id || !perfil?.id) return null;

  function onAbrirNovoAcordo(dados: {
    instituicao: string;
    nomeCliente: string;
    forma: 'boleto_pix' | 'cartao';
    valor: number;
    dataPagamento?: string;
  }) {
    if (!tenant.isPaguePlay) {
      // BookPlay: o "código" do relatório é o NR; pré-preenche o rascunho BP
      // e abre a aba Novo Acordo (que renderiza o mesmo AcordoNovoInline).
      const storageKey = `acordo-inline-draft::${empresa!.id}::${perfil!.id}::bp`;
      const draft: Record<string, string> = {
        nrCliente:   dados.instituicao,
        nomeCliente: dados.nomeCliente,
        tipo:        dados.forma === 'cartao' ? 'cartao' : 'boleto',
        valorStr:    dados.valor.toFixed(2).replace('.', ','),
      };
      if (dados.dataPagamento) draft['vencimento'] = dados.dataPagamento;
      try { sessionStorage.setItem(storageKey, JSON.stringify(draft)); } catch { /* noop */ }
      navigate(ROUTE_PATHS.ACORDO_NOVO);
      return;
    }
    // PaguePlay: o relatório não traz o parcelamento (boleto/Pix vem com o
    // valor DA PARCELA) e pode faltar o estado. Verifica o profissional e,
    // se necessário, abre a janela de perguntas antes de montar o rascunho.
    void (async () => {
      const codigo = dados.instituicao.trim();
      // 1) Cadastro de profissionais (limit(1) — maybeSingle erra com duplicatas)
      const { data: profs } = await supabase
        .from('profissionais')
        .select('id, estado_uf')
        .eq('empresa_id', empresa!.id)
        .eq('codigo', codigo)
        .limit(1);
      const prof = profs?.[0] ?? null;
      let estadoConhecido = (prof?.estado_uf ?? '').trim() || null;

      // 2) Fallback: estado registrado em acordos anteriores deste código
      //    (coluna estado_uf ou o prefixo [ESTADO:XX] em observações)
      if (!estadoConhecido) {
        const { data: acs } = await supabase
          .from('acordos')
          .select('estado_uf, observacoes')
          .eq('empresa_id', empresa!.id)
          .eq('instituicao', codigo)
          .order('criado_em', { ascending: false })
          .limit(5);
        for (const a of (acs ?? []) as { estado_uf?: string | null; observacoes?: string | null }[]) {
          const uf = (getEstadoFromAcordo(a) ?? '').trim();
          if (uf) { estadoConhecido = uf; break; }
        }
      }

      // Cartão com estado conhecido: nada a perguntar — vai direto, já pago.
      if (dados.forma === 'cartao' && estadoConhecido) {
        montarDraftPP(dados, {
          totalParcelas: 1, parcelaAtual: 1, quarentaPct: false,
          estado: estadoConhecido, valorTotal: dados.valor,
        });
        return;
      }
      setTabularPendente({ dados, profissionalId: prof?.id ?? null, estadoConhecido });
    })();
  }

  /** Monta o rascunho PP (já pago, vencimento na data do analítico) e navega. */
  function montarDraftPP(dados: DadosTabulacaoAnalitico, r: RespostaTabulacaoAnalitico) {
    const storageKey = `acordo-inline-draft::${empresa!.id}::${perfil!.id}::pp`;
    const draft: Record<string, string> = {
      instituicao:     dados.instituicao,
      nomeCliente:     dados.nomeCliente,
      tipo:            dados.forma === 'cartao' ? 'cartao' : 'boleto_pix',
      valorStr:        r.valorTotal.toFixed(2).replace('.', ','),
      parcelasStr:     String(r.totalParcelas),
      parcelaAtualStr: String(r.parcelaAtual),
      quarentaPct:     r.quarentaPct ? '1' : '0',
      status:          'pago',
      analitico:       '1',
    };
    if (r.estado) draft['estadoSel'] = r.estado;
    if (dados.dataPagamento) draft['vencimento'] = dados.dataPagamento;
    try { sessionStorage.setItem(storageKey, JSON.stringify(draft)); } catch { /* noop */ }
    navigate(ROUTE_PATHS.DASHBOARD + '?novoInline=1');
  }

  async function confirmarTabularAnalitico(r: RespostaTabulacaoAnalitico) {
    if (!tabularPendente) return;
    // `profissionalId` não é mais lido aqui: a RPC resolve sozinha se o cadastro
    // existe, e resolver no banco evita a corrida entre dois operadores.
    const { dados, estadoConhecido } = tabularPendente;
    const estadoFinal = r.estado || estadoConhecido || '';

    // Salva a UF respondida no cadastro do código (próximas tabulações já vêm
    // completas). Vai por RPC porque `profissionais` não aceita escrita direta:
    // é o cadastro canônico do cliente e uma policy de UPDATE aberta deixaria
    // qualquer operador reescrever nome e telefone. A função grava só a UF, e
    // só quando está faltando — migration 20260731b.
    if (r.estado && !estadoConhecido) {
      const { error } = await supabase.rpc('fn_profissional_registrar_uf', {
        p_empresa_id: empresa!.id,
        p_codigo:     dados.instituicao.trim(),
        p_estado_uf:  r.estado,
        p_nome:       dados.nomeCliente || dados.instituicao.trim(),
      });
      // Antes o retorno era ignorado: a RLS recusava, a tela seguia como se
      // tivesse salvo, e a UF digitada era perdida em silêncio — a tabulação
      // seguinte do mesmo cliente perguntava de novo.
      if (error) {
        logger.warn('[Analitico] falha ao salvar a UF do cliente:', error.message);
        toast.warning('Não foi possível salvar o estado no cadastro do cliente. A tabulação segue normalmente.');
      }
    }

    setTabularPendente(null);
    montarDraftPP(dados, { ...r, estado: estadoFinal });
  }

  function onVerAcordo(acordoId: string, codigo?: string) {
    if (!tenant.isPaguePlay) {
      // BookPlay: leva à lista de Acordos filtrando pelo NR
      navigate(ROUTE_PATHS.ACORDOS + (codigo ? '?busca=' + encodeURIComponent(codigo) : ''));
      return;
    }
    // Regra Cofen: a mesa dela é a aba Acordos desde 05/11/2026 (antes, o Dashboard).
    const qs = new URLSearchParams({ verAcordo: acordoId });
    if (codigo) qs.set('busca', codigo);
    navigate(ROUTE_PATHS.ACORDOS + '?' + qs.toString());
  }

  // Validação do relatório — `analitico_validar_relatorio`, e só com um setor
  // em foco: ela assina o número de UM setor.
  const setorDaValidacao = veTodosSetores ? filtroSetorId : setorProprio;
  const validacao = podeValidarRelatorio && setorDaValidacao ? (
    <ValidacaoRelatorioSetor
      empresaId={empresa.id}
      setorId={setorDaValidacao}
      setorNome={setores.find(s => s.id === setorDaValidacao)?.nome ?? ''}
      mes={mesDaLente}
    />
  ) : null;

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 p-4 sm:p-6">

      {/* Cabeçalho. A marca saiu do subtítulo: ela é da cidade do setor
          (`lib/marca.ts`), não da empresa, e aqui não há setor único. */}
      <header data-roda-cabecalho className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/20">
            <BarChart2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-foreground">Analítico</h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              Quanto entrou, de quem e quando — pelo relatório do ERP
              {novosCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  {novosCount} novo{novosCount !== 1 ? 's' : ''}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Alternador de visão — para quem tem os dois níveis (hoje, o elite) */}
        {podeAlternarVisao && (
          <AbasSegmentadas
            abas={ABAS_DE_VISAO}
            ativa={visao}
            onTrocar={(k: 'individual' | 'geral') => setVisao(k)}
            rotulo="Visão"
          />
        )}
      </header>

      {/*
       * As seções da página, sublinhadas. Até 25/10/2026 eram pílulas iguais às
       * abas de dentro (Por operador, Ranking…), e dois níveis com o mesmo
       * desenho não diziam qual mandava em qual. Uma seção só não vira régua.
       */}
      {abasDaRegua.length > 1 && (
        <nav data-roda-abas aria-label="Seção do Analítico"
          className="fileira-rola flex gap-1 overflow-x-auto border-b border-border">
          {abasDaRegua.map(({ key, label, Icon }) => (
            <button key={key} type="button"
              aria-current={abaVisivel === key ? 'page' : undefined}
              onClick={() => setAbaPrincipal(key)}
              className={cn(
                '-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                abaVisivel === key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
              )}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>
      )}

      {/* O recorte: lente de tempo e setor. `data-roda-chao`: na virada (dezembro) a
          roda-gigante se apoia no meio desta linha (`Natal/virada/FaixaDaRoda.tsx`). */}
      <div data-roda-chao className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* A lente não vale para Desafios: o recorte de lá é o PERÍODO da
              campanha, que pode atravessar a virada do mês. O filtro de setor
              logo abaixo continua valendo — ele é o recorte de quem olha. */}
          {abaVisivel !== 'desafios' && (
            <SeletorRecorte
              recorte={recorte}
              onMudar={setRecorte}
              podeVerDia={temPermissao('analitico_sub_recebimento_diario')}
              somenteMes={lenteSoMes}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filtro de setor — para quem tem o nível `todos_setores` nesta aba.
              Quem não tem fica no próprio setor e vê a etiqueta abaixo. */}
          {podeVerSetor && veTodosSetores && setores.length > 0 && (
            <div className="flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <Select
                value={filtroSetorId ?? TODOS_SETORES}
                onValueChange={v => setFiltroSetorId(v === TODOS_SETORES ? null : v)}
              >
                <SelectTrigger className="h-8 w-44 rounded-lg text-xs">
                  <SelectValue placeholder="Todos os setores" />
                </SelectTrigger>
                <SelectContent>
                  {/* O `Select` do shadcn recusa `value=""` — daí o sentinela. */}
                  <SelectItem value={TODOS_SETORES}>Todos os setores</SelectItem>
                  {/* Sem setor de sistema, e sem inativo do mês corrente em diante —
                      `lib/setoresDosFiltros`. */}
                  {setoresDosFiltros(setores, { mes: mesDaLente }).map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {podeVerSetor && !veTodosSetores && setorProprio && (
            <span className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
              <Building2 className="h-3.5 w-3.5" />
              {setores.find(s => s.id === setorProprio)?.nome ?? 'Meu setor'}
              {divisaoTravada && divisaoTravada.setorId === setorProprio && ` · ${divisaoTravada.nome}`}
            </span>
          )}
        </div>
      </div>

      {/* O que a reimportação do 59 mexeu neste mês — sempre aqui, logo abaixo
          da barra, nas duas visões. Antes ficava no meio da aba do operador e
          em cima dos números do líder; agora é uma faixa de uma linha que abre
          o painel com o detalhe. Some quando não há nada. */}
      {abaVisivel === 'analitico' && (mostrarVisaoGeral || mostrarVisaoIndividual) && (
        <MudancasImportacao
          empresaId={empresa.id} mes={mesDaLente}
          operadorId={perfil.id} modo={mostrarVisaoGeral ? 'lideranca' : 'operador'}
        />
      )}

      {/* Nenhuma aba interna liberada: dizer isso é melhor do que uma página
          em branco, que se lê como defeito. */}
      {abaVisivel === null && !carregandoPermissoes && (
        <div className="p-6 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
          Nenhuma aba do Analítico está liberada para o seu cargo.
        </div>
      )}

      {/* Validação do relatório fora da visão geral. Na visão geral ela mora na
          Conferência do relatório, junto do resto do que é manutenção. */}
      {abaVisivel === 'analitico' && !mostrarVisaoGeral && validacao}

      {/* Conteúdo por cargo — aba Analítico */}
      {abaVisivel === 'analitico' && mostrarVisaoIndividual && (
        <AnaliticoOperador
          dados={dadosProprios}
          loading={loadingProprios}
          operadorId={perfil.id}
          operadorNome={perfil.nome}
          empresaId={empresa.id}
          recorte={recorte}
          podeVerRanking={temPermissao('analitico_sub_ranking')}
          podeVerFormas={temPermissao('analitico_sub_formas_pagamento')}
          onAbrirNovoAcordo={onAbrirNovoAcordo}
          onVerAcordo={onVerAcordo}
          onRefetch={refetchOperador}
          onAbaMudou={setAbaDaVisao}
        />
      )}

      {abaVisivel === 'analitico' && mostrarVisaoGeral && (
        <AnaliticoLider
          empresaId={empresa.id}
          recorte={recorte}
          setorId={veTodosSetores ? filtroSetorId : setorProprio}
          podeVerTodosSetores={veTodosSetores}
          temPermissaoImportar={temPermissao('importar_analitico')}
          operadorId={perfil.id}
          operadorNome={perfil.nome}
          onAbrirNovoAcordo={onAbrirNovoAcordo}
          onVerAcordo={onVerAcordo}
          onRefetch={refetchOperador}
          onAbaMudou={setAbaDaVisao}
          conferenciaExtra={validacao}
        />
      )}

      {/* Aba aberta e nenhum alcance liberado. Acontece se alguém desligar os
          três níveis mantendo a aba ligada — a régua aparece e o conteúdo não
          teria o que mostrar. Melhor dizer o motivo do que ficar vazio.

          Desafios fica de fora: o placar da gincana não é recortado pelos
          níveis do Analítico, e sim pela própria chave da aba. */}
      {abaVisivel !== null && abaVisivel !== 'desafios' && !carregandoPermissoes
        && !mostrarVisaoGeral && !mostrarVisaoIndividual && (
        <div className="p-6 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
          Nenhum alcance de dados está liberado para o seu cargo no Analítico.
        </div>
      )}

      {abaVisivel === 'ranking_quitacao' && (
        <AbaRankingQuitacao
          empresaId={empresa.id}
          mes={mesDaLente}
          setorId={setorDoRanking}
          setorNome={setores.find(s => s.id === setorDoRanking)?.nome ?? ''}
          podeImportar={temPermissao('ranking_quitacao_importar')}
          podeConfigurar={temPermissao('ranking_quitacao_configurar') || temPermissao('ranking_quitacao_configurar_setor')}
          operadorId={perfil.id}
          onMudarMes={m => setRecorte({ modo: 'mes', mes: m })}
        />
      )}

      {/* Desafios — camada de LEITURA sobre os recebimentos que o Analítico já
          conta. Recebe o filtro de setor de quem o tem; o período é o da
          campanha, não o mês da régua acima. */}
      {abaVisivel === 'desafios' && (
        <AbaDesafios
          empresaId={empresa.id}
          operadorId={perfil.id}
          operadorNome={perfil.nome}
          filtroSetorId={veTodosSetores ? filtroSetorId : null}
          setorProprio={setorProprio}
          priorizarEquipes={mostrarVisaoGeral}
          podeConfigurar={temPermissao('desafios_configurar')}
          podeConfigurarSetor={temPermissao('desafios_configurar_setor')}
          podeAdministrar={temPermissao('administrar_sistema')}
          setores={setores}
        />
      )}

      <ModalTabularAnalitico
        aberto={!!tabularPendente}
        dados={tabularPendente?.dados ?? null}
        estadoConhecido={tabularPendente?.estadoConhecido ?? null}
        onConfirm={confirmarTabularAnalitico}
        onClose={() => setTabularPendente(null)}
      />
    </div>
  );
}
