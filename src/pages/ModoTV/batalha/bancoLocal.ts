/**
 * bancoLocal.ts — no `npm run dev`, a batalha roda dentro do gestão de verdade
 * (login, menu, Modo TV, tudo igual), mas as chamadas DELA vão para um Postgres
 * no próprio computador (`vite-plugins/lab-batalha.ts`), com a migration real.
 * Assim dá para testar antes de o banco de produção conhecer a batalha, e sem
 * escrever nada nele.
 *
 * Entram quem está logado e 20 pessoas inventadas. Fora do `npm run dev`,
 * `LOCAL` é falso e este arquivo não vai para o site.
 */
import { supabase } from '@/lib/supabase';
import type { Transporte } from './servico';

export const LOCAL = import.meta.env.MODE === 'development';

const CAMINHO = '/__lab/batalha';

export interface QuemEstaLogado { id: string; nome: string; foto: string | null; cargo: string; setor: string | null }
let eu: QuemEstaLogado | null = null;
/** O `Layout` conta quem está logado: a pessoa entra no banco local com o nome e a foto dela. */
export function identificar(p: QuemEstaLogado): void { eu = p; }

/** A chave da TV de teste de um painel (o banco local aceita esta no lugar do pareamento). */
export const tokenLocal = (painelId: string) => painelId.replace(/-/g, '').repeat(2);

export const recomecar = () => fetch(`${CAMINHO}/zerar`, { method: 'POST' }).then(() => undefined);

type Ouvinte = (p: Record<string, unknown>) => void;
const ouvintes = new Map<string, Set<Ouvinte>>();
let desde = -1;
let rodando = false;

/** No lugar do Realtime: pergunta os avisos novos. Para sozinho quando ninguém ouve. */
async function perguntar(): Promise<void> {
  if (!ouvintes.size) { rodando = false; desde = -1; return; }
  try {
    const r = await fetch(`${CAMINHO}/sinais?desde=${Math.max(0, desde)}&topicos=${[...ouvintes.keys()].join(',')}`);
    const { sinais, ate } = await r.json() as { sinais: { topic: string; payload: Record<string, unknown> }[]; ate: number };
    // Na primeira volta só marca de onde começar; se o banco local foi refeito, também.
    if (desde >= 0 && ate >= desde) for (const s of sinais) ouvintes.get(s.topic)?.forEach(f => f(s.payload));
    desde = ate;
  } catch { /* o servidor local está reiniciando */ }
  setTimeout(() => void perguntar(), 120);
}

export const transporteLocal: Transporte = {
  async rpc<T>(nome: string, args: Record<string, unknown>): Promise<T> {
    // A TV não tem login; o resto age como quem está na sessão (no «Entrar como», a outra pessoa).
    const uid = nome.startsWith('fn_tv_') ? null : (await supabase.auth.getSession()).data.session?.user.id ?? null;
    const r = await fetch(`${CAMINHO}/rpc`, { method: 'POST', body: JSON.stringify({ uid, nome, args, eu: eu?.id === uid ? eu : null }) });
    const corpo = await r.json();
    if (!r.ok) throw new Error(corpo.erro);
    return corpo as T;
  },
  ouvir(topico, aoAviso) {
    const s = ouvintes.get(topico) ?? new Set<Ouvinte>();
    ouvintes.set(topico, s.add(aoAviso));
    if (!rodando) { rodando = true; void perguntar(); }
    return () => { s.delete(aoAviso); if (!s.size) ouvintes.delete(topico); };
  },
};
