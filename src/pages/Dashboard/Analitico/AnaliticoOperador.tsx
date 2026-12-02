/**
 * AnaliticoOperador — visão do operador (cargo 1)
 *
 * Aba "Meus recebimentos": lista os próprios acordos pagos no ERP com status
 * de tabulação. Aba "Ranking": pódio de recebimento de todos os operadores da
 * empresa no mês (via RPC fn_analitico_resumo_por_operador), com a posição do
 * próprio operador destacada. Aba "Formas de pagamento": por onde o dinheiro
 * DELE entrou — Pix, Boleto, Cartão — no período.
 *
 * ## A aba de formas, e por que ela não era possível antes
 *
 * `analitico_sub_formas_pagamento` exigia `analitico_escopo_setor` ou
 * `analitico_escopo_todos_setores`, porque a aba só existia na régua de
 * `AnaliticoLider`. Quem quisesse dar ao operador a visão das PRÓPRIAS formas
 * tinha de lhe dar o setor inteiro junto — não havia como pedir uma sem a
 * outra, e o que se ganhava de leitura se pagava em alcance.
 *
 * A dependência caiu em 09/09/2026. O que a torna segura é o servidor:
 * `fn_analitico_dashboard_mes_json` recorta por `fn_user_escopo_analitico()`,
 * cujo piso é 0 = «só as minhas linhas». Sem alcance de equipe ou setor, o
 * operador recebe do banco apenas o que é dele — a tela não tem como mostrar o
 * setor porque o setor não chega até ela.
 */

import { useSubAbaUso } from '@/providers/RastreioUsoProvider';
import { useState, useMemo, useEffect, useCallback, lazy, Suspense } from 'react';
import { CalendarClock, CalendarDays, CircleDollarSign, X, ListChecks, Trophy, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ValorAnimado } from '@/components/ValorAnimado';
import { AbasSegmentadas, type AbaSegmentada } from '@/components/AbasSegmentadas';
import { toast } from 'sonner';
import { formatBRL } from '@/lib/money';
import { getTodayISO } from '@/lib/index';
import { useTenant } from '@/lib/tenant-config';
import type { AnaliticoRecebimento } from '@/lib/supabase';
import { TabulacaoCell } from './TabulacaoCell';
import { RankingView } from './RankingView';
import { CampoBuscaAnalitico } from './CampoBuscaAnalitico';
import { recebimentoCasaBusca } from './buscaAnalitico';
import type { VinculosOperador } from './agregacaoLider';
import { ExtratoRecebimentos } from '@/pages/Analitico/Extrato/ExtratoRecebimentos';
import { FitaDoMes } from '@/pages/Analitico/Extrato/FitaDoMes';
import { resumirVinculos, totaisPorDiaDoMes, type FiltroStatus } from '@/pages/Analitico/Extrato/extrato';
import { resumirSituacoes } from '@/pages/Analitico/Extrato/situacaoAcordos';
import { useSituacaoDosAcordos } from '@/pages/Analitico/Extrato/useSituacaoDosAcordos';
import { cn } from '@/lib/utils';

import {
  buscarPessoasDoRanking,
  buscarResumoOperadoresAnalitico,
  type ResumoOperadorAnalitico,
} from '@/services/analitico/analitico.service';
import { ehMesAtual } from '@/lib/mesReferencia';
import { buscarForaDoRanking } from '@/services/situacaoUsuario.service';
import { posicaoNoRanking } from '@/services/analitico/posicaoNoRanking';
import { useDivisaoTravada } from '@/hooks/useDivisaoTravada';
import { estaNaDivisao } from '@/services/setores/divisaoTravada';
import {
  janelaDoDetalhe, mesDoRecorte, type Recorte,
} from '@/pages/Analitico/recorte';

/*
 * Carregada só quando a aba abre.
 *
 * `FormasPagamento` traz recharts, o React Query do analítico e o gráfico de
 * barras junto. Importada de cima, esse peso entrava no primeiro render de
 * TODA visão de operador — inclusive a de quem nunca abre a aba, e inclusive
 * quem não tem a chave. O teste de fumaça desta tela mediu o custo antes da
 * gente: 9,9 s para montar, contra menos de um segundo com o `lazy`.
 */
