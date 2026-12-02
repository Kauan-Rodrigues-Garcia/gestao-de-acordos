import { useSyncExternalStore } from 'react';
import type { FotoDaCabine } from './useFotoDaCabine';

/**
 * A foto da cabine é UMA só no sistema inteiro (02/12/2026, Cleber: «o aviso
 * tem de aparecer em qualquer tela, não só no Analítico»). Quem cuida dela é
 * o `FotoDaRodaGlobal`, montado no Layout: abre o canal da cabine, avisa com
 * som quando o par pede a foto e mostra a foto pronta em qualquer página. A
 * roda-gigante do Analítico só LÊ daqui (a câmera da cabine), sem abrir um
 * segundo canal com o mesmo tópico.
 */
export interface FotoDaRoda {
  foto: FotoDaCabine;
  /** A minha cabine na roda (-1: não estou em nenhuma). */
  minha: number;
  nomePar: string;
}

let atual: FotoDaRoda | null = null;
const ouvintes = new Set<() => void>();

export function publicarFotoDaRoda(f: FotoDaRoda | null) {
  atual = f;
  for (const o of ouvintes) o();
}

export function useFotoDaRoda(): FotoDaRoda | null {
  return useSyncExternalStore(
    o => { ouvintes.add(o); return () => { ouvintes.delete(o); }; },
    () => atual,
    (): FotoDaRoda | null => null,
  );
}
