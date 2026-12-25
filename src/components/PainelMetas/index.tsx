/**
 * PainelMetas — o corpo do painel de métricas do Dashboard.
 *
 * Substitui o conteúdo antigo (cards soltos + dois gráficos) em vez de somar
 * mais um bloco à tela. A faixa "Dados Analíticos" continua sendo o cabeçalho,
 * com o seletor de mês — este componente é o que vem abaixo dela, e por isso
 * recebe o `mes` de fora em vez de ter um seletor próprio: duas navegações de
 * mês na mesma área é como os dois lados saem de sincronia.
 *
 * Divisão de trabalho:
 *   `usePainelMetas`  decide os números (e delega escopo e matemática)
 *   este arquivo      decide o que aparece
 *   `CardsMetas` e `EvolucaoDiaria`  desenham
 */

import { FalhaNaLeitura } from '@/components/FalhaNaLeitura';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FileSpreadsheet, ChevronDown, ChevronUp, CalendarClock } from 'lucide-react';
import { getTodayISO } from '@/lib/index';
import { SkeletonCard } from '@/components/AnalyticsPanel/SubComponents';
import { usePainelMetas } from '@/hooks/usePainelMetas';
import { useAuth } from '@/hooks/useAuth';
import { useTenant } from '@/lib/tenant-config';
import { useMinhaComissao } from '@/services/comissao/useMinhaComissao';
import { temCardComissao } from '@/services/comissao/temCardComissao';
import { CardComissaoDashboard } from '@/components/Comissao/CardComissaoDashboard';
import type { UnidadeValor } from '@/lib/unidadeValor';
import {
  lerAlvoProjecao, gravarAlvoProjecao, type NivelMeta,
} from '@/lib/alvoProjecao';
import { FaixaDiasUteis } from './FaixaDiasUteis';
import { CardsMetas } from './CardsMetas';
import { CardMetaDupla } from './CardMetaDupla';
import { EvolucaoDiaria } from './EvolucaoDiaria';

interface PainelMetasProps {
  /** Mês em análise — controlado pelo cabeçalho "Dados Analíticos". */
  mes: string;
  /** Os MESMOS filtros que o painel de cima usa para resolver o escopo. */
  setorFiltro?: string | null;
  equipeFiltroExterno?: string | null;
  operadorFiltroExterno?: string | null;
  /** Divisão do setor em foco (05/11/2026). */
  divisaoFiltro?: string | null;
  temLogicaDiretoExtra?: boolean;
  /**
   * H.O. ou bruto. Vem de fora pelo mesmo motivo que o `mes`: o alternador
   * mora na faixa "Dados Analíticos", que é o cabeçalho deste painel. Dois
   * controles da mesma coisa em alturas diferentes é como os lados divergem.
   */
  unidade?: UnidadeValor;
  /**
   * Cards que sobreviveram do painel antigo (Agendado, Não Pagos, Ticket
   * médio…). Ficam recolhidos: são úteis, mas competiriam com os números de
   * meta, que são o motivo desta tela existir.
   */
  secundarios?: React.ReactNode;
}

