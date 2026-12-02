/**
 * As fotos que EU tirei na roda-gigante, guardadas neste navegador
 * (`localStorage`): quem fechou a foto sem mandar para o livro pode abrir de
 * novo depois e mandar (Cleber, 01/12/2026). Só os dados da foto (semente,
 * cabine, a dupla); o desenho sai de novo do modelo (`modelos.tsx`).
 */
import { useSyncExternalStore } from 'react';
import type { DadosDaFoto } from './modelos';

const CHAVE = 'virada:roda:minhas-fotos';
const MAXIMO = 40;

export interface MinhaFoto extends DadosDaFoto {
  /** Já mandei para o livro (o meu lado). */
  enviei: boolean;
}

const ouvintes = new Set<() => void>();
const VAZIA: MinhaFoto[] = [];
let lista: MinhaFoto[] | null = null;

function ler(): MinhaFoto[] {
  if (lista) return lista;
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    lista = Array.isArray(v) ? (v as MinhaFoto[]).filter(f => typeof f?.semente === 'number' && Array.isArray(f.pessoas)) : [];
  } catch { lista = []; }
  return lista;
}

/**
 * Passou de `MAXIMO`: saem as mais antigas JÁ ENVIADAS (estão no livro). A que
 * falta enviar nunca sai — sem ela, a dupla não tem mais como mandar
 * (auditoria de 02/12/2026, noite).
 */
export function cortarFotos<T extends { enviei: boolean }>(l: readonly T[], maximo = MAXIMO): T[] {
  let sobra = l.length - maximo;
  if (sobra <= 0) return [...l];
  const fora = new Set<number>();
  for (let i = l.length - 1; i >= 0 && sobra > 0; i--) if (l[i].enviei) { fora.add(i); sobra--; }
  return l.filter((_, i) => !fora.has(i));
}

/**
 * Junta às do navegador as fotos das minhas duplas que vêm do banco
 * (`fn_natal_roda_minhas_fotos`): a do navegador fica como está (o número
 * vem do banco se faltar), a que só o banco tem entra. A mais nova em cima.
 */
export function juntarFotos(locais: readonly MinhaFoto[], doBanco: readonly DadosDaFoto[]): MinhaFoto[] {
  const banco = new Map(doBanco.map(f => [f.semente, f]));
  const juntas: MinhaFoto[] = locais.map(f => {
    const b = banco.get(f.semente);
    return b?.numero && !f.numero ? { ...f, numero: b.numero } : f;
  });
  const tem = new Set(locais.map(f => f.semente));
  for (const f of doBanco) if (!tem.has(f.semente)) juntas.push({ ...f, enviei: false });
  return juntas.sort((a, b) => b.quando - a.quando);
}

/** As fotos das minhas duplas que o banco guarda (de qualquer computador). */
export function juntarFotosDoBanco(doBanco: readonly DadosDaFoto[]) {
  if (!doBanco.length) return;
  const atual = ler();
  const juntas = juntarFotos(atual, doBanco);
  const mudou = juntas.length !== atual.length || juntas.some((f, i) => f !== atual[i]);
  if (mudou) gravar(juntas);
}

function gravar(nova: MinhaFoto[]) {
  lista = cortarFotos(nova);
  try { localStorage.setItem(CHAVE, JSON.stringify(lista)); } catch { /* cheio ou privado: fica só na memória */ }
  for (const f of ouvintes) f();
}

if (typeof window !== 'undefined') {
  // Outra aba mexeu (o laboratório abre duas): relê.
  window.addEventListener('storage', e => { if (e.key === CHAVE) { lista = null; for (const f of ouvintes) f(); } });
}

/** Guarda a foto que acabou de sair (a mais nova em cima; a mesma semente não repete). */
export function guardarFoto(f: DadosDaFoto) {
  const atual = ler();
  if (atual.some(x => x.semente === f.semente)) return;
  gravar([{ ...f, enviei: false }, ...atual]);
}

export function marcarEnviada(semente: number) {
  gravar(ler().map(f => (f.semente === semente ? { ...f, enviei: true } : f)));
}

export function useMinhasFotos(): readonly MinhaFoto[] {
  return useSyncExternalStore(
    f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; },
    ler,
    () => VAZIA,
  );
}
