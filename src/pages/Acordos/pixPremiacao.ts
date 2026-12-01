/**
 * pixPremiacao.ts — quanto ainda sai para quem DOBROU a comissão.
 *
 * ## A pergunta que faltava
 *
 * A tela sabia dizer «comissão aprovada» e «já pago». Não sabia dizer o que a
 * operação pergunta toda semana: *quanto ainda sai para esta pessoa?* Quem
 * precisava disso abria a lista, filtrava por operador, somava as linhas pagas
 * de cabeça e subtraía. Toda semana, para cada nome.
 *
 * E errava para mais no caso que mais custa: a **dobra** aparecia como o total
 * do mês, não como o resto. «R$ 2.000,00» com R$ 1.000,00 já pagos, e quem
 * lesse pagaria duas vezes.
 *
 * ## Só a dobra entra
 *
 * `painelPremiacoes` lista exclusivamente quem cumpriu os dois requisitos. O
 * pagamento de quem não dobrou já é controlado linha a linha na própria lista
 * do Pix automático, e repeti-lo aqui era um segundo lugar dizendo a mesma
 * coisa. Ver o cabeçalho daquela função.
 *
 * ## A dobra precisa da meta de RECEBIMENTO, não só dos acordos
 *
 * São dois requisitos, e é fácil esquecer o segundo: a quantidade de acordos
 * Pix no mês **e** a meta de recebimento batida. Sem a meta de recebimento na
 * mão, `calcularDobraComissao` responde «não dobrou» — corretamente, porque
 * afirmar que dobrou sem ter contra o que comparar seria prometer dinheiro que
 * ninguém conferiu.
 *
 * Foi exatamente o que aconteceu na primeira versão deste painel: ele passava
 * a meta de ACORDOS por setor e não passava a de recebimento por pessoa, e por
 * isso mostrava a comissão simples de quem tinha direito ao dobro. Quem
 * chamar `painelPremiacoes` sem `metaPorOperador` vai ver o mesmo — é o
 * comportamento conservador, e é por isso que ele está escrito aqui.
 *
 * ## O que NÃO entra aqui
 *
 * **Desempenho.** `comissaoDe` continua sendo a comissão pura, e é ela que
 * manda no ranking de produção, no contador de acordos e na meta.
 *
 * **A divergência.** Ela tem fluxo próprio: a liderança anota o saldo e o
 * carimba num acordo aprovado pela ação «Corrigir valor», e aí ele entra no
 * pagamento por `valorAPagarDe`. Este painel mostrou o saldo em aberto numa
 * coluna durante um dia e a coluna saiu a pedido do Cleber em 02/09/2026: com
 * o acerto já acontecendo do outro lado, o número aqui virava um segundo lugar
 * dizendo a mesma coisa — e uma linha de «−R$ 17,50» para quem tinha R$ 0,00
 * de premiação parecia dívida nova, não acerto pendente.
 *
 * ## O acerto sai de `jaPago` (09/09/2026)
 *
 * Até aqui `jaPago` somava as linhas pagas por `valorAPagarDe`, que já traz o
 * acerto dentro. Como `falta = premiacao − jaPago`, o acerto era **descontado
 * da premiação do mês**: quem recebeu R$ 50,00 de correção de agosto passava a
 * receber R$ 50,00 a menos de premiação de setembro — o mesmo acerto cobrado
 * duas vezes, e no lugar onde ninguém procuraria por ele.
 *
 * Agora `jaPago` conta só COMISSÃO (`comissaoDe`) e o carimbo mensal, e o
 * acerto aparece separado em `ajustesPagos`. A premiação passa a fechar com a
 * regra que a operação enuncia: comissão do mês, dobrada quando dobra, menos o
 * que já saiu por ela.
 *
 * ## Conferência (30/11/2026)
 *
 * Três defeitos faziam a aba discordar de si mesma e do card do operador:
 *
 *   1. **A conta seguia os filtros de Registros.** O painel recebia a lista já
 *      filtrada por status, pagamento, período e busca. Filtrar «Pendentes» em
 *      Registros e abrir a Premiação zerava a comissão de todo mundo; filtrar
 *      «Pagos» sumia com quem ainda não tinha recebido. Agora o recorte (setor,
 *      equipe, operador) só decide QUEM aparece; a conta de cada pessoa usa o
 *      mês inteiro dela — a mesma base do card «Comissão dobrada» que ela vê.
 *   2. **«Pago» escondia diferença.** Marcada a premiação, a pessoa ia para
 *      «Quitados» mesmo quando um acordo aprovado DEPOIS do clique aumentava a
 *      premiação. O cartão dizia «Premiação quitada» e «Falta pagar R$ 40,00»
 *      lado a lado. Agora isso é a situação `diferenca`, conta como «a pagar» e
 *      o botão paga só a diferença.
 *   3. **O total de «Falta pagar» descontava quem recebeu a mais.** Um negativo
 *      de uma pessoa reduzia o que falta pagar às outras. Agora o total soma só
 *      o que falta, e o que saiu a mais vem à parte (`pagoAMais`).
 *
 * ## A premiação paga só a DOBRA (01/12/2026)
 *
 * O botão «Pagar» gravava o `falta` inteiro: a dobra MAIS os acordos aprovados
 * ainda não pagos em Registros. Minutos depois esses acordos eram marcados como
 * pagos em Registros e contavam duas vezes — nove pessoas «saíram a mais» no
 * fechamento de novembro, e os 29 acordos batiam ao centavo com a diferença.
 *
 * Agora o que falta vem em duas partes, e cada uma tem um lugar só para pagar:
 * `faltaDobra` sai daqui, `faltaAcordos` sai em Registros. A ordem dos cliques
 * deixa de importar. Acordo pago que não conta na comissão (desaprovado depois)
 * continua descontando — da dobra, que é o que ainda pode descontar.
 *
 * Cada linha traz também os `alertas` da conferência — o que alguém precisa
 * olhar antes de pagar — e `acordosDaPremiacao` dá o extrato linha a linha que
 * o Excel usa para refazer a conta por fórmula.
 */
