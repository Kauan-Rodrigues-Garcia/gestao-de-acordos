/**
 * A TV na virada (dez/2026) — regras, sem tela nem banco.
 *
 * O PC da TV abre o `/tv` pelo atalho em quiosque, sem ninguém na frente. O
 * atalho e o «abra …/#/tv» do editor foram montados com o endereço da época, o
 * link ANTIGO: depois da virada a TV ficava lendo o banco antigo, congelado, e
 * a despedida (feito para gente) a levava para a raiz do link novo, a tela de
 * login, sem o pareamento, que mora no navegador e é separado por endereço.
 *
 * Então, no link antigo, a TV vai direto para o `/tv` do link novo, sem
 * despedida, levando o token no hash (o hash não vai ao servidor). O banco novo
 * é a cópia do antigo: o mesmo token abre o mesmo painel. Se não abrir (TV
 * pareada depois da cópia), ela só pede um código novo, como sempre.
 */
import { enderecoLegado } from '@/lib/tenant';
import { LINK_NOVO_PADRAO } from './regras';

/** Onde o `TvPalco` guarda o token do pareamento. */
export const CHAVE_TOKEN_TV = 'tv2:token';
/** O parâmetro do `#/tv?...` que traz o token do link antigo. */
export const PARAM_TOKEN_TV = 'entrar';

const TOKEN_VALIDO = /^[0-9a-f]{64}$/;

export function tokenDaTvValido(token: string | null | undefined): token is string {
  return typeof token === 'string' && TOKEN_VALIDO.test(token);
}

/** O hash é o da parede (`#/tv`), fora as demonstrações (`?demo=1`, sem banco)? */
export function ehTvDePareamento(hash: string): boolean {
  const m = /^#\/tv\/?(?:\?(.*))?$/.exec(hash);
  if (!m) return false;
  return new URLSearchParams(m[1] ?? '').get('demo') !== '1';
}

/** O `/tv` do link novo, com o token se houver um válido. */
export function enderecoNovoDaTv(token: string | null, novoLink = LINK_NOVO_PADRAO): string {
  const base = `${novoLink.replace(/\/+$/, '')}/#/tv`;
  return tokenDaTvValido(token) ? `${base}?${PARAM_TOKEN_TV}=${token}` : base;
}

/** O endereço que o atalho e o editor dão para o PC da TV: nunca o antigo. */
export function origemParaTv(host: string, origem: string): string {
  return enderecoLegado(host) ? LINK_NOVO_PADRAO : origem.replace(/\/+$/, '');
}
