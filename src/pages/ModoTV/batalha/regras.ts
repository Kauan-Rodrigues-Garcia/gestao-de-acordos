/**
 * regras.ts — as contas da Batalha Naval que a tela faz.
 *
 * Nenhuma delas sabe onde estão os barcos: isso só o banco sabe. Aqui moram a
 * medida do tabuleiro, o nome das casas e o lugar na fila. O que vira animação, e
 * quando, está em `roteiro.ts`.
 */
import type { EstadoBatalha, PartidaBatalha, RegraTiro, VezFeita } from './tipos';

export const TABULEIROS = [
  { id: 'pequeno', nome: 'Pequeno', linhas: 8, colunas: 12, frota: [3, 3, 2, 1], bombas: 3 },
  { id: 'medio', nome: 'Médio', linhas: 10, colunas: 16, frota: [5, 4, 3, 2], bombas: 6 },
  { id: 'grande', nome: 'Grande', linhas: 12, colunas: 20, frota: [7, 6, 4, 3], bombas: 10 },
] as const;

export const REGRAS: { id: RegraTiro; nome: string; texto: string }[] = [
  { id: 'um', nome: 'Um tiro só', texto: 'Acertou ou errou, a vez acaba.' },
  { id: 'ate_afundar', nome: 'Até afundar', texto: 'Acertou, atira de novo. Acaba quando erra ou quando afunda um barco.' },
  { id: 'enquanto_acertar', nome: 'Enquanto acertar', texto: 'Só para quando erra ou pega bomba.' },
];

export const casasDaFrota = (frota: readonly number[]) => frota.reduce((s, q, i) => s + q * (i + 1), 0);

/** As chances prontas da tela de criar. A primeira é a frota de sempre de cada tabuleiro. */
export const CHANCES = [0.5, 0.7, 0.9] as const;

/** A frota do tabuleiro, na mesma proporção, aumentada até os barcos (com o tesouro) ocuparem esta parte do mar. */
export function frotaParaChance(t: typeof TABULEIROS[number], chance: number, tesouro: boolean): number[] {
  const alvo = Math.round(t.linhas * t.colunas * chance) - Number(tesouro);
  const vezes = alvo / casasDaFrota(t.frota);
  const frota = t.frota.map(q => Math.floor(q * vezes));
  // O que o arredondamento deixou de fora volta em barcos pequenos, que sempre cabem.
  for (let falta = alvo - casasDaFrota(frota), i = 2; falta > 0; i = (i + 2) % 3) {
    if (i + 1 <= falta) { frota[i]++; falta -= i + 1; }
  }
  return frota;
}

/** «B7»: a linha em letra, a coluna em número. */
export const nomeDaCasa = (casa: number, colunas: number) =>
  `${String.fromCharCode(65 + Math.floor(casa / colunas))}${(casa % colunas) + 1}`;

export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? '';
/** Nome e primeira letra do sobrenome: dois «João» na fila não se confundem. */
export function nomeCurto(nome: string): string {
  const p = nome.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0] ?? '';
}

// ── A medida do tabuleiro no palco de 1920×1080 ──────────────────────────────

export interface Geometria { x: number; y: number; casa: number; linhas: number; colunas: number; largura: number; altura: number }

const CAMPO = { x: 92, y: 284, largura: 1216, altura: 756 };

export function geometria(linhas: number, colunas: number): Geometria {
  const casa = Math.floor(Math.min(CAMPO.largura / colunas, CAMPO.altura / linhas));
  const largura = casa * colunas, altura = casa * linhas;
  return {
    casa, linhas, colunas, largura, altura,
    x: Math.round(CAMPO.x + (CAMPO.largura - largura) / 2),
    y: Math.round(CAMPO.y + (CAMPO.altura - altura) / 2),
  };
}

