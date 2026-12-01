/** A contagem para a meia-noite de 2027 (a TV do chalé e o balão dela). */
import { MEIA_NOITE_2027 } from './fase';

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** Quanto falta para a meia-noite de 2027: em dias, ou o relógio no último dia. */
export function faltaPara2027(agoraMs: number): { grande: string; pequeno: string; virou: boolean } {
  const falta = MEIA_NOITE_2027 - agoraMs;
  if (falta <= 0) return { grande: '2027', pequeno: 'FELIZ ANO NOVO!', virou: true };
  // Mais de um dia: os dias que faltam, contando o de hoje (1º/12 de manhã → 31).
  if (falta >= 86_400_000) return { grande: String(Math.ceil(falta / 86_400_000)), pequeno: 'DIAS', virou: false };
  const s = Math.floor(falta / 1000);
  return { grande: `${doisDigitos(Math.floor(s / 3600))}:${doisDigitos(Math.floor(s / 60) % 60)}:${doisDigitos(s % 60)}`, pequeno: 'PARA 2027', virou: false };
}
