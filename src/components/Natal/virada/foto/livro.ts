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
 *
 * As curtidas (02/12/2026, tarde; migration 20261202170000): todo mundo curte
 * as fotos publicadas, e o livro traz quem curtiu (`fn_natal_livro_ler_v2`,
 * que também traz o número da foto — o desenho das novas sai dele). Sem a
 * migration no banco, o livro cai no `fn_natal_livro_ler` e fica sem curtidas.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { rpcSemTipo } from '@/lib/supabaseSemTipo';
import type { DadosDaFoto, PessoaDaFoto } from './modelos';

/** Quem curtiu (na ordem em que curtiu). */
export interface Curtida { id: string; nome: string; foto?: string | null }

export interface FotoDoLivro extends DadosDaFoto {
  /** Quando o segundo mandou (`null`: ainda falta alguém — só a dupla vê). */
  publicadaEm: number | null;
  envieiEu: boolean;
  enviouPar: boolean;
  curtidas: readonly Curtida[];
}

/** A chave de uma foto (a mesma do banco). */
export const chaveDaFoto = (f: Pick<DadosDaFoto, 'chave' | 'cabine' | 'semente'>) => `${f.chave}-${f.cabine}-${f.semente}`;

export interface EstadoDoEnvio { envieiEu: boolean; enviouPar: boolean }

// ── O livro no navegador (lab / dev sem a função) ────────────────────────────

const CHAVE_LOCAL = 'virada:livro:local';
interface LinhaLocal { dados: DadosDaFoto; enviou: Record<string, number>; curtidas?: Curtida[] }

let local = false;
let meuIdLocal: string | null = null;
let meuNomeLocal = 'Você';
let minhaFotoLocal: string | null = null;
let avisouLocal = false;

/** Só o laboratório: o livro no navegador, com `meuId` (e `meuNome`) como quem está logado. */
export function usarLivroDoNavegador(meuId: string | null, semente?: (dados: DadosDaFoto[]) => void, meuNome?: string, minhaFoto?: string | null) {
  local = true;
  meuIdLocal = meuId;
  if (meuNome) meuNomeLocal = meuNome;
  minhaFotoLocal = minhaFoto ?? null;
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
    curtidas: l.curtidas ?? [],
  };
}

function curtirLocal(d: DadosDaFoto, eu: string, sim: boolean) {
  const todas = lerLocal();
  const l = todas.find(x => mesmaFoto(x.dados, d));
  if (!l) return;
  const sem = (l.curtidas ?? []).filter(c => c.id !== eu);
  l.curtidas = sim ? [...sem, { id: eu, nome: meuNomeLocal, foto: minhaFotoLocal }] : sem;
  gravarLocal(todas);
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
/** O banco ainda sem a migration 20261202170000 (sem curtidas nem número). */
const semV2 = (msg: string) => /fn_natal_livro_ler_v2|fn_natal_livro_curtir|could not find|does not exist/i.test(msg);
let livroV1 = false;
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
  /** Só na v2. */
  numero?: number | string | null; curtidas?: Curtida[] | null;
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

async function lerLinhas(): Promise<LinhaDoLivro[]> {
  if (!livroV1) {
    const { data, error } = await rpcSemTipo<LinhaDoLivro[]>('fn_natal_livro_ler_v2', {});
    if (!error) return data ?? [];
    if (!semV2(error.message)) throw new Error(error.message);
    livroV1 = true;
  }
  const { data, error } = await rpcSemTipo<LinhaDoLivro[]>('fn_natal_livro_ler', {});
  if (error) throw new Error(error.message);
  return data ?? [];
}

async function lerLivro(): Promise<FotoDoLivro[]> {
  if (local) return lerLivroLocal(meuIdLocal);
  let linhas: LinhaDoLivro[];
  try { linhas = await lerLinhas(); } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (cairNoLocal(msg)) return lerLivroLocal(meuIdLocal);
    throw e;
  }
  return linhas.map(l => {
    const pessoa = (id: string, nome: string, foto: string | null, setor: string | null): PessoaDaFoto => ({ id, nome, foto, setor });
    return {
      chave: Number(l.chave), cabine: l.cabine, semente: Number(l.semente), quando: Date.parse(l.tirada_em),
      pessoas: [pessoa(l.a_id, l.a_nome, l.a_foto, l.a_setor), pessoa(l.b_id, l.b_nome, l.b_foto, l.b_setor)] as const,
      publicadaEm: l.publicada_em ? Date.parse(l.publicada_em) : null, envieiEu: l.enviou_eu, enviouPar: l.enviou_par,
      numero: l.numero != null && Number(l.numero) > 0 ? Number(l.numero) : null,
      curtidas: Array.isArray(l.curtidas) ? l.curtidas : [],
    };
  });
}

