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

function gravar(nova: MinhaFoto[]) {
  lista = nova.slice(0, MAXIMO);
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
