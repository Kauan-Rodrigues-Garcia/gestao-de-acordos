/**
 * regressiva.ts — a «Contagem manual» do Modo TV (30/11/2026).
 *
 * Diferente da «Contagem regressiva», que desce sozinha com o relatório, aqui
 * o número é do líder: ele digita o valor de partida (R$ 60.000,00) e vai
 * lançando o que sai (−R$ 5.000,00), e a TV mostra R$ 55.000,00.
 *
 * Tudo mora nas opções da própria tela (`tv_paineis.telas`, jsonb): o valor de
 * partida em `valor_inicial` e cada lançamento em `lancamentos`. Nada de
 * tabela nova — o banco só limita o tamanho do painel (64 KB), e por isso a
 * lista tem teto (`MAX_LANCAMENTOS`).
 *
 * Valor do lançamento com sinal: negativo abate, positivo devolve (correção).
 */
import type { TelaDoPainel } from './tipos';

export interface Lancamento {
  id: string;
  /** Com sinal: −5000 abate, +5000 devolve. Nunca zero. */
  valor: number;
  /** Uma observação curta, opcional («Acordo da Maria»). */
  nota: string;
  /** Quando foi lançado (ISO). */
  em: string;
}

/** ~100 bytes cada: 150 lançamentos ficam longe dos 64 KB do painel. */
export const MAX_LANCAMENTOS = 150;
export const MAX_NOTA = 40;
/** Teto de digitação: nada de R$ 1 trilhão por dedo escorregado. */
export const VALOR_MAX = 1_000_000_000;

const centavos = (v: number) => Math.round(v * 100) / 100;

/**
 * Lê o dinheiro do jeito que se digita aqui: «5.000», «5000», «5.000,50»,
 * «R$ 5.000,50», «5000.5». Devolve o valor positivo, ou `null`.
 */
