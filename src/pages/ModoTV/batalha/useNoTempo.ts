/**
 * useNoTempo.ts — o estado como a TV está mostrando agora (`roteiro.ts`), para o
 * que fica em volta do tabuleiro: o card de quem joga, a fila e a lista do líder.
 * Assim «É a sua vez!» aparece junto com a TV, e ninguém lê o resultado antes de
 * o foguete cair.
 */
import { startTransition, useEffect, useState } from 'react';
import { horaDoBanco } from './relogio';
import { noTempo } from './roteiro';
import type { EstadoBatalha } from './tipos';

export function useNoTempo<E extends EstadoBatalha>(estado: E | null): E | null {
  const [visto, setVisto] = useState<E | null>(() => estado && noTempo(estado, horaDoBanco()).visto);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const passo = () => {
      const hora = horaDoBanco(), r = estado && noTempo(estado, hora);
      // Em transição: uma lista de 300 pessoas não segura o quadro do foguete.
      startTransition(() => setVisto(r && r.visto));
      if (r?.proximo != null) t = setTimeout(passo, r.proximo - hora + 4);
    };
    passo();
    return () => clearTimeout(t);
  }, [estado]);
  return visto;
}
