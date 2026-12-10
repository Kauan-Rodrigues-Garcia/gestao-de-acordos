import { useSyncExternalStore } from 'react';

/*
 * Abrir o livro de recordações de qualquer lugar (a roda, a bolha da câmera, a
 * faixa). O `<LivroDeRecordacoes />` mora uma vez na página e ouve este estado.
 * Fica fora do arquivo do componente para o Fast Refresh (react-refresh).
 */

export type AbaDoLivro = 'livro' | 'minhas';

let livroAberto: AbaDoLivro | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => { for (const f of ouvintes) f(); };

export function abrirLivro(aba: AbaDoLivro = 'livro') { livroAberto = aba; avisar(); }
export function fecharLivro() { livroAberto = null; avisar(); }
export const useLivroAberto = () => useSyncExternalStore(
  f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; },
  () => livroAberto,
  (): null => null,
);
