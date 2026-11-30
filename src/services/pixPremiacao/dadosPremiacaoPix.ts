/**
 * dadosPremiacaoPix.ts — o que os arquivos da «Premiação dobrada» recebem.
 *
 * O Excel e a página HTML (30/11/2026) partem das MESMAS linhas que a aba
 * desenha (`painelPremiacoes`), acrescidas do extrato de cada pessoa
 * (`acordosDaPremiacao`). Nenhum dos dois refaz a conta por conta própria: um
 * arquivo que calculasse do seu jeito seria o primeiro lugar onde o baixado e a
 * tela discordariam. A única conta a mais é a PROVA — o extrato somado de novo,
 * em `confereComExtrato`, que o Excel repete por fórmula.
 *
 * Funções puras: nada de `document`.
 */
import { dataLocalPix } from '@/lib/mesPix';
import type { PixAutoAcordo, PixPremiacaoPagamento } from '@/services/pix_automatico.service';
import {
  acordosDaPremiacao, confereComExtrato, totalDoPainel,
  type AcordoDaPremiacao, type Premiacao, type QuaseDobra,
} from '@/pages/Acordos/pixPremiacao';

export interface PessoaPremiacaoPix extends Premiacao {
  setorNome: string;
  /** Quem marcou a premiação como paga, e quando (`yyyy-MM-dd`). */
  pagoPorNome: string | null;
  pagoEm: string | null;
  extrato: AcordoDaPremiacao[];
  /** O extrato somado de novo bate com a conta da tela? */
  confere: boolean;
}

export interface DadosArquivoPremiacaoPix {
  empresaNome: string;
  /** «Play 3», «Play 3 · Equipe Ana», «Todos os setores». */
  recorteNome: string;
  /** `yyyy-MM`. */
  mes: string;
  /** Mês ainda aberto: valores parciais. */
  parcial: boolean;
  geradoEm: Date;
  pessoas: readonly PessoaPremiacaoPix[];
  quase: readonly QuaseDobra[];
}

export function montarDadosPremiacaoPix(p: {
  empresaNome: string;
  recorteNome: string;
  mes: string;
  parcial: boolean;
  geradoEm: Date;
  /** As linhas da aba, já calculadas. */
  linhas: readonly Premiacao[];
  quase: readonly QuaseDobra[];
  /** TODAS as linhas carregadas — a mesma base da conta. */
  itens: readonly PixAutoAcordo[];
  pctPorSetor: Record<string, number>;
  pagamentos: readonly PixPremiacaoPagamento[];
  setorNomePorOperador: Record<string, string>;
}): DadosArquivoPremiacaoPix {
  const pagamentoPor = new Map(p.pagamentos.map(x => [x.operador_id, x]));
  const pessoas = p.linhas.map((l): PessoaPremiacaoPix => {
    const extrato = acordosDaPremiacao(p.itens, l.operadorId, p.pctPorSetor, p.mes);
    const pg = pagamentoPor.get(l.operadorId);
    return {
      ...l,
      setorNome: p.setorNomePorOperador[l.operadorId] ?? '—',
      pagoPorNome: l.premiacaoPaga ? (pg?.pago_por_nome ?? null) : null,
      pagoEm: l.premiacaoPaga && pg?.pago_em ? dataLocalPix(pg.pago_em) : null,
      extrato,
      confere: confereComExtrato(l, extrato),
    };
  });
  return {
    empresaNome: p.empresaNome,
    recorteNome: p.recorteNome,
    mes: p.mes,
    parcial: p.parcial,
    geradoEm: p.geradoEm,
    pessoas,
    quase: p.quase,
  };
}

/** O total, pelas mesmas regras do painel. */
export function totalDoArquivo(d: Pick<DadosArquivoPremiacaoPix, 'pessoas'>) {
  return totalDoPainel(d.pessoas);
}

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** `2026-11` → «novembro de 2026». */
export function rotuloPeriodoPix(mes: string): string {
  const [ano, m] = mes.split('-');
  return `${MESES[Number(m) - 1] ?? m} de ${ano}`;
}

/** `2026-11-05` → «05/11/2026». */
export function dataBR(iso: string | null | undefined): string {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return d && m && a ? `${d}/${m}/${a}` : iso;
}

export const ROTULO_STATUS: Record<PixAutoAcordo['status'], string> = {
  aprovado: 'Aprovado',
  pendente: 'Pendente',
  desaprovado: 'Desaprovado',
};

function slug(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function nomeArquivoPremiacaoPix(
  d: Pick<DadosArquivoPremiacaoPix, 'mes' | 'recorteNome'>,
  extensao: 'xlsx' | 'html',
): string {
  return `premiacao-dobrada-pix-${d.mes}-${slug(d.recorteNome) || 'todos'}.${extensao}`;
}
