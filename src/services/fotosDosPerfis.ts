// src/services/fotosDosPerfis.ts
/**
 * `foto_url` de vários perfis de uma vez, em lotes.
 *
 * Por que em lotes (14/12/2026): no Supabase do Coolify o Kong recusa URL acima
 * de ~8 KB com 414, e o servidor do link único recusa acima de ~16 KB com 431.
 * Na nuvem o limite era maior. Cada id no `id=in.(…)` custa ~39 bytes, então
 * o Analítico com 200+ operadores pedia as fotos numa URL só, recebia 414 e,
 * como o erro era ignorado, a lista inteira ficava só com as iniciais.
 *
 * 100 ids por pedido = ~4 KB de URL, com folga para o resto da consulta.
 * Lote que falhar fica fora do mapa (iniciais), sem derrubar os outros.
 */
import { supabase } from '@/lib/supabase';

export const IDS_POR_PEDIDO_FOTOS = 100;

export async function buscarFotosDosPerfis(
  ids: readonly string[],
): Promise<Record<string, string | null>> {
  const unicos = [...new Set(ids.filter(Boolean))];
  const fatias: string[][] = [];
  for (let i = 0; i < unicos.length; i += IDS_POR_PEDIDO_FOTOS) {
    fatias.push(unicos.slice(i, i + IDS_POR_PEDIDO_FOTOS));
  }
  const respostas = await Promise.all(fatias.map(fatia => supabase
    .from('perfis')
    .select('id, foto_url')
    .in('id', fatia)));

  const m: Record<string, string | null> = {};
  for (const { data, error } of respostas) {
    if (error) {
      console.warn('[fotosDosPerfis] lote sem foto:', error.message);
      continue;
    }
    for (const p of (data ?? []) as { id: string; foto_url: string | null }[]) m[p.id] = p.foto_url;
  }
  return m;
}