import type { PixAutoAcordo } from '@/services/pix_automatico.service';
import { comissaoDe } from '@/services/pix_automatico.service';
import { calcularDobraComissao, type MetaRecebimentoDobra } from './pixAutomaticoView';
import type { MesRef } from '@/lib/mesReferencia';
import { noMesPix } from '@/lib/mesPix';

/** Duas casas, sempre — somar centavos em ponto flutuante escorrega. */
function centavos(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * O carimbo mensal da premiação, como o painel o entrega.
 *
 * `valorPago` NULL numa linha PAGA é o legado da migration 20260831203244,
 * quando o pagamento era só um booleano: não dá para saber quanto saiu, e o
 * único significado honesto é "quitou o que faltava". Ler assim preserva o
 * trabalho de quem já marcou pagamentos antes desta versão — o contrário seria
 * reabrir dívidas que a operação considera pagas.
 */
export interface PagamentoMensalPremiacao {
  pago: boolean;
  valorPago?: number | null;
}

/**
 * Em que pé está a premiação de uma pessoa.
 *
 *   a_pagar ..... ainda não marcada, e há o que pagar
 *   diferenca ... marcada como paga, mas a dobra cresceu depois do clique
 *   acordos ..... a dobra está resolvida; faltam acordos, pagos em Registros
 *   quitada ..... o que saiu é o que era devido
 *   pago_a_mais . saiu mais do que a premiação (acerto pelo saldo de divergência)
 */
export type SituacaoPremiacao = 'a_pagar' | 'diferenca' | 'acordos' | 'quitada' | 'pago_a_mais';

export const ROTULO_SITUACAO: Record<SituacaoPremiacao, string> = {
  a_pagar: 'A pagar',
  diferenca: 'Diferença a pagar',
  acordos: 'Faltam acordos',
  quitada: 'Quitada',
  pago_a_mais: 'Pago a mais',
};

/** Um ponto da conferência: `alerta` pede ação antes de pagar; `info` só explica. */
export interface AlertaPremiacao {
  tom: 'alerta' | 'info';
  texto: string;
}

export interface Premiacao {
  operadorId: string;
  nome: string;

  // ── Os dois requisitos, para quem confere ──
  /** Acordos Pix feitos no mês (pendente + aprovado). */
  feitos: number;
  /** Quantos acordos o setor exige. */
  metaAcordos: number;
  /** Meta de recebimento do mês. `null` = não definida. */
  metaValor: number | null;
  /** Recebido no mês pelo analítico. `null` = não carregou. */
  recebidoMes: number | null;

  /** Comissão aprovada do mês, SEM dobra. É a base da conta. */
  comissao: number;
  /** Os dois requisitos da dobra fecharam? */
  dobrou: boolean;
  /** O extra que a dobra paga: a comissão de novo. Zero quando não dobrou. */
  bonus: number;
  /** O que a pessoa tem direito a receber no mês: comissão + bônus. */
  premiacao: number;

  /**
   * O que já saiu POR CONTA DESTE MÊS: a comissão das linhas marcadas como
   * pagas MAIS o pagamento mensal da premiação.
   *
   * NÃO inclui o acerto de divergência carimbado nas linhas — ver
   * `ajustesPagos` e o cabeçalho deste arquivo.
   */
  jaPago: number;

  /**
   * O acerto de divergência que saiu junto dos pagamentos do mês.
   *
   * Informativo, e fora de `jaPago` de propósito: é dívida de OUTRO mês sendo
   * quitada (ou desconto de um pagamento a maior), não premiação deste. Somado
   * a `jaPago`, ele reduzia o «falta pagar» — quem recebeu +R$ 50,00 de
   * correção passava a receber R$ 50,00 a menos de premiação, que é cobrar
   * duas vezes o mesmo acerto.
   *
   * Positivo: saiu a mais neste mês para quitar o que a empresa devia.
   * Negativo: saiu a menos, descontando o que a empresa tinha pago a mais.
   */
  ajustesPagos: number;

  /** A comissão das linhas marcadas como pagas em Registros. */
  pagoNasLinhas: number;

  /** Só a parte paga pelo carimbo mensal da premiação. */
  pagoNaPremiacao: number;

  /** A premiação do mês está marcada como paga? */
  premiacaoPaga: boolean;

  /** O carimbo é anterior ao valor gravado: lido como quitação do que faltava. */
  carimboSemValor: boolean;

  /**
   * O que ainda sai: premiação − já pago.
   *
   * Pode ficar NEGATIVO, e o sinal é informação: já saiu mais do que era
   * devido. Zerar aqui esconderia justamente o caso que precisa de decisão.
   */
  falta: number;

  /**
   * A parte de `falta` que se paga AQUI: a dobra − o carimbo − o que saiu em
   * acordo que não conta na comissão. Negativo: o carimbo passou da dobra.
   */
  faltaDobra: number;

  /** A parte que se paga em Registros: comissão aprovada ainda não paga. */
  faltaAcordos: number;

  /** Ver `SituacaoPremiacao`. */
  situacao: SituacaoPremiacao;

  /** Acordos do mês ainda sem avaliação — se aprovados, a premiação sobe. */
  pendentes: { qtd: number; comissao: number };

  /** Linhas pagas e depois desaprovadas: o dinheiro saiu, a comissão não conta. */
  pagasDesaprovadas: { qtd: number; comissao: number };

  /** O que conferir antes de pagar. Ver `alertasDaPremiacao`. */
  alertas: AlertaPremiacao[];
}

/** Tolerância de meio centavo, a mesma do painel. */
const MEIO_CENTAVO = 0.005;

export function situacaoDaPremiacao(
  l: Pick<Premiacao, 'falta' | 'faltaDobra' | 'premiacaoPaga'>,
): SituacaoPremiacao {
  if (l.falta > MEIO_CENTAVO) {
    if (l.faltaDobra <= MEIO_CENTAVO) return 'acordos';
    return l.premiacaoPaga ? 'diferenca' : 'a_pagar';
  }
  if (l.falta < -MEIO_CENTAVO) return 'pago_a_mais';
  return 'quitada';
}

/** Nada mais a pagar (quitada, ou já saiu a mais). */
export function premiacaoQuitada(l: Pick<Premiacao, 'situacao'>): boolean {
  return l.situacao === 'quitada' || l.situacao === 'pago_a_mais';
}

const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O que a conferência aponta numa linha da premiação. */
function alertasDaPremiacao(l: Omit<Premiacao, 'alertas'>): AlertaPremiacao[] {
  const a: AlertaPremiacao[] = [];
  if (l.situacao === 'diferenca') {
    a.push({
      tom: 'alerta',
      texto: `Marcada como paga com ${brl(l.pagoNaPremiacao)}, mas a dobra cresceu depois: falta ${brl(l.faltaDobra)}.`,
    });
  }
  if (l.situacao === 'pago_a_mais') {
    // O carimbo passou da dobra: pode ser o mesmo acordo gravado duas vezes.
    const carimboPassou = l.premiacaoPaga && l.pagoNaPremiacao > l.bonus + MEIO_CENTAVO;
    a.push({
      tom: 'alerta',
      texto: carimboPassou
        ? `Consta ${brl(-l.falta)} a mais: a premiação foi gravada com ${brl(l.pagoNaPremiacao)} e a dobra é ${brl(l.bonus)}. Se os acordos foram pagos uma vez só, desfaça e pague de novo; se saiu mesmo a mais, acerte pelo saldo de divergência.`
        : `Saiu ${brl(-l.falta)} a mais que a premiação — acertar pelo saldo de divergência.`,
    });
  }
  // Carimbo de antes de 01/12/2026, com acordos dentro e ainda abertos em
  // Registros: marcá-los lá contaria o mesmo dinheiro duas vezes.
  const acordosNoCarimbo = l.premiacaoPaga && !l.carimboSemValor
    ? Math.min(centavos(l.pagoNaPremiacao - l.bonus), l.faltaAcordos)
    : 0;
  if (acordosNoCarimbo > MEIO_CENTAVO) {
    a.push({
      tom: 'alerta',
      texto: `A premiação gravada já inclui ${brl(acordosNoCarimbo)} de acordos abertos em Registros. Para não contar duas vezes, desfaça, pague de novo (grava só a dobra) e marque esses acordos sem pagá-los outra vez.`,
    });
  }
  if (l.pagasDesaprovadas.qtd > 0) {
    a.push({
      tom: 'alerta',
      texto: `${plural(l.pagasDesaprovadas.qtd, 'acordo pago e depois desaprovado', 'acordos pagos e depois desaprovados')}: ${brl(l.pagasDesaprovadas.comissao)} contam no já pago.`,
    });
  }
  if (l.pendentes.qtd > 0) {
    a.push({
      tom: 'info',
      texto: `${plural(l.pendentes.qtd, 'acordo pendente', 'acordos pendentes')}: aprovados, a premiação sobe até ${brl(l.pendentes.comissao * 2)}.`,
    });
  }
  if (l.carimboSemValor) {
    a.push({
      tom: 'info',
      texto: 'Pagamento antigo, sem valor gravado — lido como quitação do que faltava.',
    });
  }
  if (Math.abs(l.ajustesPagos) >= MEIO_CENTAVO) {
    a.push({
      tom: 'info',
      texto: `Acerto de divergência de ${l.ajustesPagos > 0 ? '+' : '−'}${brl(Math.abs(l.ajustesPagos))} pago junto, fora da premiação.`,
    });
  }
  return a;
}

/**
 * A premiação de UMA pessoa no mês.
 *
 * `metaRecebimento` é o que decide a dobra. Sem ele a dobra não acontece —
 * ver o cabeçalho.
 */
export function premiacaoDoOperador(p: {
  operadorId: string;
  nome: string;
  itens: readonly PixAutoAcordo[];
  pctPorSetor: Record<string, number>;
  mes: MesRef;
  metaRecebimento?: MetaRecebimentoDobra;
  metaPorSetor?: Record<string, number>;
  /** O carimbo mensal, quando existir. Ver `PagamentoMensalPremiacao`. */
  pagamentoMensal?: PagamentoMensalPremiacao;
}): Premiacao {
  const doMes = p.itens.filter(
    i => i.operador_id === p.operadorId && noMesPix(i.criado_em, p.mes),
  );

  const dobra = calcularDobraComissao(
    [...p.itens], p.operadorId, p.pctPorSetor, p.mes,
    p.metaRecebimento, p.metaPorSetor ?? {},
  );

  const comissao  = centavos(dobra.comissao);
  const bonus     = centavos(dobra.bonus);
  const premiacao = centavos(dobra.comissaoFinal);

  /*
   * O que já saiu conta o MÊS TODO, inclusive linha desaprovada que chegou a
   * ser paga: dinheiro que saiu do caixa saiu, e a régua aqui não é mérito, é
   * extrato.
   *
   * `comissaoDe`, e não `valorAPagarDe`: aqui a pergunta é quanto da PREMIAÇÃO
   * DESTE MÊS já foi pago, e o acerto de divergência não é premiação deste mês
   * — é dívida de outro. Com ele dentro, `falta` descontava o acerto da
   * premiação, e quem recebeu R$ 50,00 de correção recebia R$ 50,00 a menos do
   * que tinha direito. O acerto continua visível, em `ajustesPagos`.
   */
  const pagas = doMes.filter(i => i.pago);
  const pagoNasLinhas = centavos(
    pagas.reduce((s, i) => s + comissaoDe(i, p.pctPorSetor), 0),
  );
  const ajustesPagos = centavos(
    pagas.reduce((s, i) => s + (Number(i.ajuste_valor) || 0), 0),
  );

  /*
   * O carimbo mensal também é dinheiro que saiu.
   *
   * Sem ele nesta conta, o painel mostrava "Pago" no switch e "Falta pagar
   * R$ 412,30" na mesma linha — dois números para o mesmo fato, discordando.
   * Sem valor gravado (linha antiga), o carimbo vale pelo que faltava: é o
   * único significado que não inventa número nem reabre pagamento feito.
   */
  const premiacaoPaga = p.pagamentoMensal?.pago === true;
  const carimboSemValor = premiacaoPaga && p.pagamentoMensal?.valorPago == null;
  const pagoNaPremiacao = premiacaoPaga
    ? centavos(p.pagamentoMensal?.valorPago
        ?? Math.max(premiacao - pagoNasLinhas, 0))
    : 0;

  const jaPago = centavos(pagoNasLinhas + pagoNaPremiacao);
  const falta = centavos(premiacao - jaPago);

  // Cada parte do que falta tem um lugar só para pagar — ver o cabeçalho.
  const pagoForaDaComissao = centavos(
    pagas.filter(i => i.status !== 'aprovado')
      .reduce((s, i) => s + comissaoDe(i, p.pctPorSetor), 0),
  );
  const faltaAcordos = centavos(comissao - (pagoNasLinhas - pagoForaDaComissao));
  const faltaDobra = centavos(falta - faltaAcordos);

  const pendentesLinhas = doMes.filter(i => i.status === 'pendente');
  const pagasDesaprovadasLinhas = pagas.filter(i => i.status === 'desaprovado');

  const semAlertas: Omit<Premiacao, 'alertas'> = {
    operadorId: p.operadorId,
    nome: p.nome,
    feitos: dobra.feitos,
    metaAcordos: dobra.meta,
    metaValor: dobra.metaValor,
    recebidoMes: dobra.recebidoMes,
    comissao,
    dobrou: dobra.atingiu,
    bonus,
    premiacao,
    jaPago,
    ajustesPagos,
    pagoNasLinhas,
    pagoNaPremiacao,
    premiacaoPaga,
    carimboSemValor,
    falta,
    faltaDobra,
    faltaAcordos,
    situacao: situacaoDaPremiacao({ falta, faltaDobra, premiacaoPaga }),
    pendentes: {
      qtd: pendentesLinhas.length,
      comissao: centavos(pendentesLinhas.reduce((s, i) => s + comissaoDe(i, p.pctPorSetor), 0)),
    },
    pagasDesaprovadas: {
      qtd: pagasDesaprovadasLinhas.length,
      comissao: centavos(pagasDesaprovadasLinhas.reduce((s, i) => s + comissaoDe(i, p.pctPorSetor), 0)),
    },
  };
  return { ...semAlertas, alertas: alertasDaPremiacao(semAlertas) };
}

/**
 * Quem aparece num recorte: as pessoas com linha no mês dentro de `recorte`.
 *
 * Separado da conta de propósito — ver «Conferência» no cabeçalho. O recorte
 * diz QUEM; a conta de cada um usa o mês inteiro dele.
 */
function pessoasDoRecorte(
  recorte: readonly PixAutoAcordo[],
  mes: MesRef,
  nomePorOperador?: Record<string, string>,
): Map<string, string> {
  const ids = new Map<string, string>();
  for (const i of recorte) {
    if (!noMesPix(i.criado_em, mes)) continue;
    if (!ids.has(i.operador_id)) {
      ids.set(i.operador_id, nomePorOperador?.[i.operador_id] ?? i.operador_nome ?? '—');
    }
  }
  return ids;
}

/**
 * A premiação de quem DOBROU — o painel do líder.
 *
 * ## O critério é a dobra, e não «tem saldo a pagar»
 *
 * A primeira versão listava todo mundo com premiação ou pagamento no mês
 * (`premiacao > 0 || jaPago > 0`), e isso fazia o painel repetir a tabela do Pix
 * automático com outro desenho: as mesmas pessoas, os mesmos valores, o mesmo
 * «falta pagar» que a lista de acordos já controla linha a linha.
 *
 * O que a lista de acordos NÃO sabe dizer é a dobra. Ela é mensal, cruza dois
 * requisitos (a quantidade de acordos Pix e a meta de recebimento) e nasce fora
 * de qualquer acordo individual — não existe linha onde carimbá-la. É esse o
 * pagamento que precisava de um lugar próprio, e é só ele que fica aqui.
 *
 * Quem não dobrou continua sendo pago pela lista de acordos, com o controle que
 * já existe lá. Mostrá-lo aqui de novo era um segundo lugar dizendo a mesma
 * coisa — o mesmo motivo pelo qual a coluna de divergência saiu em 02/09/2026.
 *
 * Ordenada por quem tem mais a receber; quem já está quitado cai para o fim: o
 * painel existe para dizer o que ainda falta pagar, e uma lista que começa pelos
 * zerados obriga a rolar para achar o trabalho.
 */
export function painelPremiacoes(p: {
  /** TODAS as linhas carregadas: a conta de cada pessoa usa o mês inteiro dela. */
  itens: readonly PixAutoAcordo[];
  /**
   * As linhas do recorte da tela (setor, equipe, operador) — decidem só QUEM
   * aparece. Omitido = `itens`. Nunca passe aqui a lista com filtro de status,
   * pagamento ou período: ver «Conferência» no cabeçalho.
   */
  recorte?: readonly PixAutoAcordo[];
  pctPorSetor: Record<string, number>;
  mes: MesRef;
  nomePorOperador?: Record<string, string>;
  /** Meta de recebimento por operador — é ela que decide a dobra. */
  metaPorOperador?: Record<string, MetaRecebimentoDobra>;
  metaPorSetor?: Record<string, number>;
  /** Carimbo mensal por operador. Ausente = premiação ainda não paga. */
  pagamentoPorOperador?: Record<string, PagamentoMensalPremiacao>;
}): Premiacao[] {
  const ids = pessoasDoRecorte(p.recorte ?? p.itens, p.mes, p.nomePorOperador);

  return [...ids.entries()]
    .map(([operadorId, nome]) => premiacaoDoOperador({
      operadorId, nome,
      itens: p.itens, pctPorSetor: p.pctPorSetor, mes: p.mes,
      metaRecebimento: p.metaPorOperador?.[operadorId],
      metaPorSetor: p.metaPorSetor,
      pagamentoMensal: p.pagamentoPorOperador?.[operadorId],
    }))
    // Só a dobra. Ver o cabeçalho desta função.
    .filter(l => l.dobrou)
    .sort((a, b) => b.falta - a.falta || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/**
 * O total do painel, para o cabeçalho não obrigar a somar de cabeça.
 *
 * `falta` soma só o que FALTA: quem recebeu a mais não desconta da dívida com
 * os outros. O que saiu a mais vem à parte, em `pagoAMais`. Por isso
 * `premiacao − jaPago = falta − pagoAMais`, e não `falta`.
 */
export function totalDoPainel(linhas: readonly Premiacao[]): {
  premiacao: number; comissao: number; jaPago: number; pagoNasLinhas: number;
  pagoNaPremiacao: number; ajustesPagos: number;
  falta: number; faltaDobra: number; pagoAMais: number; bonus: number; comDobra: number;
} {
  const soma = (f: (l: Premiacao) => number) => centavos(linhas.reduce((s, l) => s + f(l), 0));
  return {
    premiacao: soma(l => l.premiacao),
    comissao:  soma(l => l.comissao),
    jaPago:    soma(l => l.jaPago),
    pagoNasLinhas: soma(l => l.pagoNasLinhas),
    ajustesPagos: soma(l => l.ajustesPagos),
    pagoNaPremiacao: soma(l => l.pagoNaPremiacao),
    falta:     soma(l => Math.max(l.falta, 0)),
    faltaDobra: soma(l => Math.max(l.faltaDobra, 0)),
    pagoAMais: soma(l => Math.max(-l.falta, 0)),
    bonus:     soma(l => l.bonus),
    comDobra:  linhas.filter(l => l.dobrou).length,
  };
}

/** Uma linha do extrato de quem dobrou — o que o Excel usa para refazer a conta. */
export interface AcordoDaPremiacao {
  id: string;
  operadorId: string;
  nr: string;
  criadoEm: string;
  valor: number;
  status: PixAutoAcordo['status'];
  /** `comissaoDe`: % travado na aprovação, ou o valor fixo do setor. */
  comissao: number;
  /** Entra na comissão que dobra (aprovado). */
  contaNaPremiacao: boolean;
  pago: boolean;
  pagoEm: string | null;
  pagoPorNome: string | null;
  /** Acerto de divergência carimbado no pagamento — fora da premiação. */
  acerto: number;
  extra: boolean;
}

/**
 * O extrato do mês de UMA pessoa, linha a linha, na ordem em que entrou.
 *
 * As mesmas linhas de `premiacaoDoOperador`: a soma de `comissao` onde
 * `contaNaPremiacao` é a comissão da dobra, e onde `pago` é o `pagoNasLinhas`.
 */
export function acordosDaPremiacao(
  itens: readonly PixAutoAcordo[],
  operadorId: string,
  pctPorSetor: Record<string, number>,
  mes: MesRef,
): AcordoDaPremiacao[] {
  return itens
    .filter(i => i.operador_id === operadorId && noMesPix(i.criado_em, mes))
    .sort((a, b) => a.criado_em.localeCompare(b.criado_em))
    .map(i => ({
      id: i.id,
      operadorId: i.operador_id,
      nr: i.nr_cliente,
      criadoEm: i.criado_em,
      valor: Number(i.valor) || 0,
      status: i.status,
      comissao: comissaoDe(i, pctPorSetor),
      contaNaPremiacao: i.status === 'aprovado',
      pago: i.pago,
      pagoEm: i.pago_em,
      pagoPorNome: i.pago_por_nome,
      acerto: Number(i.ajuste_valor) || 0,
      extra: i.extra,
    }));
}

/**
 * A prova da conta: refaz comissão e «pago nas linhas» pelo extrato e compara.
 *
 * São dois caminhos de código (`calcularDobraComissao` e o extrato) chegando
 * ao mesmo número. É a mesma verificação que a coluna «Confere» do Excel faz
 * com fórmula, para o arquivo e a tela dizerem a mesma coisa.
 */
export function confereComExtrato(
  l: Pick<Premiacao, 'comissao' | 'pagoNasLinhas'>,
  extrato: readonly AcordoDaPremiacao[],
): boolean {
  const comissao = centavos(extrato.filter(a => a.contaNaPremiacao).reduce((s, a) => s + a.comissao, 0));
  const pago = centavos(extrato.filter(a => a.pago).reduce((s, a) => s + a.comissao, 0));
  return Math.abs(comissao - l.comissao) < MEIO_CENTAVO
      && Math.abs(pago - l.pagoNasLinhas) < MEIO_CENTAVO;
}

/** Quem ainda não dobrou, mas está perto — o que falta para cada um. */
export interface QuaseDobra {
  operadorId: string;
  nome: string;
  /** Comissão aprovada do mês — é o que a dobra pagaria de novo. */
  comissao: number;
  feitos: number;
  meta: number;
  faltamAcordos: number;
  acordosOk: boolean;
  pctAcordos: number;
  metaDefinida: boolean;
  metaOk: boolean;
  /** Meta de recebimento do mês. `null` = não definida. */
  metaValor: number | null;
  /** Recebido no mês. `null` = não carregou. */
  recebidoMes: number | null;
  faltaMeta: number;
  pctMeta: number;
  requisitosOk: number;
}

/**
 * Quem está PERTO de dobrar a comissão (16/10/2026).
 *
 * O painel da premiação só lista quem dobrou — e passava o mês inteiro vazio
 * até o primeiro fechar os dois requisitos, sem dizer nada a quem paga nem a
 * quem cobra o time. Esta lista responde a pergunta do meio do mês: quem está
 * a um passo, e qual passo.
 *
 * «Perto» é ter um dos dois requisitos fechado, ou 70% de um deles. Quem
 * dobrou já está no painel e não entra; quem não tem comissão aprovada também
 * não — dobrar zero é zero, e a lista é sobre dinheiro que pode sair.
 *
 * Ordem: quem já fechou um requisito vem antes; entre iguais, quem está mais
 * adiantado na soma dos dois.
 */
export function pertoDeDobrar(p: {
  itens: readonly PixAutoAcordo[];
  /** Quem aparece — ver `painelPremiacoes`. Omitido = `itens`. */
  recorte?: readonly PixAutoAcordo[];
  pctPorSetor: Record<string, number>;
  mes: MesRef;
  nomePorOperador?: Record<string, string>;
  metaPorOperador?: Record<string, MetaRecebimentoDobra>;
  metaPorSetor?: Record<string, number>;
}): QuaseDobra[] {
  const ids = pessoasDoRecorte(p.recorte ?? p.itens, p.mes, p.nomePorOperador);

  return [...ids.entries()]
    .map(([operadorId, nome]) => {
      const d = calcularDobraComissao(
        [...p.itens], operadorId, p.pctPorSetor, p.mes,
        p.metaPorOperador?.[operadorId], p.metaPorSetor ?? {},
      );
      return {
        operadorId, nome,
        comissao: centavos(d.comissao),
        feitos: d.feitos, meta: d.meta, faltamAcordos: d.faltam,
        acordosOk: d.acordosOk, pctAcordos: d.pctAcordos,
        metaDefinida: d.metaDefinida, metaOk: d.metaOk,
        metaValor: d.metaValor, recebidoMes: d.recebidoMes,
        faltaMeta: centavos(d.faltaMeta), pctMeta: d.pctMeta,
        requisitosOk: d.requisitosOk,
        dobrou: d.atingiu,
      };
    })
    .filter(q => !q.dobrou && q.comissao > 0
      && (q.requisitosOk >= 1 || q.pctAcordos >= 70 || q.pctMeta >= 70))
    .sort((a, b) => b.requisitosOk - a.requisitosOk
      || (b.pctAcordos + b.pctMeta) - (a.pctAcordos + a.pctMeta)
      || a.nome.localeCompare(b.nome, 'pt-BR'))
    .map(({ dobrou: _dobrou, ...q }) => q);
}

/** Comissão aprovada do mês, sem dobra — a base que os cards já mostravam. */
export function comissaoAprovadaNoMes(
  itens: readonly PixAutoAcordo[],
  operadorId: string | null | undefined,
  pctPorSetor: Record<string, number>,
  mes: MesRef,
): number {
  if (!operadorId) return 0;
  return centavos(itens
    .filter(i => i.operador_id === operadorId
              && i.status === 'aprovado'
              && noMesPix(i.criado_em, mes))
    .reduce((s, i) => s + comissaoDe(i, pctPorSetor), 0));
}
