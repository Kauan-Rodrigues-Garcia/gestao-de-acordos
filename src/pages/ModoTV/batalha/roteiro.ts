/**
 * roteiro.ts — a hora marcada de cada cena, igual para todo mundo.
 *
 * Cada acontecimento (tiro, resultado, vez, mar) tem a hora em que o banco o
 * gravou. Daqui sai o roteiro: quando a cena começa, quando ela mostra o
 * resultado e quando acaba. A conta é a mesma em qualquer tela, então a TV, quem
 * atirou, quem assiste e o líder veem o foguete cair no mesmo instante, mesmo que
 * o aviso chegue em momentos diferentes. Quem chega atrasado entra na cena no
 * ponto em que ela está; quem perdeu a cena vê direto como ficou.
 */
import type { EstadoBatalha, NaVez, ResultadoTiro, Tiro, VezFeita } from './tipos';

/** O tempo de o aviso chegar em todas as telas antes de o foguete sair. */
export const LARGADA_MS = 350;
/** Chamada, mar novo e fim do mar não têm ninguém com o dedo no botão: esperam até a rede lenta chegar. */
export const CHAMADA_MS = 900;
export const VOO_MS = 1150;
export const ROLETA_MS = 3900;
/** A mina aparece e treme antes de estourar. */
const PAVIO_MS = 600;
const GRITO_MS: Record<ResultadoTiro, number> = { agua: 1500, acerto: 1700, afundou: 2900, bomba: 2500 };
const VEZ_MS = 2300;
const MAR_MS = 2600;
const LIMPO_MS = 6500;
/** Roteiro mais atrasado que isto (a liderança passou várias vezes seguidas): pula, para voltar ao vivo. */
const ATRASO_MAXIMO_MS = 15_000;

/** O tiro que o aviso contou, antes de a leitura trazer o resultado. */
export interface TiroNoAr { mar: number; n: number; casa: number; em: string }

interface Horario {
  chave: string;
  inicio: number;
  /** Quando as telas passam a mostrar o que aconteceu. */
  revela: number;
  fim: number;
}
export type Item = Horario & (
  | { tipo: 'tiro'; casa: number; impacto: number; tiro: Tiro | null }
  | { tipo: 'resultado'; feita: VezFeita; sorteio: boolean }
  | { tipo: 'vez'; vez: NaVez }
  | { tipo: 'mar' }
  | { tipo: 'limpo' });

type Cru = { quando: number; peso: number; montar: (inicio: number, pula: boolean) => Item };

const ms = (iso: string) => Date.parse(iso);

/** Todas as cenas que esta leitura conhece, em ordem e com hora. */
export function programa(e: EstadoBatalha, noAr?: TiroNoAr | null): Item[] {
  const crus: Cru[] = [];
  const { mar, mar_em, mar_limpo, premio_modo } = e.partida;
  const tiro = (n: number, casa: number, em: string, t: Tiro | null) => crus.push({
    quando: ms(em), peso: 0,
    montar: (inicio, pula) => {
      const impacto = pula ? inicio : inicio + VOO_MS, revela = impacto + (t?.r === 'bomba' && !pula ? PAVIO_MS : 0);
      return { tipo: 'tiro', chave: `tiro:${mar}:${n}`, casa, tiro: t, inicio, impacto, revela, fim: pula ? inicio : revela + GRITO_MS[t?.r ?? 'agua'] };
    },
  });
  for (const t of e.tiros) tiro(t.n, t.casa, t.em, t);
  const ultimo = e.tiros[e.tiros.length - 1];
  if (noAr && noAr.mar === mar && noAr.n > (ultimo?.n ?? 0)) tiro(noAr.n, noAr.casa, noAr.em, null);

  const vez = (v: NaVez, em: string) => crus.push({
    quando: ms(em), peso: 4,
    montar: (inicio, pula) => ({ tipo: 'vez', chave: `vez:${v.id}:${em}`, vez: v, inicio, revela: inicio, fim: pula ? inicio : inicio + VEZ_MS }),
  });
  for (const f of e.feitas) {
    if (f.chamada) vez(f, f.chamada);
    // O prêmio do tesouro é um só: não tem roleta.
    const sorteio = premio_modo === 'sorteio' && !f.especial && !!f.premio && f.acertos > 0;
    // A liderança passou a vez de quem não acertou nada: não precisa de plateia.
    const dura = f.especial ? 8500 : f.acertos > 0 ? 6000 : f.fim === 'lider' ? 0 : 3000;
    crus.push({
      quando: ms(f.em), peso: 1,
      montar: (inicio, pula) => {
        const revela = inicio + (sorteio && !pula ? ROLETA_MS : 0);
        return { tipo: 'resultado', chave: `resultado:${f.id}`, feita: f, sorteio, inicio, revela, fim: pula ? inicio : revela + dura };
      },
    });
  }
  if (mar > 1) crus.push({ quando: ms(mar_em), peso: 2, montar: (inicio, pula) => ({ tipo: 'mar', chave: `mar:${mar}`, inicio, revela: inicio, fim: pula ? inicio : inicio + MAR_MS }) });
  if (mar_limpo && ultimo) {
    const dela = e.feitas.find(f => f.id === ultimo.vez);
    crus.push({
      quando: Math.max(ms(ultimo.em), dela ? ms(dela.em) : 0), peso: 3,
      montar: (inicio, pula) => ({ tipo: 'limpo', chave: `limpo:${mar}`, inicio, revela: inicio, fim: pula ? inicio : inicio + LIMPO_MS }),
    });
  }
  if (e.vez) vez(e.vez, e.vez.em);

  let livre = -Infinity;
  return crus.sort((a, b) => a.quando - b.quando || a.peso - b.peso).map(c => {
    const cedo = c.quando + (c.peso < 2 ? LARGADA_MS : CHAMADA_MS), inicio = Math.max(cedo, livre);
    const item = c.montar(inicio, inicio - cedo > ATRASO_MAXIMO_MS);
    livre = item.fim;
    return item;
  });
}

