/**
 * O encerramento do ano (Cleber, 18/12/2026) — as contas, sem tela.
 *
 * Sem contagem regressiva. Quem manda são três horas, gravadas no banco pelo
 * super_admin (Configurações › Eventos), iguais para todo mundo:
 *
 *   ativado_em    o buraco negro SURGE no alto da tela (pequenino, cresce
 *                 rápido) e fica ali, parado, só entortando a luz em volta.
 *   iniciado_em   a música começa, baixinha, e vai subindo; no drop da faixa
 *                 o sistema inteiro é sugado para dentro do buraco; preto;
 *                 os créditos sobem; «Boas férias» fica na tela.
 *   desligado_em  volta tudo ao normal (a luz acende, se já estava escuro).
 *
 * As fases, a partir do `iniciado_em` (segundos):
 *
 *     0     musica    a faixa entra no ponto certo e sobe até o drop
 *    29     suga      o drop: o sistema é puxado para dentro do buraco
 *    35,4   escuro    a pancada engole o que sobrou; preto, a viagem
 *    44,4   creditos  o corte seco da música: o título, e o rolo sobe
 *   188,4   cartao    os créditos acabaram: «Boas férias» fica até desligar
 *
 * Tudo é função da hora: quem recarregar cai no mesmo ponto, e duas telas
 * com a mesma hora mostram a mesma cena.
 */

export type Fase =
  | 'nada' | 'surge' | 'parado' | 'musica' | 'suga' | 'escuro' | 'creditos' | 'cartao' | 'some' | 'acende';

export interface Estado {
  ativadoEm: number | null;
  iniciadoEm: number | null;
  desligadoEm: number | null;
}

export const ESTADO_VAZIO: Estado = { ativadoEm: null, iniciadoEm: null, desligadoEm: null };

/** O nascimento do buraco. */
export const SURGE_S = 2.6;
/** O drop da música: começa a sucção. */
export const SUGA_T = 29;
/** A pancada: o sistema termina de ser engolido. */
export const ENGOLE_T = 35.4;
/** O corte seco da música: os créditos começam (o 0 de `creditos.ts`). */
export const CREDITOS_T = 44.4;
/** Duração dos créditos até o cartão final ficar sozinho. */
export const CREDITOS_S = 144;
/** Desligado antes de escurecer: o buraco some. */
export const SOME_S = 1.4;
/** Desligado depois de escurecer: a luz acende (`buraco.css`). */
export const ACENDE_S = 7;

/** Onde o buraco mora: no meio, no alto (fração da altura da janela). */
export const Y_BURACO = 0.12;

export interface Momento {
  fase: Fase;
  /** Segundos desde ativar (0 se não ativado). */
  a: number;
  /** Segundos desde iniciar (−1 se não iniciado). */
  t: number;
  /** Segundos dos créditos (`t − CREDITOS_T`); antes deles, negativo. */
  d: number;
  /** Segundos desde desligar (0 se ligado). */
  off: number;
}

const NADA: Momento = { fase: 'nada', a: 0, t: -1, d: -CREDITOS_T, off: 0 };

/** O sistema já tinha sido puxado quando desligaram? (então a luz acende) */
export function escureceu(e: Estado): boolean {
  return e.iniciadoEm !== null && e.desligadoEm !== null && e.desligadoEm - e.iniciadoEm >= SUGA_T * 1000;
}

export function momento(agoraMs: number, e: Estado): Momento {
  if (e.ativadoEm === null) return NADA;
  if (e.desligadoEm !== null) {
    const off = (agoraMs - e.desligadoEm) / 1000;
    if (escureceu(e)) return off < ACENDE_S ? { ...NADA, fase: 'acende', off } : NADA;
    const a = Math.max(0, (e.desligadoEm - e.ativadoEm) / 1000);
    return off < SOME_S ? { ...NADA, fase: 'some', a, off } : NADA;
  }
  const a = Math.max(0, (agoraMs - e.ativadoEm) / 1000);
  const t = e.iniciadoEm === null ? -1 : (agoraMs - e.iniciadoEm) / 1000;
  if (t < 0) return { ...NADA, fase: a < SURGE_S ? 'surge' : 'parado', a };
  const d = t - CREDITOS_T;
  const fase: Fase = t < SUGA_T ? 'musica' : t < ENGOLE_T ? 'suga' : t < CREDITOS_T ? 'escuro' : d < CREDITOS_S ? 'creditos' : 'cartao';
  return { fase, a, t, d, off: 0 };
}

/** O sistema está atrás do preto (ou indo para lá): ninguém mexe nele. */
export const trava = (f: Fase) => f === 'musica' || f === 'suga' || f === 'escuro' || f === 'creditos' || f === 'cartao';
/** O fundo preto dos créditos aparece. */
export const noEscuro = (f: Fase) => f === 'escuro' || f === 'creditos' || f === 'cartao';