export function lerValorDigitado(texto: string): number | null {
  let s = texto.replace(/R\$|\s| /gi, '').replace(/^[+-]/, '');
  if (!s) return null;
  if (s.includes(',')) {
    // Vírgula é o decimal; ponto é milhar.
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // «5.000» ou «1.250.000»: só milhar.
    s = s.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = centavos(Number(s));
  return Number.isFinite(n) && n > 0 && n <= VALOR_MAX ? n : null;
}

/** O número no campo de digitação: «60.000,00». */
export function valorParaDigitar(v: number | null): string {
  if (v == null) return '';
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Os lançamentos que vieram do jsonb, sem o que não presta, do mais antigo ao mais novo. */
export function lancamentosValidos(bruto: unknown): Lancamento[] {
  if (!Array.isArray(bruto)) return [];
  const vistos = new Set<string>();
  const lista = bruto.flatMap((x): Lancamento[] => {
    if (!x || typeof x !== 'object') return [];
    const { id, valor, nota, em } = x as Record<string, unknown>;
    if (typeof id !== 'string' || !id || vistos.has(id)) return [];
    const n = typeof valor === 'number' ? centavos(valor) : NaN;
    if (!Number.isFinite(n) || n === 0 || Math.abs(n) > VALOR_MAX) return [];
    vistos.add(id);
    return [{
      id,
      valor: n,
      nota: typeof nota === 'string' ? nota.slice(0, MAX_NOTA) : '',
      em: typeof em === 'string' && !Number.isNaN(Date.parse(em)) ? em : new Date(0).toISOString(),
    }];
  });
  return lista.slice(-MAX_LANCAMENTOS);
}

export function valorInicial(tela: Pick<TelaDoPainel, 'opcoes'>): number | null {
  const v = tela.opcoes?.valor_inicial;
  const n = typeof v === 'number' ? centavos(v) : NaN;
  return Number.isFinite(n) && n > 0 && n <= VALOR_MAX ? n : null;
}

export interface EstadoRegressiva {
  /** Nulo = o líder ainda não pôs o valor de partida. */
  inicial: number | null;
  lancamentos: Lancamento[];
  /** Onde a contagem está agora: partida + lançamentos. Pode passar de zero. */
  atual: number;
  /** Quanto já saiu, líquido (abatimentos − devoluções). */
  abatido: number;
  /** Do caminho até o zero, entre 0 e 1. */
  fracao: number;
  zerou: boolean;
  ultimo: Lancamento | null;
}

export function estadoRegressiva(tela: Pick<TelaDoPainel, 'opcoes'>): EstadoRegressiva {
  const inicial = valorInicial(tela);
  const lancamentos = lancamentosValidos(tela.opcoes?.lancamentos);
  const soma = centavos(lancamentos.reduce((s, l) => s + l.valor, 0));
  const atual = centavos((inicial ?? 0) + soma);
  const abatido = centavos(-soma);
  return {
    inicial,
    lancamentos,
    atual,
    abatido,
    fracao: inicial ? Math.min(1, Math.max(0, abatido / inicial)) : 0,
    zerou: inicial != null && atual <= 0,
    ultimo: lancamentos[lancamentos.length - 1] ?? null,
  };
}

function novoId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `l${Date.now()}${Math.random().toString(16).slice(2)}`;
}

/** Um lançamento novo. `sentido`: 'abater' tira da contagem, 'somar' devolve. */
export function novoLancamento(valor: number, sentido: 'abater' | 'somar', nota = '', agora = new Date()): Lancamento {
  return {
    id: novoId(),
    valor: sentido === 'abater' ? -Math.abs(centavos(valor)) : Math.abs(centavos(valor)),
    nota: nota.trim().slice(0, MAX_NOTA),
    em: agora.toISOString(),
  };
}

// ── As mudanças, como funções das opções ─────────────────────────────────────
//
// O Editor aplica cada uma sobre a versão que acabou de ler do banco, e não
// sobre a que tem na memória: dois líderes lançando ao mesmo tempo não apagam
// o lançamento um do outro.

export type MudancaRegressiva = (opcoes: Record<string, unknown>) => Record<string, unknown>;

export const lancar = (l: Lancamento): MudancaRegressiva => opcoes => ({
  ...opcoes,
  lancamentos: [...lancamentosValidos(opcoes.lancamentos), l].slice(-MAX_LANCAMENTOS),
});

export const editarLancamento = (id: string, mudanca: Pick<Lancamento, 'valor' | 'nota'>): MudancaRegressiva => opcoes => ({
  ...opcoes,
  lancamentos: lancamentosValidos(opcoes.lancamentos).map(l => (l.id === id
    ? { ...l, valor: centavos(mudanca.valor), nota: mudanca.nota.trim().slice(0, MAX_NOTA) }
    : l)),
});

export const excluirLancamento = (id: string): MudancaRegressiva => opcoes => ({
  ...opcoes,
  lancamentos: lancamentosValidos(opcoes.lancamentos).filter(l => l.id !== id),
});

export const definirInicial = (valor: number): MudancaRegressiva => opcoes => ({
  ...opcoes,
  valor_inicial: centavos(valor),
});

/** Zera os lançamentos; com `valor`, troca também o valor de partida. */
export const recomecar = (valor?: number): MudancaRegressiva => opcoes => ({
  ...opcoes,
  ...(valor != null ? { valor_inicial: centavos(valor) } : {}),
  lancamentos: [],
});

/** O que a vitrine mostra antes de o líder digitar qualquer coisa. */
export const AMOSTRA_REGRESSIVA: Record<string, unknown> = {
  valor_inicial: 60000,
  lancamentos: [
    { id: 'a1', valor: -5000, nota: 'Acordo fechado', em: '2026-11-30T12:10:00.000Z' },
    { id: 'a2', valor: -3500, nota: '', em: '2026-11-30T13:25:00.000Z' },
  ],
};
