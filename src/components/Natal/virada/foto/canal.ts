/**
 * O canal da cabine: por onde os dois navegadores da dupla combinam a foto
 * (`combinado.ts`). Só sinal, nada de dado: vai por `broadcast` do Supabase
 * Realtime, como o «digitando» das solicitações de WhatsApp — nada é gravado
 * no banco, e nada sobrevive a um F5 (de propósito: o pedido de foto só vale
 * enquanto os dois estão ali).
 *
 * O tópico é da volta e da cabine (`roda-foto-<chave>-<cabine>`): só a dupla
 * daquela viagem escuta, e o `combinado` ignora mensagem de quem não é o par.
 *
 * No laboratório (`/lab-virada.html`, sem login) o canal é o
 * `BroadcastChannel` do navegador: duas abas do lab conversam como se fossem
 * os dois da cabine (`?eu=1` numa, `?eu=2` na outra).
 */
import { supabase } from '@/lib/supabase';
import type { Mensagem } from './combinado';

export interface CanalDaCabine {
  enviar(m: Mensagem): void;
  fechar(): void;
}

type Abridor = (topico: string, aoReceber: (m: Mensagem) => void, aoAbrir: () => void) => CanalDaCabine;

const EVENTO = 'foto';

const peloSupabase: Abridor = (topico, aoReceber, aoAbrir) => {
  const ch = supabase.channel(topico, { config: { broadcast: { self: false } } });
  let aberto = false;
  ch.on('broadcast', { event: EVENTO }, ({ payload }) => { if (payload && typeof payload === 'object') aoReceber(payload as Mensagem); })
    .subscribe(status => {
      if (status === 'SUBSCRIBED' && !aberto) { aberto = true; aoAbrir(); }
    });
  return {
    enviar: m => { void ch.send({ type: 'broadcast', event: EVENTO, payload: m }); },
    fechar: () => { void supabase.removeChannel(ch); },
  };
};

const peloNavegador: Abridor = (topico, aoReceber, aoAbrir) => {
  const ch = new BroadcastChannel(topico);
  ch.onmessage = e => aoReceber(e.data as Mensagem);
  window.setTimeout(aoAbrir, 0);
  return { enviar: m => ch.postMessage(m), fechar: () => ch.close() };
};

let abridor: Abridor = peloSupabase;

/** Só o laboratório: as abas conversam pelo navegador, sem Supabase. */
export function usarCanalDoNavegador() { abridor = peloNavegador; }

export const topicoDaCabine = (chave: number, cabine: number) => `roda-foto-${chave}-${cabine}`;

export function abrirCanalDaCabine(topico: string, aoReceber: (m: Mensagem) => void, aoAbrir: () => void): CanalDaCabine {
  return abridor(topico, aoReceber, aoAbrir);
}