/**
 * O que as telas mostram nesta hora. O banco já sabe o resultado do tiro que
 * ainda está voando; a tela (o placar, a fila, o card, a lista do líder) só conta
 * quando ele cai. `proximo`: a hora da próxima mudança, ou nulo.
 */
export function noTempo<E extends EstadoBatalha>(e: E, hora: number): { visto: E; proximo: number | null } {
  const itens = programa(e);
  if (itens.every(i => i.fim <= hora)) return { visto: e, proximo: null };
  const proximo = Math.min(...itens.flatMap(i => [i.revela, i.fim]).filter(h => h > hora));
  const falta = itens.filter(i => i.revela > hora);

  const noAr = new Set<number>(), porVir: NaVez[] = [], semResultado = new Set<string>();
  let limpo = e.partida.mar_limpo;
  for (const i of falta) {
    if (i.tipo === 'tiro') noAr.add(i.tiro!.n);
    else if (i.tipo === 'vez') porVir.push(i.vez);
    else if (i.tipo === 'resultado') semResultado.add(i.feita.id);
    else if (i.tipo === 'limpo') limpo = false;
  }
  // Quem está na vez para quem olha agora: a última chamada cuja cena de resultado ainda não acabou.
  let vez: NaVez | null = null;
  for (const i of itens) {
    if (i.tipo === 'vez' && i.revela <= hora) vez = i.vez;
    else if (i.tipo === 'resultado' && i.fim <= hora && vez?.id === i.feita.id) vez = null;
  }
  const tiros = e.tiros.filter(t => !noAr.has(t.n));
  return {
    proximo: Number.isFinite(proximo) ? proximo : null,
    visto: {
      ...e,
      partida: limpo === e.partida.mar_limpo ? e.partida : { ...e.partida, mar_limpo: limpo },
      tiros,
      afundados: e.afundados.filter(a => !noAr.has(a.n)),
      vez: vez && contar(vez, e, noAr),
      fila: porVir.length ? [...porVir, ...e.fila] : e.fila,
      feitas: semResultado.size ? e.feitas.filter(f => !semResultado.has(f.id)) : e.feitas,
    },
  };
}

const certo = (t: Tiro) => t.r === 'acerto' || t.r === 'afundou';

/** Os tiros e acertos da vez, sem os que ainda estão voando. */
function contar(vez: NaVez, e: EstadoBatalha, noAr: ReadonlySet<number>): NaVez {
  const meus = e.tiros.filter(t => t.vez === vez.id), voando = meus.filter(t => noAr.has(t.n));
  if (!voando.length) return vez;
  const zerou = e.partida.bomba_efeito === 'acertos' && voando.some(t => t.r === 'bomba');
  return {
    ...vez, tiros: vez.tiros - voando.length,
    acertos: zerou ? meus.filter(t => certo(t) && !noAr.has(t.n)).length : vez.acertos - voando.filter(certo).length,
  };
}
