/**
 * musicas.ts — as regras do card «O player vai voltar» (30/11/2026), sem tela
 * e sem banco: o que é uma música escolhida e quando a resposta vale.
 *
 * A resposta vale com pelo menos 3 músicas diferentes. Que uma delas
 * precisa ser animada o card só avisa: ninguém marca qual é.
 * Cada música vem da busca do próprio player (YouTube) ou de um link do
 * YouTube/Spotify — não existe resposta só digitada. O banco confere tudo de novo
 * (`fn_player_musicas_enviar`, migration 20261130163000).
 */
import { lerLink } from '@/components/SomAmbiente/links';
import { urlDoVideo, type ResultadoYoutube } from '@/components/SomAmbiente/youtube';

export const MINIMO = 3;
export const MAXIMO = 5;
export const TEXTO_MAX = 120;

/** Os cargos que recebem o card: liderança e gerência. O banco decide de novo. */
export const CARGOS_DO_CARD = ['lider', 'gerencia'] as const;
export const recebeOCard = (perfil: string | null | undefined) =>
  !!perfil && (CARGOS_DO_CARD as readonly string[]).includes(perfil);

export interface Musica {
  titulo: string;
  artista: string;
  capa: string | null;
  link: string;
  origem: 'busca' | 'link';
}

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Nome e artista, sem acento nem maiúscula. */
export const chaveDaMusica = (m: Pick<Musica, 'titulo' | 'artista'>) => `${normal(m.titulo)}|${normal(m.artista)}`;

/** Mesma música? O mesmo link, ou o mesmo nome e artista. */
export const mesmaMusica = (a: Pick<Musica, 'titulo' | 'artista' | 'link'>, b: Pick<Musica, 'titulo' | 'artista' | 'link'>) =>
  (!!a.link && a.link === b.link) || chaveDaMusica(a) === chaveDaMusica(b);

/** Um resultado da busca do player → a música escolhida. */
export const musicaDaBusca = (r: ResultadoYoutube): Musica => ({
  titulo: r.titulo.slice(0, TEXTO_MAX), artista: (r.canal || 'YouTube').slice(0, TEXTO_MAX), capa: capaSegura(r.capa),
  link: urlDoVideo(r.video), origem: 'busca',
});

export interface Situacao {
  total: number;
  faltam: number;
  ok: boolean;
  /** A frase do pé do card. */
  frase: string;
}

export function situacaoDaResposta(lista: readonly Musica[]): Situacao {
  const total = lista.filter((m, i) => lista.findIndex(x => mesmaMusica(x, m)) === i).length;
  const faltam = Math.max(0, MINIMO - total);
  const frase = faltam === 0 ? 'Tudo certo, pode enviar' : faltam === 1 ? 'Falta 1 música' : `Faltam ${faltam} músicas`;
  return { total, faltam, ok: faltam === 0 && total <= MAXIMO, frase };
}

/** O link colado, na forma que o banco aceita: UMA música (vídeo ou faixa), não playlist. */
export function linkDeMusica(texto: string): string | null {
  const l = lerLink(texto);
  if (!l) return null;
  if (l.plataforma === 'spotify') return l.tipo === 'track' ? `https://open.spotify.com/track/${l.id}` : null;
  const video = l.tipo === 'video' ? l.id : l.video;
  return video ? urlDoVideo(video) : null;
}

/** Nome de música ou de artista digitado: tem letra ou número e não é uma letra repetida. */
export function textoValido(t: string): boolean {
  const n = normal(t).replace(/ /g, '');
  return n.length >= 2 && n.length <= TEXTO_MAX && !/^(.)\1{2,}$/u.test(n);
}

const texto = (v: unknown) => (typeof v === 'string' ? v : '');

/** Só https dos endereços conhecidos vira imagem ou link na tela. */
export const capaSegura = (u: unknown) => (typeof u === 'string' && /^https:\/\/i\.ytimg\.com\//.test(u) ? u : null);
export const linkSeguro = (u: unknown) =>
  (typeof u === 'string' && /^https:\/\/(open\.spotify\.com\/track\/|www\.youtube\.com\/watch\?v=)/.test(u) ? u : null);

/** O jsonb do banco → músicas que a tela pode mostrar. */
export function musicasDoBanco(v: unknown): Musica[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((m): Musica[] => {
    const o = (m ?? {}) as Record<string, unknown>;
    if (!texto(o.titulo) || !texto(o.artista)) return [];
    return [{
      titulo: texto(o.titulo), artista: texto(o.artista), capa: capaSegura(o.capa),
      link: linkSeguro(o.link) ?? '', origem: o.origem === 'link' ? 'link' : 'busca',
    }];
  });
}

/** Esta pessoa participa com estes setores marcados? (a mesma regra de `fn_pm_no_publico`) */
export const participa = (setoresDaPessoa: readonly string[], marcados: ReadonlySet<string>, semSetor: boolean) =>
  (setoresDaPessoa.length === 0 ? semSetor : setoresDaPessoa.some(s => marcados.has(s)));

/** As músicas de todas as respostas juntas, as mais pedidas primeiro. */
export interface MusicaPedida extends Musica { por: string[] }
export function juntarMusicas(respostas: ReadonlyArray<{ nome: string; musicas: readonly Musica[] }>): MusicaPedida[] {
  const juntas: MusicaPedida[] = [];
  for (const r of respostas) {
    for (const m of r.musicas) {
      const ja = juntas.find(x => mesmaMusica(x, m));
      if (ja) ja.por.push(r.nome);
      else juntas.push({ ...m, por: [r.nome] });
    }
  }
  return juntas.sort((a, b) => b.por.length - a.por.length || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}
