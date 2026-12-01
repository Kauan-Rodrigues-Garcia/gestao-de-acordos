/**
 * Quem vai em cada cabine da roda-gigante (Cleber, 30/11/2026): duas pessoas
 * do MESMO setor por cabine, sorteadas da mesma fila do trenzinho — quem já
 * tinha inserido o ticket do trem está na roda, sem fazer nada.
 *
 * O sorteio é do banco e fica gravado, igual ao do trem (migration
 * 20261130180000, `fn_natal_roda_cabines`): a primeira pergunta pela volta
 * sorteia, as outras leem — a mesma roda, as mesmas pessoas para todo mundo.
 * O setor é o do cadastro (`perfis.setor_id`): quem é clone num setor
 * alternativo gira com o pessoal do setor de origem.
 *
 * Só no `npm run dev`, sem a função no banco, o sorteio sai daqui: as pessoas
 * que o login enxerga, como se todas estivessem na fila, em pares do mesmo
 * setor, cada dia numa ordem.
 */
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rpcSemTipo } from '@/lib/supabaseSemTipo';
import type { Sorteado } from '../../trem/passageiros';
import { CABINES, voltaDaChave } from './giro';

/** As cabines de uma volta: `CABINES` posições, cada uma com 0, 1 ou 2 pessoas. */
export type Cabines = Sorteado[][];

const porChave = new Map<number, Cabines>();
const pedindo = new Set<number>();
const ouvintes = new Set<() => void>();
const avisar = () => { for (const f of ouvintes) f(); };

const semFuncao = (msg: string) => /fn_natal_roda|could not find|does not exist/i.test(msg);

// ── O sorteio local (só no dev, sem a função no banco) ───────────────────────

function espalhar(texto: string) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

interface Pessoa extends Sorteado { setorId: string | null }

let elencoLocal: Promise<Pessoa[]> | null = null;
let avisouLocal = false;

function lerElencoLocal(): Promise<Pessoa[]> {
  elencoLocal ??= Promise.all([
    supabase.from('perfis').select('id, nome, foto_url, setor_id, ativo, arquivado, situacao'),
    supabase.from('setores').select('id, nome'),
  ]).then(([pessoas, setores]) => {
    const setor = new Map((setores.data ?? []).map(s => [s.id, s.nome]));
    return (pessoas.data ?? [])
      .filter(p => p.ativo && !p.arquivado && p.situacao !== 'desligado' && p.foto_url?.trim())
      .map(p => ({ id: p.id, nome: p.nome, setor: p.setor_id ? setor.get(p.setor_id) ?? null : null, foto: p.foto_url, setorId: p.setor_id }));
  });
  return elencoLocal;
}

/**
 * Os pares do dia: cada pessoa, na ordem do dia, faz par com a próxima do
 * mesmo setor que ainda está sozinha. Quem sobra sem par vai sozinho, no fim.
 * Exportada para o teste.
 */
export function paresDoDia<T extends { id: string; setorId: string | null }>(elenco: readonly T[], semente: string): T[][] {
  const ordem = [...elenco].sort((a, b) => espalhar(`${semente}:${a.id}`) - espalhar(`${semente}:${b.id}`));
  const esperando = new Map<string, T>();
  const pares: T[][] = [];
  for (const p of ordem) {
    const setor = p.setorId ?? '—';
    const par = esperando.get(setor);
    if (par) { pares.push([par, p]); esperando.delete(setor); }
    else esperando.set(setor, p);
  }
  return [...pares, ...[...esperando.values()].map(p => [p])];
}

async function sortearAqui(chave: number) {
  const elenco = await lerElencoLocal();
  const dia = new Date(chave * 60_000 - 3 * 3_600_000).toISOString().slice(0, 10);
  const pares = paresDoDia(elenco, dia);
  const n = voltaDaChave(chave);
  const cabines: Cabines = Array.from({ length: CABINES }, (_, i) => {
    if (!pares.length) return [];
    const k = (((n * CABINES + i) % pares.length) + pares.length) % pares.length;
    return pares[k].map(({ id, nome, setor, foto }) => ({ id, nome, setor, foto }));
  });
  porChave.set(chave, cabines);
  if (!avisouLocal) {
    avisouLocal = true;
    console.info('[roda-gigante] sorteio local (dev): fn_natal_roda_cabines ainda não está no banco.');
  }
}

// ── As cabines ───────────────────────────────────────────────────────────────

interface LinhaDoBanco { cabine: number; ordem: number; perfil_id: string; nome: string; foto_url: string | null; setor_nome: string | null }

async function pedir(chave: number) {
  if (porChave.has(chave) || pedindo.has(chave)) return;
  pedindo.add(chave);
  try {
    const { data, error } = await rpcSemTipo<LinhaDoBanco[]>('fn_natal_roda_cabines', { p_chave: chave });
    if (error) {
      if (import.meta.env.DEV && semFuncao(error.message)) await sortearAqui(chave);
      else console.warn('[roda-gigante] cabines:', error.message);
      return;
    }
    const cabines: Cabines = Array.from({ length: CABINES }, (): Sorteado[] => []);
    for (const l of [...(data ?? [])].sort((a, b) => a.cabine - b.cabine || a.ordem - b.ordem)) {
      cabines[l.cabine]?.push({ id: l.perfil_id, nome: l.nome, setor: l.setor_nome, foto: l.foto_url });
    }
    porChave.set(chave, cabines);
  } finally {
    pedindo.delete(chave);
    avisar();
  }
}

/** Só o laboratório (sem banco): cabines de mentira por chave. */
export function semearCabinesParaLaboratorio(chave: number, cabines: Cabines) {
  porChave.set(chave, cabines);
  avisar();
}

/**
 * As cabines das voltas pedidas (pela chave). Cada chave é pedida uma vez e
 * guardada enquanto a página está aberta. Devolve o mapa inteiro: quem chama
 * pega a sua chave (`undefined` enquanto chega).
 */
export function useCabines(chaves: readonly number[]): ReadonlyMap<number, Cabines> {
  const [, setVersao] = useState(0);
  const juntas = chaves.join(',');
  useEffect(() => {
    const f = () => setVersao(v => v + 1);
    ouvintes.add(f);
    for (const c of juntas.split(',')) if (c) void pedir(Number(c));
    return () => { ouvintes.delete(f); };
  }, [juntas]);
  return porChave;
}