export const limitar = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export function suave(a: number, b: number, x: number): number {
  const t = limitar((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Quanto da sucção já foi, de 0 a 1 (acelera como queda livre). */
export function sucao(t: number): number {
  const p = limitar((t - SUGA_T) / (ENGOLE_T - SUGA_T));
  return Math.pow(p, 2.4);
}

export interface Geometria {
  /** Centro do buraco, em px da janela. */
  x: number;
  y: number;
  /** Raio da sombra (o preto), em px. */
  rs: number;
  /** Brilho do disco, de 0 a 1 (passa de 1 no clímax). */
  calor: number;
  /** O campo que entorta a tela em volta: puxão e redemoinho, em fração da caixa do campo. */
  puxar: number;
  girar: number;
}

export function raioDoBuraco(vw: number, vh: number): number {
  return limitar(Math.min(vw, vh) * 0.034, 18, 40);
}

/** Saída de um «pulo» elástico: passa um pouco do tamanho e volta. */
function elastico(k: number): number {
  const c = 1.9;
  const x = k - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
}

export function geometria(m: Momento, vw: number, vh: number): Geometria {
  const x = vw / 2, y = vh * Y_BURACO;
  const r0 = raioDoBuraco(vw, vh);
  const base = Math.min(vw, vh);
  switch (m.fase) {
    case 'surge': {
      // De um ponto ao tamanho cheio em 2,6 s, passando um pouco e voltando.
      const k = limitar(m.a / SURGE_S);
      const cresce = k < 0.08 ? 0 : elastico(limitar((k - 0.08) / 0.62));
      return { x, y, rs: r0 * Math.max(0, cresce), calor: 0.25 + 0.5 * suave(0.1, 0.9, k), puxar: 0.008 * k, girar: 0.01 * k };
    }
    case 'parado':
      return { x, y, rs: r0, calor: 0.62, puxar: 0.008, girar: 0.01 };
    case 'musica': {
      // Esquenta junto com a música, sem crescer.
      const v = Math.pow(limitar(m.t / SUGA_T), 1.5);
      return { x, y, rs: r0, calor: 0.62 + 0.36 * v, puxar: 0.008 + 0.012 * v, girar: 0.01 + 0.016 * v };
    }
    case 'suga': {
      const e = sucao(m.t);
      return { x, y, rs: r0 * (1 + 0.1 * e), calor: 1 + 0.55 * e, puxar: 0.02 + 0.06 * e, girar: 0.026 + 0.08 * e };
    }
    case 'escuro': case 'creditos': case 'cartao': {
      // Do outro lado: arde no fim do clímax da música, acalma no corte e
      // cresce um pouco no 3º clímax (o cartão final).
      const d = m.d;
      const arde = 1 - suave(-1.2, 1.5, d);
      // Logo depois da pancada o campo ainda está no máximo da sucção e
      // desce em 2 s: nada corta de um quadro para o outro.
      const resta = posPancada(d);
      const climax = suave(128, 138, d) * (1 - suave(141.5, 146, d) * 0.6);
      return {
        x, y,
        rs: r0 + base * 0.016 * climax + r0 * 0.1 * arde,
        calor: 0.6 + 0.85 * arde + 0.5 * climax + 0.1 * resta,
        puxar: 0.012 + 0.068 * resta,
        girar: 0.014 + 0.092 * resta,
      };
    }
    case 'some': {
      const k = limitar(m.off / SOME_S);
      const fecha = 1 - Math.pow(k, 1.6);
      return { x, y, rs: r0 * fecha, calor: 0.62 * fecha, puxar: 0.008 * fecha, girar: 0.01 * fecha };
    }
    default:
      return { x, y, rs: 0, calor: 0, puxar: 0, girar: 0 };
  }
}

/** O que ainda resta da sucção depois da pancada, de 1 a 0 em ~2 s (`d` dos créditos). */
export const posPancada = (d: number) => 1 - suave(ENGOLE_T - CREDITOS_T, ENGOLE_T - CREDITOS_T + 2.2, d);

/** A tempestade de poeira do outro lado: forte na viagem, some antes do título. */
export const tempestade = (d: number) => suave(ENGOLE_T - CREDITOS_T - 0.4, ENGOLE_T - CREDITOS_T + 0.8, d) * (1 - suave(-3.2, -0.2, d));

export const doisDigitos = (n: number) => (n < 10 ? `0${n}` : String(n));

/** «2:05», «0:09». */
export function formatar(s: number): string {
  const v = Math.max(0, Math.floor(s));
  return `${Math.floor(v / 60)}:${doisDigitos(v % 60)}`;
}
