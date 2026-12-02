/**
 * Quem vai em cada cabine da roda-gigante (Cleber, 30/11/2026): duas pessoas
 * do MESMO setor por cabine, sorteadas da FILA PRÓPRIA da roda
 * (`natal_roda_inscricoes`, migration 20261202110000: a fila do trenzinho NÃO
 * conta — Cleber, 02/12/2026).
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
 *
 * A roda ESPERA a fila (Cleber, 02/12/2026: «fica parada até as pessoas irem
 * entrando na fila; entrou 2 do mesmo setor, vai sorteando»). Só par
 * completo embarca. Sem nenhum par na fila, o banco devolve a volta vazia e
 * NÃO grava (`fn_natal_roda_cabines`), e a volta vazia é perguntada de novo a
 * cada `REPERGUNTA_MS`: assim que entram dois do mesmo setor, a próxima
 * pergunta sorteia e a roda volta a girar (`rodaEsperando`).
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
/** As voltas que vieram vazias (sem par na fila) e quando: são perguntadas de novo. */
const vaziasEm = new Map<number, number>();
/** De quanto em quanto tempo a volta vazia é perguntada de novo (a fila pode ter ganhado um par). */
export const REPERGUNTA_MS = 20_000;

const vazia = (c: Cabines) => c.every(x => x.length === 0);
function guardar(chave: number, cabines: Cabines) {
  porChave.set(chave, cabines);
  if (vazia(cabines)) vaziasEm.set(chave, Date.now());
  else vaziasEm.delete(chave);
}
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
let avisouSemFuncao = false;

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
  // Só par completo embarca (quem está sozinho no setor espera o par).
  const pares = paresDoDia(elenco, dia).filter(p => p.length === 2);
  const n = voltaDaChave(chave);
  const cabines: Cabines = Array.from({ length: CABINES }, (_, i) => {
    if (!pares.length) return [];
    const k = (((n * CABINES + i) % pares.length) + pares.length) % pares.length;
    return pares[k].map(({ id, nome, setor, foto }) => ({ id, nome, setor, foto }));
  });
  guardar(chave, cabines);
  if (!avisouLocal) {
    avisouLocal = true;
    console.info('[roda-gigante] sorteio local (dev): fn_natal_roda_cabines ainda não está no banco.');
  }
}

// ── As cabines ───────────────────────────────────────────────────────────────

interface LinhaDoBanco { cabine: number; ordem: number; perfil_id: string; nome: string; foto_url: string | null; setor_nome: string | null }

async function pedir(chave: number) {
  if (pedindo.has(chave)) return;
  const vaziaEm = vaziasEm.get(chave);
  if (porChave.has(chave) && (vaziaEm === undefined || Date.now() - vaziaEm < REPERGUNTA_MS)) return;
  pedindo.add(chave);
  try {
    const { data, error } = await rpcSemTipo<LinhaDoBanco[]>('fn_natal_roda_cabines', { p_chave: chave });
    if (error) {
      if (import.meta.env.DEV && semFuncao(error.message)) await sortearAqui(chave);
      else if (semFuncao(error.message)) {
        // Em produção antes da migration: a roda fica esperando a fila (e pergunta de
        // novo de tempos em tempos), em vez de girar vazia dizendo «sorteando».
        guardar(chave, Array.from({ length: CABINES }, (): Sorteado[] => []));
        if (!avisouSemFuncao) { avisouSemFuncao = true; console.warn('[roda-gigante] fn_natal_roda_cabines ainda não está no banco.'); }
      } else console.warn('[roda-gigante] cabines:', error.message);
      return;
    }
    const cabines: Cabines = Array.from({ length: CABINES }, (): Sorteado[] => []);
    for (const l of [...(data ?? [])].sort((a, b) => a.cabine - b.cabine || a.ordem - b.ordem)) {
      cabines[l.cabine]?.push({ id: l.perfil_id, nome: l.nome, setor: l.setor_nome, foto: l.foto_url });
    }
    guardar(chave, cabines);
  } finally {
    pedindo.delete(chave);
    avisar();
  }
}

/** Só o laboratório (sem banco): cabines de mentira por chave. */
export function semearCabinesParaLaboratorio(chave: number, cabines: Cabines) {
  guardar(chave, cabines);
  avisar();
}

/**
 * A roda está esperando a fila? Todas as voltas à vista já responderam e
 * vieram vazias (nenhum par do mesmo setor na fila). Enquanto alguma não
 * respondeu, não está esperando (não para a roda à toa no carregamento).
 */
export function rodaEsperando(mapa: ReadonlyMap<number, Cabines>, chaves: readonly number[]): boolean {
  if (!chaves.length) return false;
  return chaves.every(c => { const cab = mapa.get(c); return cab !== undefined && vazia(cab); });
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
    const pedirTodas = () => { for (const c of juntas.split(',')) if (c) void pedir(Number(c)); };
    pedirTodas();
    // As vazias, de novo de tempos em tempos (`pedir` pula as que já têm gente).
    const id = window.setInterval(pedirTodas, REPERGUNTA_MS);
    return () => { ouvintes.delete(f); window.clearInterval(id); };
  }, [juntas]);
  return porChave;
}
