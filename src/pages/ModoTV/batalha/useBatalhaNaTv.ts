/**
 * useBatalhaNaTv.ts — a batalha do painel desta TV. Lê ao ligar e de 15 em 15 s
 * (sem batalha, o banco responde nulo); o aviso do canal da TV adianta a leitura.
 */
import { useCallback, useEffect } from 'react';
import { LOCAL, tokenLocal } from './bancoLocal';
import { batalhaDaTv, lerAviso, ouvirTvLocal } from './servico';
import { useBatalha } from './useBatalha';
import type { EstadoBatalha } from './tipos';

export function useBatalhaNaTv(tokenDaTv: string | null, painelId: string | null) {
  const token = LOCAL && painelId ? tokenLocal(painelId) : tokenDaTv;
  const ler = useCallback(async () => {
    if (!token || !painelId) return null;
    const e = await batalhaDaTv(token);
    return e?.partida.estado === 'aberta' ? e : null;
  }, [token, painelId]);
  const { estado, mira, noAr, aplicar, reler, aoAviso } = useBatalha<EstadoBatalha>(ler, { releituraMs: 15_000 });
  // Sem a migration, ou sem rede: o rodízio segue como sempre.
  useEffect(() => { aplicar(null); reler().catch(() => {}); }, [ler, reler, aplicar]);
  const avisar = useCallback((p: Record<string, unknown>) => { const a = lerAviso(p); if (a) aoAviso(a); }, [aoAviso]);
  useEffect(() => (LOCAL && painelId ? ouvirTvLocal(painelId, avisar) : undefined), [painelId, avisar]);
  return { estado, token, mira, noAr, aplicar, aoAviso: avisar };
}
