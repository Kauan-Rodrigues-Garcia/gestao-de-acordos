/**
 * O livro de recordações da roda-gigante (Cleber, 01/12/2026): as fotos que a
 * dupla tirou na cabine e que OS DOIS mandaram para o livro. Quem manda só o
 * seu lado; a foto entra no livro quando o par também manda (migration
 * 20261201160000: `fn_natal_livro_enviar`, `fn_natal_livro_estado`,
 * `fn_natal_livro_ler`).
 *
 * No laboratório (sem login) e no `npm run dev` sem a migration no banco, o
 * livro mora no `localStorage` (as duas abas do lab dividem): cada «enviar»
 * marca o lado de quem mandou, e com os dois a foto publica.
 */
import { useCallback, useEffect, useState } from 'react';
import { rpcSemTipo } from '@/lib/supabaseSemTipo';
import type { DadosDaFoto, PessoaDaFoto } from './modelos';

export interface FotoDoLivro extends DadosDaFoto {
  /** Quando o segundo mandou (`null`: ainda falta alguém — só a dupla vê). */
  publicadaEm: number | null;
  envieiEu: boolean;
  enviouPar: boolean;
}

export interface EstadoDoEnvio { envieiEu: boolean; enviouPar: boolean }

// ── O livro no navegador (lab / dev sem a função) ────────────────────────────

const CHAVE_LOCAL = 'virada:livro:local';
interface LinhaLocal { dados: DadosDaFoto; enviou: Record<string, number> }

let local = false;
let meuIdLocal: string | null = null;
let avisouLocal = false;

/** Só o laboratório: o livro no navegador, com `meuId` como quem está logado. */
export function usarLivroDoNavegador(meuId: string | null, semente?: (dados: DadosDaFoto[]) => void) {
  local = true;
  meuIdLocal = meuId;
  if (semente && lerLocal().length === 0) {
    const demo: DadosDaFoto[] = [];
    semente(demo);
    gravarLocal(demo.map((d, i) => ({ dados: d, enviou: Object.fromEntries(d.pessoas.map(p => [p.id, d.quando + 60_000 + i])) })));
  }
}