const FormasPagamento = lazy(() =>
  import('./FormasPagamento').then(m => ({ default: m.FormasPagamento })),
);

type AbaOperador = 'meus' | 'ranking' | 'formas';

interface AnaliticoOperadorProps {
  dados: AnaliticoRecebimento[];
  loading: boolean;
  operadorId: string;
  operadorNome: string;
  empresaId: string;
  /** O recorte da lente. O mês sai dele; o intervalo limita o filtro de data. */
  recorte: Recorte;
  podeVerRanking: boolean;
  /** `analitico_sub_formas_pagamento` — a aba das PRÓPRIAS formas. */
  podeVerFormas: boolean;
  onAbrirNovoAcordo: (dados: {
    instituicao: string;
    nomeCliente: string;
    forma: 'boleto_pix' | 'cartao';
    valor: number;
    dataPagamento?: string;
  }) => void;
  onVerAcordo: (acordoId: string, codigo?: string) => void;
  onRefetch: () => void;
  /** Avisa a página qual aba interna está aberta (o Ranking não usa Dia/Período). */
  onAbaMudou?: (aba: AbaOperador) => void;
}

export function AnaliticoOperador({
  dados, loading, operadorId, operadorNome, empresaId, recorte, podeVerRanking,
  podeVerFormas, onAbrirNovoAcordo, onVerAcordo, onRefetch, onAbaMudou,
}: AnaliticoOperadorProps) {
  const tenant = useTenant();
  const mostrarHO = tenant.isPaguePlay;   // HO só existe no relatório PaguePlay
  const mes = mesDoRecorte(recorte);
  const [, setForceRender] = useState(0);
  const [filtroInicio, setFiltroInicio] = useState('');
  const [filtroFim, setFiltroFim] = useState('');
  const [abaOp, setAbaOp] = useState<AbaOperador>('meus');
  // NR, cliente ou empresa — só filtra a tabela; os cards seguem o período.
  const [busca, setBusca] = useState('');
  // O filtro de situação do extrato mora aqui: o resumo lá em cima filtra a lista.
  const [filtroSituacao, setFiltroSituacao] = useState<FiltroStatus>('todos');
  // O que falta no acordo de cada linha: marcar pago, reagendar (16/11/2026).
  const { situacoes, recarregar: recarregarSituacoes } = useSituacaoDosAcordos(dados, empresaId, operadorId);
  // Monitoramento de uso: nível 3, abaixo da aba principal e do recorte.
  useSubAbaUso(abaOp, 3);
  useEffect(() => { onAbaMudou?.(abaOp); }, [abaOp, onAbaMudou]);

  // ── Ranking (carregado sob demanda ao abrir a aba / trocar de mês) ──────────
  const [rankingDoSetor, setRanking] = useState<ResumoOperadorAnalitico[]>([]);
  const [loadingRankingSetor, setLoadingRanking] = useState(false);

  /*
   * Setor com divisão (Receptivo «0800» / «A Vencer», 02/12/2026): o operador
   * disputa só com quem é da divisão dele. O servidor entrega o setor; o
   * recorte é aqui, e enquanto a divisão é lida a aba fica carregando.
   */
  const { travada: divisaoTravada, pendente: divisaoPendente } = useDivisaoTravada();
  const ranking = useMemo(
    () => (divisaoTravada
      ? rankingDoSetor.filter(r => estaNaDivisao(divisaoTravada, r.operador_id, r.operador_usuario))
      : rankingDoSetor),
    [rankingDoSetor, divisaoTravada],
  );
  const loadingRanking = loadingRankingSetor || divisaoPendente;

  // Férias e líderes somem do ranking (recebimento deles segue nos totais).
  const [operadoresOcultos, setOperadoresOcultos] = useState<Set<string>>(new Set());
  const [fotos, setFotos] = useState<Record<string, string | null>>({});

  const carregarRanking = useCallback(async () => {
    if (!empresaId || !mes) return;
    setLoadingRanking(true);
    const [{ data, error }, foraDoRanking] = await Promise.all([
      buscarResumoOperadoresAnalitico(empresaId, mes),
      buscarForaDoRanking(empresaId, mes),
    ]);
    if (error) toast.error(`Erro ao carregar ranking: ${error}`);
    /*
     * `buscarForaDoRanking` lê `perfis`, e o operador só lê o próprio: sem
     * isto, líderes e gente de férias apareciam no ranking dele. O «fica fora»
     * da RPC é o de hoje, por isso só vale no mês corrente — o fechado já vem
     * do retrato (`composicao_mes`), que o operador lê.
     */
    const pessoas = await buscarPessoasDoRanking(empresaId, data.map(r => r.operador_id).filter(Boolean));
    setRanking(data);
    setFotos(pessoas.fotos);
    setOperadoresOcultos(ehMesAtual(mes) ? new Set([...foraDoRanking, ...pessoas.fora]) : foraDoRanking);
    setLoadingRanking(false);
  }, [empresaId, mes]);

  useEffect(() => {
    if (!podeVerRanking && abaOp === 'ranking') {
      setAbaOp('meus');
      return;
    }
    // Mesma guarda do ranking: revogar a chave com a aba aberta deixaria a
    // pessoa parada num painel que ela já não pode ver.
    if (!podeVerFormas && abaOp === 'formas') {
      setAbaOp('meus');
      return;
    }
    if (podeVerRanking && abaOp === 'ranking') void carregarRanking();
  }, [abaOp, carregarRanking, podeVerRanking, podeVerFormas]);

  /*
   * A posição já é sabida por quem tem o ranking liberado. Mostrá-la no topo
   * custa nada e evita a viagem à outra aba só para responder "onde eu estou?".
   */
  useEffect(() => {
    if (podeVerRanking && rankingDoSetor.length === 0) void carregarRanking();
  }, [podeVerRanking, rankingDoSetor.length, carregarRanking]);

  const minhaPosicao = useMemo(() => {
    if (!podeVerRanking || divisaoPendente || ranking.length === 0) return null;
    return posicaoNoRanking(ranking, operadoresOcultos, operadorId);
  }, [podeVerRanking, divisaoPendente, ranking, operadoresOcultos, operadorId]);

  /*
   * A lente recorta de verdade aqui também.
   *
   * `dados` vem sempre do MÊS — é uma busca por mês, e as datas de pagamento
   * estão todas nele. Antes as pontas do recorte só serviam de limite para o
   * date picker, então trocar para Dia ou Período não mudava uma linha: o card
   * passava a se chamar "Recebido no dia" e continuava somando setembro
   * inteiro. Quem tem visão individual via a lente inteira sem efeito.
   *
   * Quem manda continua sendo o filtro escolhido à mão; a lente é o padrão.
   */
  const dadosFiltrados = useMemo(() => {
    const janela = janelaDoDetalhe(recorte, { inicio: filtroInicio, fim: filtroFim });
    if (!janela) return dados;
    return dados.filter(d => {
      if (janela.inicio && d.data_pagamento < janela.inicio) return false;
      if (janela.fim    && d.data_pagamento > janela.fim)    return false;
      return true;
    });
  }, [dados, filtroInicio, filtroFim, recorte]);

  /*
   * A busca recorta só a TABELA. Os cards continuam dizendo quanto a pessoa
   * recebeu no período: procurar um NR não muda o total do mês dela.
   */
  const linhasDaTabela = useMemo(
    () => (busca.trim() ? dadosFiltrados.filter(d => recebimentoCasaBusca(d, busca)) : dadosFiltrados),
    [dadosFiltrados, busca],
  );

  function limparFiltro() {
    setFiltroInicio('');
    setFiltroFim('');
  }

  const totalRecebido = dadosFiltrados.reduce((s, d) => s + d.valor_recebido, 0);
  const totalHO       = dadosFiltrados.reduce((s, d) => s + d.total_ho, 0);
  const tabulados     = dadosFiltrados.filter(d => d.status_tabulacao === 'tabulado').length;
  const resumoSituacoes = useMemo(
    () => (situacoes ? resumirSituacoes(dadosFiltrados, situacoes) : null),
    [dadosFiltrados, situacoes],
  );
  const vinculos      = useMemo(() => resumirVinculos(dadosFiltrados), [dadosFiltrados]);
  const pctDireto     = vinculos.direto + vinculos.extra > 0
    ? (vinculos.direto / (vinculos.direto + vinculos.extra)) * 100
    : 100;

  const hojeISO = getTodayISO();
  // A fita é sempre do mês inteiro: ela é o mapa para escolher o dia, e
  // encolher junto com o filtro tiraria do mapa justamente os outros dias.
  const fitaDoMes = useMemo(() => totaisPorDiaDoMes(dados, mes), [dados, mes]);
  const diaDaFita = filtroInicio && filtroInicio === filtroFim ? filtroInicio : null;
  const rotuloDoRecorte = recorte.modo === 'dia'
    ? new Date(recorte.dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })
    : recorte.modo === 'periodo'
      ? [recorte.inicio, recorte.fim]
          .map(d => (d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '…'))
          .join(' – ')
      : new Date(mes + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  // Tipado aqui, e não com genérico no JSX: o `lovable-tagger` (só em dev) não
  // entende `<Componente<T>` e o SWC recusa o arquivo.
  const abasDoOperador: AbaSegmentada<AbaOperador>[] = [
    { key: 'meus', label: 'Meus recebimentos', Icon: ListChecks },
    ...(podeVerRanking ? [{ key: 'ranking' as const, label: 'Ranking', Icon: Trophy }] : []),
    ...(podeVerFormas
      ? [{ key: 'formas' as const, label: 'Formas de pagamento', Icon: Wallet }]
      : []),
  ];

  /*
   * O «resumo» de uma pessoa só.
   *
   * `FormasPagamento` usa esta lista para dar NOME a quem aparece na tela, e
   * nada mais — quem decide o que entra na conta é o escopo, e o escopo aqui é
   * o que o servidor entregou. Montar a lista a partir do próprio perfil evita
   * uma ida a `fn_analitico_resumo_por_operador` (a do ranking) só para
   * escrever um nome que a tela já tem em mãos.
   *
   * Os totais vão zerados de propósito: não são lidos no modo individual, e
   * preenchê-los com um número aproximado criaria uma segunda fonte para um
   * valor que o painel já calcula.
   */
  const resumoProprio = useMemo(() => [{
    operador_id: operadorId,
    operador_usuario: operadorNome,
    operador_nome: operadorNome,
    total_recebido: 0,
    total_ho: 0,
    total_pagamentos: 0,
  }], [operadorId, operadorNome]);

  /** Sem equipe e sem clone: no modo individual nada é filtrado por vínculo. */
  const semVinculos: VinculosOperador = useMemo(() => ({
    operadorEquipeMap: {},
    equipesExtras: {},
    setorDaEquipe: new Map(),
  }), []);

  return (
    <div className="space-y-4">
      {/* Abas internas: Meus recebimentos × Ranking × Formas de pagamento */}
      <AbasSegmentadas
        abas={abasDoOperador}
        ativa={abaOp}
        onTrocar={(k: AbaOperador) => setAbaOp(k)}
        rotulo="Visão do operador"
      />

      {/* ── Aba: Meus recebimentos ────────────────────────────────────────── */}
      {abaOp === 'meus' && (
        loading ? (
          <div className="space-y-2 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 bg-muted rounded-lg" />
            ))}
          </div>
        ) : !dados.length ? (
          <div className="text-center py-16 text-muted-foreground">
            <p className="text-sm">Nenhum recebimento encontrado para este mês.</p>
            <p className="text-xs mt-1">Aguarde o líder importar o relatório de recebimentos.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* ── O resumo do recorte: quanto entrou, quanto falta tabular, onde
                eu estou e, no mês, o ritmo dia a dia. Um cartão só no lugar
                dos três tiles soltos — é a primeira coisa que o operador lê. */}
            <section
              aria-label="Meu resumo"
              className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.07] via-card to-card p-4 sm:p-5"
            >
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {recorte.modo === 'dia' ? 'Recebido no dia' : recorte.modo === 'periodo' ? 'Recebido no período' : 'Recebido no mês'}
                    <span className="ml-1.5 font-normal normal-case tracking-normal text-muted-foreground/80">
                      · {rotuloDoRecorte}
                    </span>
                  </p>
                  <ValorAnimado
                    valor={totalRecebido} formatar={formatBRL}
                    className="mt-1 block truncate font-mono text-3xl font-bold leading-tight tracking-tight text-primary sm:text-[2.1rem]"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {dadosFiltrados.length} {dadosFiltrados.length === 1 ? 'recebimento' : 'recebimentos'}
                    {mostrarHO && <> · HO <span className="font-mono text-foreground/80">{formatBRL(totalHO)}</span></>}
                    {recorte.modo === 'dia' && ' · recebimento vivo'}
                  </p>

                  {minhaPosicao && (
                    <div className="mt-3 inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-warning/25 bg-warning/[0.08] px-2.5 py-1.5 text-xs">
                      <Trophy className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                      <span className="text-muted-foreground">Posição no mês</span>
                      <strong className="font-mono text-foreground">{minhaPosicao.posicao}º</strong>
                      <span className="text-muted-foreground">de {minhaPosicao.de}</span>
                      {minhaPosicao.faltam !== null && (
                        <span className="text-muted-foreground">
                          · faltam <strong className="font-mono text-foreground">{formatBRL(minhaPosicao.faltam)}</strong> para o {minhaPosicao.posicao - 1}º
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-3">
                  {/* Situação dos acordos: tabular é o começo. A barra diz também
                      o que falta DEPOIS de tabular — marcar pago, reagendar a
                      parcela. Cada item da legenda filtra o extrato. Enquanto
                      os acordos não chegam, fica só tabulado × a tabular. */}
                  <SituacaoDosAcordos
                    total={dadosFiltrados.length}
                    tabulados={tabulados}
                    resumo={resumoSituacoes}
                    filtro={filtroSituacao}
                    onFiltrar={setFiltroSituacao}
                  />

                  {/* Direto × Extra — só quando há Extra; ver `temExtra`. */}
                  {vinculos.qtdExtra > 0 && (
                    <div>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">Direto × Extra</span>
                        <span className="text-[11px] text-muted-foreground">
                          {vinculos.qtdDireto} direto · {vinculos.qtdExtra} extra
                        </span>
                      </div>
                      <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full bg-primary/70" style={{ width: `${pctDireto}%` }} />
                        <div className="h-full bg-amber-500/80" style={{ width: `${100 - pctDireto}%` }} />
                      </div>
                      <div className="mt-1 flex justify-between gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-foreground/80">{formatBRL(vinculos.direto)}</span>
                        <span className="text-amber-700 dark:text-amber-400">{formatBRL(vinculos.extra)}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {recorte.modo !== 'dia' && (
                <FitaDoMes
                  className="mt-4 border-t border-border/60 pt-3"
                  dias={fitaDoMes}
                  hojeISO={hojeISO}
                  selecionado={diaDaFita}
                  onSelecionar={dia => {
                    setFiltroInicio(dia ?? '');
                    setFiltroFim(dia ?? '');
                  }}
                />
              )}
            </section>

            {/* Busca, e o dia escolhido na fita. O «Período: início até fim»
                que morava aqui saiu em 25/10/2026: repetia a lente Período do
                topo. Para um dia, a fita; para uma janela, a lente. */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(filtroInicio || filtroFim) && (
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/[0.06] py-0.5 pl-2.5 pr-1 text-xs text-foreground">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {filtroInicio === filtroFim
                    ? new Date(filtroInicio + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
                    : `${filtroInicio || '…'} até ${filtroFim || '…'}`}
                  <span className="text-muted-foreground">· {dadosFiltrados.length} de {dados.length}</span>
                  <Button size="icon" variant="ghost" className="h-6 w-6 rounded-full text-muted-foreground"
                    aria-label="Mostrar o recorte inteiro" onClick={limparFiltro}>
                    <X className="h-3 w-3" />
                  </Button>
                </span>
              )}
              <CampoBuscaAnalitico
                valor={busca} onMudar={setBusca}
                placeholder={tenant.isPaguePlay ? 'Buscar código ou cliente...' : 'Buscar NR, cliente ou empresa...'}
                className="sm:ml-auto"
              />
            </div>

            {/* Também quando quem esvaziou a lista foi a LENTE: no recorte Dia
                sem filtro à mão, a condição antiga não cobria nada e a tela
                ficava com os cards zerados e um vão branco no lugar da lista. */}
            {dadosFiltrados.length === 0 && (
              <div className="rounded-xl border border-dashed border-border py-8 text-center text-muted-foreground">
                <p className="text-sm">
                  {recorte.modo === 'dia'
                    ? 'Nenhum recebimento seu neste dia.'
                    : 'Nenhum recebimento no período selecionado.'}
                </p>
              </div>
            )}

            {dadosFiltrados.length > 0 && linhasDaTabela.length === 0 && (
              <div className="rounded-xl border border-dashed border-border py-8 text-center text-muted-foreground">
                <p className="text-sm">Nenhum recebimento com «{busca.trim()}» neste período.</p>
                <Button size="sm" variant="ghost" className="mt-2 h-8 gap-1 text-xs" onClick={() => setBusca('')}>
                  <X className="h-3 w-3" /> Limpar busca
                </Button>
              </div>
            )}

            {linhasDaTabela.length > 0 && (
              <ExtratoRecebimentos
                linhas={linhasDaTabela}
                mostrarHO={mostrarHO}
                hojeISO={hojeISO}
                situacoes={situacoes}
                status={filtroSituacao}
                onStatus={setFiltroSituacao}
                renderAcao={linha => (
                  <TabulacaoCell
                    linha={linha} empresaId={empresaId}
                    operadorId={operadorId} operadorNome={operadorNome}
                    onAbrirNovoAcordo={onAbrirNovoAcordo}
                    onVerAcordo={onVerAcordo}
                    onRefetch={() => { setForceRender(v => v + 1); recarregarSituacoes(); onRefetch(); }}
                  />
                )}
              />
            )}
          </div>
        )
      )}

      {/* ── Aba: Ranking ──────────────────────────────────────────────────── */}
      {podeVerRanking && abaOp === 'ranking' && (
        <div className="space-y-4">
          {loadingRanking ? (
            <div className="space-y-2 animate-pulse">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 bg-muted rounded-lg" />)}
            </div>
          ) : ranking.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-sm">Nenhum dado para exibir neste mês.</p>
            </div>
          ) : (
            <RankingView resumos={ranking} destaqueOperadorId={operadorId} operadoresOcultos={operadoresOcultos} fotos={fotos} />
          )}
        </div>
      )}

      {/* ── Aba: Formas de pagamento ──────────────────────────────────────
          O MESMO componente da visão de líder, em modo individual. Sem
          `setorId` e sem equipes: o servidor já entregou só as linhas desta
          pessoa, e passar um setor aqui pediria à tela um recorte que os dados
          não têm — devolvendo vazio como se ela não tivesse recebido nada. */}
      {podeVerFormas && abaOp === 'formas' && (
        <Suspense fallback={(
          <div className="space-y-2 animate-pulse">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 bg-muted rounded-lg" />
            ))}
          </div>
        )}>
        <FormasPagamento
          empresaId={empresaId}
          mes={mes}
          setorId={null}
          isPaguePlay={mostrarHO}
          mostrarHO={mostrarHO}
          equipes={[]}
          resumos={resumoProprio}
          vinculos={semVinculos}
          equipeId={null}
          onEquipeChange={() => {}}
          individual
        />
        </Suspense>
      )}
    </div>
  );
}

