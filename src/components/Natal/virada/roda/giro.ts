/**
 * O giro da roda-gigante da virada — onde cada cabine está agora, o mesmo
 * para todo mundo. Como o trem (`trem/horario.ts`), não guarda estado: a
 * posição sai do relógio do Natal (`relogioNatal`, acertado pelo servidor).
 *
 * A roda dá uma volta inteira a cada `VOLTA_MS`. A cabine `i` começa em
 * `i / CABINES` de volta (0 é o alto, sentido horário). Cada vez que passa
 * embaixo — na plataforma — desce quem estava e sobe o par sorteado da vez:
 * a viagem `n` da cabine é o número de passagens pela plataforma.
 *
 * O sorteio é por VOLTA: a volta `n` tem um par para cada cabine
 * (`cabines.ts`), e a cabine `i` embarca o par `i` da volta em que está. A
 * chave da volta é o minuto em que a cabine 0 passa pela plataforma.
 *
 * Funciona na mesma agenda do trem (`trem/agenda.ts`: ligado, 8h às 17h):
 * fora dela a roda segue girando, vazia e com as luzes apagadas.
 */
import { EPOCA } from '../../musica';
import type { AgendaDoTrem } from '../../trem/agenda';

/** Quantas cabines a roda tem (duas pessoas em cada). */
export const CABINES = 8;
/** Uma volta inteira: 4 min (≈ 1,5° por segundo; uma cabine na plataforma a cada 30 s). */
export const VOLTA_MS = 4 * 60_000;
/** Quanto da volta, antes e depois da plataforma, conta como «embarcando». */
export const JANELA_EMBARQUE = 1 / 32;

/** Quantas voltas a roda deu desde a época do Natal (com a fração). */
export const voltas = (agoraMs: number) => (agoraMs - EPOCA) / VOLTA_MS;

/** O ângulo da roda, em graus (0 a 360). */
export const anguloDaRoda = (agoraMs: number) => {
  const v = voltas(agoraMs);
  return (v - Math.floor(v)) * 360;
};

/** Onde a cabine está, em fração de volta (0 = alto, 0,5 = plataforma). */
export const posicaoDaCabine = (agoraMs: number, i: number) => {
  const p = voltas(agoraMs) + i / CABINES;
  return p - Math.floor(p);
};

/** A viagem da cabine: quantas vezes ela já passou pela plataforma. */
export const viagemDaCabine = (agoraMs: number, i: number) => Math.floor(voltas(agoraMs) + i / CABINES - 0.5);

/** A cabine está na plataforma (embarcando)? */
export const naPlataforma = (agoraMs: number, i: number) => Math.abs(posicaoDaCabine(agoraMs, i) - 0.5) <= JANELA_EMBARQUE;

/** A chave do sorteio da volta `n`: o minuto em que a cabine 0 embarca nela. */
export const chaveDaVolta = (n: number) => Math.floor((EPOCA + (n + 0.5) * VOLTA_MS) / 60_000);

/** A volta de uma chave (o caminho de volta de `chaveDaVolta`). */
export const voltaDaChave = (chave: number) => Math.round((chave * 60_000 - EPOCA) / VOLTA_MS - 0.5);

/** Minutos desde a meia-noite de Brasília. */
export function minutoEmBrasilia(agoraMs: number): number {
  const d = new Date(agoraMs - 3 * 3_600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/**
 * A roda está aberta (com gente e luz)? Na agenda do trem: ligada e no
 * horário. A primeira viagem do trem (esperar cinco na fila) não vale aqui.
 * Sem agenda ainda (`null`), fechada.
 */
export function rodaAberta(agoraMs: number, agenda: AgendaDoTrem | null): boolean {
  if (!agenda || !agenda.ativo) return false;
  const m = minutoEmBrasilia(agoraMs);
  return m >= agenda.abreMin && m < agenda.fechaMin;
}

/** Em quantos segundos a cabine chega à plataforma. */
export function segundosAtePlataforma(agoraMs: number, i: number): number {
  const p = posicaoDaCabine(agoraMs, i);
  const falta = p <= 0.5 ? 0.5 - p : 1.5 - p;
  return Math.ceil((falta * VOLTA_MS) / 1000);
}