export function PainelMetas({
  mes,
  setorFiltro,
  equipeFiltroExterno,
  operadorFiltroExterno,
  divisaoFiltro,
  temLogicaDiretoExtra = false,
  unidade,
  secundarios,
}: PainelMetasProps) {
  const [secundariosAbertos, setSecundariosAbertos] = useState(false);

  const dados = usePainelMetas({
    mes,
    setorId:    setorFiltro,
    equipeId:   equipeFiltroExterno,
    operadorId: operadorFiltroExterno,
    divisaoId:  divisaoFiltro,
    temLogicaDiretoExtra,
    unidade,
  });

  /*
   * Comissão ao lado do «Progresso da meta» (pedido de 14/09/2026).
   *
   * Só com a PRÓPRIA pessoa em tela: `useMinhaComissao` conta a comissão de
   * quem está logado, e ao lado da meta de um setor ou de outro operador ela
   * responderia a pergunta errada. A liderança consulta a dos operadores na aba
   * Comissão da tela de Metas. A chave `dashboard_comissao` é conferida no hook.
   *
   * Sem meta ou sem configuração no mês não há card: um R$ 0,00 ali pareceria
   * resultado — a mesma regra dos outros cards desta grade. A exceção é quem
   * tem bônus (16/09/2026): o card aparece para mostrá-lo.
   */
  const { perfil } = useAuth();
  const isPaguePlay = useTenant().isPaguePlay;
  const comissaoDaPessoa = !!perfil?.id && dados.operadorEmTela === perfil.id;
  const comissao = useMinhaComissao({ aberto: comissaoDaPessoa && !dados.carregando, mes });
  const resultadoComissao = comissao.podeVer && comissaoDaPessoa ? comissao.resultado : null;
  const mostraComissao = temCardComissao(resultadoComissao);

  /*
   * Projeção pela 1ª, 2ª, 3ª ou 4ª meta (pedido de 05/10/2026).
   *
   * A escolha mora AQUI, e não no card, porque duas peças a seguem: os cards
   * de ritmo e a régua «Meta diária» do gráfico de evolução. Se cada um
   * guardasse a sua, o gráfico cobraria a 1ª meta ao lado de um card falando
   * da 3ª. Fica lembrada no aparelho, por pessoa (`lib/alvoProjecao.ts`).
   *
   * Mês sem a meta escolhida (ou escopo de equipe/setor, que não tem degraus)
   * cai na 1ª sem apagar a escolha: no mês em que ela existir, volta a valer.
   */
  const [alvoProjecao, setAlvoProjecao] = useState<NivelMeta>(() => lerAlvoProjecao(perfil?.id));
  useEffect(() => { setAlvoProjecao(lerAlvoProjecao(perfil?.id)); }, [perfil?.id]);
  const escolherAlvo = (nivel: NivelMeta) => {
    setAlvoProjecao(nivel);
    gravarAlvoProjecao(perfil?.id, nivel);
  };
  // A mesma regra do `CardsMetas`: sem a 1ª meta não há projeção nenhuma.
  const projecaoEmTela = dados.projecao && alvoProjecao > 1
    ? (dados.projecoesMetasExtras[alvoProjecao - 2] ?? dados.projecao)
    : dados.projecao;

  if (dados.carregando) {
    return (
      <div className="space-y-3">
        <div className="h-9 rounded-lg bg-muted/30 animate-pulse" />
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(190px,1fr))]">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="h-[270px] rounded-xl bg-muted/25 animate-pulse" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-3"
      data-tour="meta-progresso"
    >
      <FaixaDiasUteis
        passados={dados.diasUteisPassados}
        restantes={dados.diasUteisRestantes}
        total={dados.diasUteisTotal}
      />

      {/* Relatório ausente: a régua do mês continua útil, o resto não. Uma
          parede de R$ 0,00 pareceria desempenho ruim, e não falta de dado. */}
      {dados.erro ? (
        <div className="rounded-xl border border-border bg-muted/20">
          <FalhaNaLeitura oQue="os recebimentos do mês" aoTentar={dados.tentarDeNovo} tentando={dados.tentando} />
        </div>
      ) : dados.semRelatorio ? (
        <div className="flex items-start gap-2.5 px-4 py-4 rounded-xl border border-border bg-muted/20">
          <FileSpreadsheet className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold text-foreground">
              Nenhum recebimento importado neste mês
            </p>
            <p className="text-muted-foreground">
              Os números aparecem assim que o relatório analítico for importado.
              Enquanto isso, a contagem de dias úteis acima já vale.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* O aviso de «recebimento ainda não tabulado» saiu em 08/09/2026.
              O número que ele mostrava não era acionável a partir daqui — a
              tabulação acontece na aba Analítico, que já lista pagamento por
              pagamento o que falta. Aqui ele só ocupava a primeira dobra do
              painel de metas com uma pendência de outra tela. */}
          <CardsMetas
            dados={dados}
            mes={mes}
            alvoProjecao={alvoProjecao}
            onEscolherAlvo={escolherAlvo}
            slotComissao={mostraComissao && resultadoComissao ? (
              <CardComissaoDashboard
                resultado={resultadoComissao}
                isPaguePlay={isPaguePlay}
                mesFechado={!dados.noMesAtual}
                mes={mes}
                nome={perfil?.nome ?? 'Minha comissão'}
              />
            ) : null}
          />

          {/* Só para quem tem meta indireta ligada. O card grande acima já
              mostra a SOMA das duas frentes — este diz de onde ela vem. */}
          <CardMetaDupla
            dupla={dados.metaDupla}
            rotuloUnidade={dados.unidade === 'ho' ? 'H.O.' : 'valor bruto'}
          />

          <EvolucaoDiaria
            porDia={dados.porDia}
            agendadoPorDia={dados.agendadoPorDia}
            feriados={dados.feriados}
            mes={mes}
            unidade={dados.unidade}
            metaDiaria={projecaoEmTela?.metaDiaria ?? null}
            // Mês fechado não tem "hoje" para destacar. `getTodayISO` e não
            // `new Date()`: o dia tem que ser o de São Paulo, não o da máquina.
            diaDeHoje={dados.noMesAtual ? Number(getTodayISO().slice(8, 10)) : null}
          />
        </>
      )}

      {secundarios && (
        <div className="space-y-3">
          {/*
            Era um link de 11px em `text-muted-foreground`, indistinguível de
            legenda: quem não sabia que existia não achava. Vira um alvo de
            largura inteira, com area de toque de dedo e contraste de card.
          */}
          <button
            type="button"
            onClick={() => setSecundariosAbertos(v => !v)}
            aria-expanded={secundariosAbertos}
            className="group flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left shadow-sm transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CalendarClock className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">
                Agendamentos e conversão
              </span>
              <span className="block text-xs text-muted-foreground">
                {secundariosAbertos
                  ? 'Clique para ocultar'
                  : 'Agendado por dia, taxa de conversão e quebra por tipo'}
              </span>
            </span>
            {secundariosAbertos
              ? <ChevronUp className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
              : <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />}
          </button>
          {secundariosAbertos && secundarios}
        </div>
      )}
    </motion.div>
  );
}