// ── O bloco «Situação dos acordos» do resumo ────────────────────────────────

interface ItemSituacao {
  chave: FiltroStatus;
  rotulo: string;
  qtd: number;
  /** Classe de fundo do trecho da barra e do ponto da legenda. */
  cor: string;
  Icone?: typeof ListChecks;
}

function SituacaoDosAcordos({
  total, tabulados, resumo, filtro, onFiltrar,
}: {
  total: number;
  tabulados: number;
  /** `null` enquanto os acordos não chegaram: só tabulado × a tabular. */
  resumo: { a_tabular: number; marcar_pago: number; reagendar: number; em_dia: number } | null;
  filtro: FiltroStatus;
  onFiltrar: (f: FiltroStatus) => void;
}) {
  const itens: ItemSituacao[] = resumo
    ? [
        { chave: 'em_dia',      rotulo: 'Em dia',      qtd: resumo.em_dia,      cor: 'bg-success' },
        { chave: 'marcar_pago', rotulo: 'Marcar pago', qtd: resumo.marcar_pago, cor: 'bg-rose-500', Icone: CircleDollarSign },
        { chave: 'reagendar',   rotulo: 'Reagendar',   qtd: resumo.reagendar,   cor: 'bg-sky-500', Icone: CalendarClock },
        { chave: 'a_tabular',   rotulo: 'A tabular',   qtd: resumo.a_tabular,   cor: 'bg-warning' },
      ]
    : [
        { chave: 'tabulados', rotulo: 'Tabulados', qtd: tabulados,         cor: 'bg-success' },
        { chave: 'a_tabular', rotulo: 'A tabular', qtd: total - tabulados, cor: 'bg-warning' },
      ];
  const pendentes = resumo ? resumo.a_tabular + resumo.marcar_pago + resumo.reagendar : total - tabulados;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <ListChecks className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          {resumo ? 'Situação dos acordos' : 'Tabulados'}
        </span>
        <span className="font-mono tabular-nums">
          <strong className="text-success">{tabulados}</strong>
          <span className="text-muted-foreground">/{total} tabulados</span>
        </span>
      </div>

      <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        {itens.filter(i => i.qtd > 0).map(i => (
          <div key={i.chave} className={cn('h-full transition-[width] duration-500', i.cor)}
            style={{ width: `${total ? (i.qtd / total) * 100 : 0}%` }} />
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {itens.filter(i => i.qtd > 0).map(i => {
          const ligado = filtro === i.chave;
          return (
            <button key={i.chave} type="button" aria-pressed={ligado}
              onClick={() => onFiltrar(ligado ? 'todos' : i.chave)}
              title={ligado ? 'Mostrar todos no extrato' : `Filtrar o extrato: ${i.rotulo}`}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                ligado
                  ? 'border-primary/40 bg-primary/10 text-foreground'
                  : 'border-border bg-background/60 text-muted-foreground hover:text-foreground',
              )}>
              {i.Icone
                ? <i.Icone className="h-3 w-3 shrink-0" aria-hidden="true" />
                : <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', i.cor)} aria-hidden="true" />}
              {i.rotulo}
              <strong className="font-mono tabular-nums text-foreground">{i.qtd}</strong>
            </button>
          );
        })}
      </div>

      <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
        {total === 0
          ? 'Nada no recorte.'
          : pendentes === 0
            ? (resumo ? 'Tudo tabulado, pago e reagendado.' : 'Tudo tabulado.')
            : resumo && resumo.a_tabular === 0
              ? <>Tudo tabulado. Falta
                  {resumo.marcar_pago > 0 && <> marcar <strong className="text-foreground">{resumo.marcar_pago}</strong> como pago</>}
                  {resumo.marcar_pago > 0 && resumo.reagendar > 0 && ' e'}
                  {resumo.reagendar > 0 && <> reagendar <strong className="text-foreground">{resumo.reagendar}</strong> {resumo.reagendar === 1 ? 'parcelado' : 'parcelados'}</>}
                  {' '}— o botão «Ver acordo» da linha leva até lá.</>
              : <>Toque numa situação para filtrar o extrato.</>}
      </p>
    </div>
  );
}