/** O banco tem as curtidas? (`false` até a migration 20261202170000.) */
export const temCurtidas = () => local || !livroV1;

/** Curtir (ou descurtir) a foto, do meu lado. Devolve se deu certo. */
async function curtirNoBanco(f: FotoDoLivro, sim: boolean, meuId: string): Promise<boolean> {
  if (local) { curtirLocal(f, meuIdLocal ?? meuId, sim); return true; }
  const { error } = await rpcSemTipo<{ curtidas: number; curti: boolean }[]>('fn_natal_livro_curtir', {
    p_chave: f.chave, p_cabine: f.cabine, p_semente: f.semente, p_curtir: sim,
  });
  if (error) {
    if (semV2(error.message)) livroV1 = true;
    return false;
  }
  return true;
}

/** De quanto em quanto tempo o livro aberto relê (as curtidas dos outros). */
const RELER_MS = 60_000;

const comMinhaCurtida = (x: FotoDoLivro, eu: string, nome: string, foto: string | null, sim: boolean): FotoDoLivro => {
  const sem = x.curtidas.filter(c => c.id !== eu);
  return { ...x, curtidas: sim ? [...sem, { id: eu, nome, foto }] : sem };
};

/** O livro: as fotos publicadas (em ordem de publicação) e as minhas que faltam o par. */
export function useLivro(aberto: boolean, meu?: { id: string | null; nome: string; foto?: string | null }) {
  const [fotos, setFotos] = useState<FotoDoLivro[] | null>(null);
  const [erro, setErro] = useState(false);
  const eu = meu?.id ?? null, meuNome = meu?.nome ?? 'Você', minhaFoto = meu?.foto ?? null;
  /** Curtidas que mandei e o banco ainda não confirmou: a releitura não as desfaz. */
  const pendentes = useRef(new Map<string, boolean>());
  const reler = useCallback(() => {
    lerLivro().then(f => {
      const p = pendentes.current;
      setFotos(p.size && eu ? f.map(x => {
        const sim = p.get(chaveDaFoto(x));
        return sim === undefined ? x : comMinhaCurtida(x, eu, meuNome, minhaFoto, sim);
      }) : f);
      setErro(false);
    }).catch(() => setErro(true));
  }, [eu, meuNome, minhaFoto]);
  useEffect(() => {
    if (!aberto) return;
    reler();
    ouvintes.add(reler);
    // O livro do lab mora no localStorage: outra aba mandou, relê.
    const daOutraAba = (e: StorageEvent) => { if (e.key === CHAVE_LOCAL) reler(); };
    window.addEventListener('storage', daOutraAba);
    // As curtidas dos outros: relê de vez em quando, só com a aba à vista.
    const relogio = window.setInterval(() => { if (document.visibilityState === 'visible') reler(); }, RELER_MS);
    return () => { ouvintes.delete(reler); window.removeEventListener('storage', daOutraAba); window.clearInterval(relogio); };
  }, [aberto, reler]);

  /** Curte ou descurte: muda na hora e confirma no banco (se falhar, volta). */
  const curtir = useCallback((f: FotoDoLivro, sim: boolean): Promise<boolean> => {
    if (!eu || f.publicadaEm === null) return Promise.resolve(false);
    const k = chaveDaFoto(f);
    const aplicar = (s: boolean) => setFotos(lista => lista && lista.map(x => (chaveDaFoto(x) === k ? comMinhaCurtida(x, eu, meuNome, minhaFoto, s) : x)));
    pendentes.current.set(k, sim);
    aplicar(sim);
    return curtirNoBanco(f, sim, eu).then(ok => {
      pendentes.current.delete(k);
      if (!ok) aplicar(!sim);
      return ok;
    }, () => { pendentes.current.delete(k); aplicar(!sim); return false; });
  }, [eu, meuNome, minhaFoto]);

  return { fotos, erro, reler, curtir };
}
