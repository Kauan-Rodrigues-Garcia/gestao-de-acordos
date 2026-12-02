/**
 * As contas do relógio da virada (`RelogioDaVirada.tsx`), puras para o teste:
 * quanto falta, em dias/horas/minutos/segundos, e quanto esperar até o próximo
 * segundo cheio (o tique-taque cai na virada do segundo, junto com o número).
 */
import { MEIA_NOITE_2027 } from '../fase';

export interface Partes {
  dias: number;
  horas: number;
  minutos: number;
  segundos: number;
  /** Já passou da meia-noite de 2027. */
  virou: boolean;
}

/** Quanto falta para `alvo`, arredondado para cima no segundo (00:00:00:01 até o fim). */
export function partesAte(agoraMs: number, alvo = MEIA_NOITE_2027): Partes {
  const falta = alvo - agoraMs;
  if (falta <= 0) return { dias: 0, horas: 0, minutos: 0, segundos: 0, virou: true };
  const s = Math.ceil(falta / 1000);
  return {
    dias: Math.floor(s / 86400),
    horas: Math.floor(s / 3600) % 24,
    minutos: Math.floor(s / 60) % 60,
    segundos: s % 60,
    virou: false,
  };
}

/** Milissegundos até o próximo segundo cheio da contagem (nunca zero). */
export function ateOProximoSegundo(agoraMs: number, alvo = MEIA_NOITE_2027): number {
  const resto = (alvo - agoraMs) % 1000;
  const ms = resto > 0 ? resto : resto + 1000;
  return ms < 5 ? ms + 1000 : ms;
}

export function doisDigitos(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