function lerLocal(): LinhaLocal[] {
  try { const v = JSON.parse(localStorage.getItem(CHAVE_LOCAL) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function gravarLocal(l: LinhaLocal[]) {
  try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(l)); } catch { /* cheio */ }
}
const mesmaFoto = (a: DadosDaFoto, b: DadosDaFoto) => a.chave === b.chave && a.cabine === b.cabine && a.semente === b.semente;

function estadoLocal(l: LinhaLocal, eu: string | null): FotoDoLivro {
  const par = l.dados.pessoas.find(p => p.id !== eu);
  const dois = l.dados.pessoas.every(p => l.enviou[p.id]);
  return {
    ...l.dados,
    publicadaEm: dois ? Math.max(...l.dados.pessoas.map(p => l.enviou[p.id])) : null,
    envieiEu: !!(eu && l.enviou[eu]),
    enviouPar: !!(par && l.enviou[par.id]),
  };
}

function enviarLocal(d: DadosDaFoto, eu: string): EstadoDoEnvio {
  const todas = lerLocal();
  let l = todas.find(x => mesmaFoto(x.dados, d));
  if (!l) { l = { dados: d, enviou: {} }; todas.push(l); }
  l.enviou[eu] ??= Date.now();
  gravarLocal(todas);
  const e = estadoLocal(l, eu);
  return { envieiEu: e.envieiEu, enviouPar: e.enviouPar };
}

function lerLivroLocal(eu: string | null): FotoDoLivro[] {
  return lerLocal().map(l => estadoLocal(l, eu)).filter(f => f.publicadaEm !== null || f.pessoas.some(p => p.id === eu));
}

/** Só o laboratório: a dupla de mentira (`?par=auto`) manda a foto do lado dela. */
export function enviarComoOutroNoLaboratorio(d: DadosDaFoto, id: string) { enviarLocal(d, id); avisar(); }

const semFuncao = (msg: string) => /fn_natal_livro|could not find|does not exist|natal_roda_cabines/i.test(msg);
function cairNoLocal(msg: string): boolean {
  if (!import.meta.env.DEV || !semFuncao(msg)) return false;
  if (!avisouLocal) { avisouLocal = true; console.info('[livro] no navegador (dev): a migration 20261201160000 ainda não está no banco.'); }
  local = true;
  return true;
}

// ── O livro no banco ─────────────────────────────────────────────────────────

interface LinhaDoLivro {
  chave: number; cabine: number; semente: number; tirada_em: string; publicada_em: string | null;
  enviou_eu: boolean; enviou_par: boolean;
  a_id: string; a_nome: string; a_foto: string | null; a_setor: string | null;
  b_id: string; b_nome: string; b_foto: string | null; b_setor: string | null;
}

const ouvintes = new Set<() => void>();
const avisar = () => { for (const f of ouvintes) f(); };

/** Manda a foto para o livro (o meu lado). Devolve quem já mandou. */
export async function enviarParaOLivro(d: DadosDaFoto, meuId: string): Promise<EstadoDoEnvio> {
  if (local) { const r = enviarLocal(d, meuIdLocal ?? meuId); avisar(); return r; }
  const { data, error } = await rpcSemTipo<{ enviou_eu: boolean; enviou_par: boolean }[]>('fn_natal_livro_enviar', {
    p_chave: d.chave, p_cabine: d.cabine, p_semente: d.semente, p_tirada_em: new Date(d.quando).toISOString(),
  });
  if (error) {
    if (cairNoLocal(error.message)) { const r = enviarLocal(d, meuId); avisar(); return r; }
    throw new Error(error.message);
  }
  avisar();
  const l = data?.[0];
  return { envieiEu: !!l?.enviou_eu, enviouPar: !!l?.enviou_par };
}

/** Quem já mandou essa foto (para a tela da foto saber se falta o par). */
export async function estadoDoEnvio(d: DadosDaFoto, meuId: string): Promise<EstadoDoEnvio> {
  if (local) {
    const l = lerLocal().find(x => mesmaFoto(x.dados, d));
    return l ? (({ envieiEu, enviouPar }) => ({ envieiEu, enviouPar }))(estadoLocal(l, meuIdLocal ?? meuId)) : { envieiEu: false, enviouPar: false };
  }
  const { data, error } = await rpcSemTipo<{ enviou_eu: boolean; enviou_par: boolean }[]>('fn_natal_livro_estado', {
    p_chave: d.chave, p_cabine: d.cabine, p_semente: d.semente,
  });
  if (error) {
    if (cairNoLocal(error.message)) return estadoDoEnvio(d, meuId);
    return { envieiEu: false, enviouPar: false };
  }
  const l = data?.[0];
  return { envieiEu: !!l?.enviou_eu, enviouPar: !!l?.enviou_par };
}

async function lerLivro(): Promise<FotoDoLivro[]> {
  if (local) return lerLivroLocal(meuIdLocal);
  const { data, error } = await rpcSemTipo<LinhaDoLivro[]>('fn_natal_livro_ler', {});
  if (error) {
    if (cairNoLocal(error.message)) return lerLivroLocal(meuIdLocal);
    throw new Error(error.message);
  }
  return (data ?? []).map(l => {
    const pessoa = (id: string, nome: string, foto: string | null, setor: string | null): PessoaDaFoto => ({ id, nome, foto, setor });
    return {
      chave: Number(l.chave), cabine: l.cabine, semente: Number(l.semente), quando: Date.parse(l.tirada_em),
      pessoas: [pessoa(l.a_id, l.a_nome, l.a_foto, l.a_setor), pessoa(l.b_id, l.b_nome, l.b_foto, l.b_setor)] as const,
      publicadaEm: l.publicada_em ? Date.parse(l.publicada_em) : null, envieiEu: l.enviou_eu, enviouPar: l.enviou_par,
    };
  });
}

/** O livro: as fotos publicadas (em ordem de publicação) e as minhas que faltam o par. */
export function useLivro(aberto: boolean) {
  const [fotos, setFotos] = useState<FotoDoLivro[] | null>(null);
  const [erro, setErro] = useState(false);
  const reler = useCallback(() => {
    lerLivro().then(f => { setFotos(f); setErro(false); }).catch(() => setErro(true));
  }, []);
  useEffect(() => {
    if (!aberto) return;
    reler();
    ouvintes.add(reler);
    // O livro do lab mora no localStorage: outra aba mandou, relê.
    const daOutraAba = (e: StorageEvent) => { if (e.key === CHAVE_LOCAL) reler(); };
    window.addEventListener('storage', daOutraAba);
    return () => { ouvintes.delete(reler); window.removeEventListener('storage', daOutraAba); };
  }, [aberto, reler]);
  return { fotos, erro, reler };
}
