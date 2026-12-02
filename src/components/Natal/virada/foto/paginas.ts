/**
 * As páginas do livro de recordações (`LivroDeRecordacoes.tsx`), em conta pura
 * para os testes: a ordem, o filtro de setor, a busca por pessoa, quantas
 * fotos e pessoas, e em que folha cai cada página.
 *
 * O livro: a página 1 é a abertura; as fotos vêm de duas em duas (páginas 2,
 * 3…); no fim, «Continua em 2027…» (na direita, com uma em branco antes se
 * for preciso). A folha `s` mostra à esquerda a página de índice 2s−1 (ou o
 * verso da capa, em s = 0) e à direita a de índice 2s.
 */
import type { FotoDoLivro } from './livro';

export const FOTOS_POR_PAGINA = 2;

export type Conteudo =
  | { tipo: 'verso' } | { tipo: 'abertura' } | { tipo: 'fotos'; fotos: FotoDoLivro[]; n: number } | { tipo: 'fim' } | { tipo: 'branco' };

export type OrdemDoLivro = 'livro' | 'novas' | 'curtidas';
export const NOME_DA_ORDEM: Record<OrdemDoLivro, string> = { livro: 'Ordem do livro', novas: 'Mais novas primeiro', curtidas: 'Mais curtidas' };

const publicadas = (fotos: readonly FotoDoLivro[]) => fotos.filter(f => f.publicadaEm !== null);

/** As fotos na ordem e no filtro escolhidos (as minhas que faltam o par vão no fim). */
export function fotosDoLivro(fotos: readonly FotoDoLivro[], ordem: OrdemDoLivro, setor: string | null): FotoDoLivro[] {
  const doSetor = (f: FotoDoLivro) => !setor || f.pessoas.some(p => p.setor === setor);
  const pub = publicadas(fotos).filter(doSetor);
  const quando = (f: FotoDoLivro) => f.publicadaEm ?? f.quando;
  if (ordem === 'novas') pub.sort((a, b) => quando(b) - quando(a));
  else if (ordem === 'curtidas') pub.sort((a, b) => b.curtidas.length - a.curtidas.length || quando(a) - quando(b));
  else pub.sort((a, b) => quando(a) - quando(b));
  return [...pub, ...fotos.filter(f => f.publicadaEm === null).filter(doSetor)];
}

/** As páginas: a abertura, as fotos de duas em duas e o fim (e uma em branco para o fim cair na direita). */
export function montarPaginas(lista: readonly FotoDoLivro[]): Conteudo[] {
  const ps: Conteudo[] = [{ tipo: 'abertura' }];
  for (let i = 0; i < lista.length; i += FOTOS_POR_PAGINA) ps.push({ tipo: 'fotos', fotos: lista.slice(i, i + FOTOS_POR_PAGINA), n: ps.length + 1 });
  // o verso da capa conta como página da esquerda: o fim tem de cair na direita
  if (ps.length % 2 === 1) ps.push({ tipo: 'branco' });
  ps.push({ tipo: 'fim' });
  return ps;
}

/** A folha em que aparece a página de índice `j` (0 = a abertura). */
export const folhaDaPagina = (j: number) => Math.ceil(j / 2);

/** O índice da página da `i`-ésima foto da lista. */
export const paginaDaFoto = (i: number) => 1 + Math.floor(i / FOTOS_POR_PAGINA);

/** Quantas fotos publicadas e quantas pessoas diferentes estão nelas. */
export function contarNoLivro(fotos: readonly FotoDoLivro[]): { fotos: number; pessoas: number } {
  const pub = publicadas(fotos);
  return { fotos: pub.length, pessoas: new Set(pub.flatMap(f => f.pessoas.map(p => p.id))).size };
}

/** Os setores que aparecem no livro (para o filtro), em ordem alfabética. */
export function setoresDoLivro(fotos: readonly FotoDoLivro[]): string[] {
  const s = new Set<string>();
  for (const f of publicadas(fotos)) for (const p of f.pessoas) if (p.setor) s.add(p.setor);
  return [...s].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export interface Achado { foto: FotoDoLivro; pagina: number; folha: number }

/** Procura pelo nome (de qualquer um da dupla) ou pelo setor; até `max` fotos, na ordem do livro. */
export function procurarNoLivro(lista: readonly FotoDoLivro[], termo: string, max = 8): Achado[] {
  const t = semAcento(termo);
  if (t.length < 2) return [];
  const partes = t.split(/\s+/);
  const achados: Achado[] = [];
  lista.forEach((f, i) => {
    if (achados.length >= max) return;
    const texto = semAcento([...f.pessoas.map(p => p.nome), ...f.pessoas.map(p => p.setor ?? '')].join(' '));
    if (partes.every(p => texto.includes(p))) {
      const pagina = paginaDaFoto(i);
      achados.push({ foto: f, pagina, folha: folhaDaPagina(pagina) });
    }
  });
  return achados;
}