export const centro = (g: Geometria, casa: number) => ({
  x: g.x + ((casa % g.colunas) + 0.5) * g.casa,
  y: g.y + (Math.floor(casa / g.colunas) + 0.5) * g.casa,
});

/** A casa debaixo do ponto do palco, ou nula fora do tabuleiro. */
export function casaEm(g: Geometria, x: number, y: number): number | null {
  const c = Math.floor((x - g.x) / g.casa), l = Math.floor((y - g.y) / g.casa);
  return c >= 0 && c < g.colunas && l >= 0 && l < g.linhas ? l * g.colunas + c : null;
}

/** Onde e como desenhar um barco que ocupa estas casas. */
export function lugarDoBarco(g: Geometria, casas: readonly number[]) {
  const a = centro(g, casas[0]), b = centro(g, casas[casas.length - 1]);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, emPe: casas.length > 1 && casas[1] - casas[0] === g.colunas, tamanho: casas.length };
}

/** Quantos barcos de cada tamanho já afundaram, sem o do tesouro. */
export function afundadosPorTamanho(e: Pick<EstadoBatalha, 'afundados'>): number[] {
  const r = [0, 0, 0, 0];
  for (const a of e.afundados) if (!a.especial) r[a.casas.length - 1]++;
  return r;
}

/** Já acharam o barco do tesouro deste mar? */
export const acharamTesouro = (e: Pick<EstadoBatalha, 'afundados'>) => e.afundados.some(a => a.especial);

/** A liderança escolheu: joga-se na TV, e o gestão só avisa a vez. Com a batalha fora da TV, a trava não vale (o banco faz a mesma conta). */
export const soNaTv = (p: Pick<PartidaBatalha, 'so_na_tv' | 'na_tv'>) => !!p.so_na_tv && p.na_tv;

/** O selo da jogada: acertou (quantos), errou, caiu na bomba ou só passou. */
export function comoFoi(f: Pick<VezFeita, 'acertos' | 'fim' | 'especial'>): { texto: string; tom: 'ouro' | 'bom' | 'agua' | 'bomba' | 'nada' } {
  if (f.especial) return { texto: 'Tesouro', tom: 'ouro' };
  if (f.acertos > 1) return { texto: `Acertou ${f.acertos}`, tom: 'bom' };
  if (f.acertos) return { texto: f.fim === 'afundou' ? 'Afundou' : 'Acertou', tom: 'bom' };
  if (f.fim === 'bomba') return { texto: 'Bomba', tom: 'bomba' };
  return f.fim === 'lider' ? { texto: 'Passou', tom: 'nada' } : { texto: 'Errou', tom: 'agua' };
}

/** O lugar da pessoa na fila: 0 = é a vez dela; 1 = a próxima; nulo = não está. */
export function meuLugar(e: EstadoBatalha, perfilId: string): number | null {
  if (e.vez?.perfil_id === perfilId) return 0;
  const i = e.fila.findIndex(f => f.perfil_id === perfilId);
  return i < 0 ? null : i + 1;
}

/**
 * Esta leitura é mais nova que a que está na tela? Duas leituras pedidas juntas
 * podem chegar trocadas; a atrasada traria de volta a vez que já passou.
 */
export function maisNovo(atual: EstadoBatalha | null, veio: EstadoBatalha): boolean {
  if (!atual || atual.partida.id !== veio.partida.id) return true;
  if (atual.partida.mar !== veio.partida.mar) return veio.partida.mar > atual.partida.mar;
  const n = (e: EstadoBatalha) => e.tiros[e.tiros.length - 1]?.n ?? 0;
  if (n(atual) !== n(veio)) return n(veio) > n(atual);
  return Date.parse(veio.agora) >= Date.parse(atual.agora);
}

export const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** «1.500,50», «1500.50» ou «1.500». Nulo quando não é um valor. */
export function lerValor(t: string): number | null {
  const s = t.replace(/[^\d.,]/g, '');
  const n = Number(s.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) && n > 0 ? n : null;
}
