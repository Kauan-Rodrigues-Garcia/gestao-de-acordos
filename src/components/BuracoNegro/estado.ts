/**
 * De onde vem o estado do buraco negro: do banco (valendo, igual para todos)
 * ou deste navegador (o ensaio).
 *
 * Valendo: a linha única `buraco_negro` (migration 20261218170000). Ao abrir,
 * uma leitura (`fn_buraco_negro_ler`, que também acerta o relógio pelo do
 * banco); depois, o aviso `mudou` no tópico `buraco_negro:geral`, que já traz
 * o estado inteiro (ninguém relê). Sem sessão (TV da parede, tela de login):
 * uma leitura a cada ~10 s. Quem comanda é o super_admin
 * (`fn_buraco_negro_comandar`: ativar, iniciar, desligar).
 *
 * Ensaio: só neste navegador, para ver tudo a qualquer hora, sem o banco.
 *   ?buraco=ensaio   liga o ensaio com o buraco já surgindo
 *   ?buraco=sair     desliga o ensaio
 * Vale antes do `#` ou dentro dele (`/#/dashboard?buraco=ensaio`). No ensaio
 * os comandos (painel de baixo e o botão do canto) mexem só aqui.
 */
import { useSyncExternalStore } from 'react';
import { supabase } from '@/lib/supabase';
import { assinarTabela } from '@/lib/realtime';
import { acertarRelogio, horaDoBanco } from '@/pages/ModoTV/batalha/relogio';
import { ESTADO_VAZIO, type Estado } from './tempo';

export type Acao = 'ativar' | 'iniciar' | 'desligar';

export interface Retrato {
  estado: Estado;
  ensaio: boolean;
  /** Pode ativar, iniciar e desligar (super_admin; no ensaio, sempre). */
  controla: boolean;
}

// ── o ensaio ────────────────────────────────────────────────────────────────

const CHAVE = 'buracoNegro:ensaio';
let ensaioNaMemoria: string | null = null;

function lerEnsaio(): Estado | null {
  let v: string | null;
  try { v = localStorage.getItem(CHAVE); } catch { v = ensaioNaMemoria; }
  if (!v) return null;
  try {
    const o = JSON.parse(v) as Partial<Estado>;
    const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
    if (typeof o !== 'object' || o === null) return null;
    return { ativadoEm: n(o.ativadoEm), iniciadoEm: n(o.iniciadoEm), desligadoEm: n(o.desligadoEm) };
  } catch { return null; }
}

/** `null` sai do ensaio. */
export function definirEnsaio(e: Estado | null): void {
  const v = e === null ? null : JSON.stringify(e);
  ensaioNaMemoria = v;
  try { if (v === null) localStorage.removeItem(CHAVE); else localStorage.setItem(CHAVE, v); } catch { /* memória */ }
  avisar();
}

/** Comandos do ensaio: as mesmas regras do banco. */
export function comandoNoEnsaio(e: Estado, acao: Acao, agora = Date.now()): Estado {
  const ligado = e.ativadoEm !== null && e.desligadoEm === null;
  if (acao === 'ativar') return ligado ? e : { ativadoEm: agora, iniciadoEm: null, desligadoEm: null };
  if (acao === 'iniciar') {
    if (ligado && e.iniciadoEm !== null) return e;
    return { ativadoEm: ligado ? e.ativadoEm : agora, iniciadoEm: agora, desligadoEm: null };
  }
  return ligado ? { ...e, desligadoEm: agora } : e;
}

/** Lê `?buraco=` da barra (uma vez, ao abrir) e tira o parâmetro dela. */
export function lerParametro(): void {
  const { search, hash } = window.location;
  const iHash = hash.indexOf('?');
  const doHash = iHash >= 0 ? new URLSearchParams(hash.slice(iHash + 1)) : null;
  const daBusca = new URLSearchParams(search);
  const valor = daBusca.get('buraco') ?? doHash?.get('buraco') ?? null;
  if (valor === null) return;

  if (valor === 'sair' || valor === '0') definirEnsaio(null);
  else if (valor === 'ensaio') definirEnsaio(comandoNoEnsaio(ESTADO_VAZIO, 'ativar'));
  else return;

  daBusca.delete('buraco');
  doHash?.delete('buraco');
  const busca = daBusca.toString();
  const novoHash = doHash ? hash.slice(0, iHash) + (doHash.toString() ? `?${doHash}` : '') : hash;
  history.replaceState(history.state, '', `${window.location.pathname}${busca ? `?${busca}` : ''}${novoHash}`);
}

// ── o banco ─────────────────────────────────────────────────────────────────

let doBanco: Estado = ESTADO_VAZIO;
let controlaNoBanco = false;
/** A função ainda não existe no banco (migration não aplicada): para de perguntar. */
let semFuncao = false;

const data = (x: unknown): number | null => {
  if (typeof x !== 'string') return null;
  const v = Date.parse(x);
  return Number.isFinite(v) ? v : null;
};

function aplicar(o: unknown) {
  if (typeof o !== 'object' || o === null) return;
  const j = o as Record<string, unknown>;
  const novo: Estado = { ativadoEm: data(j.ativado_em), iniciadoEm: data(j.iniciado_em), desligadoEm: data(j.desligado_em) };
  if (typeof j.controla === 'boolean') controlaNoBanco = j.controla;
  if (novo.ativadoEm !== doBanco.ativadoEm || novo.iniciadoEm !== doBanco.iniciadoEm || novo.desligadoEm !== doBanco.desligadoEm) {
    doBanco = novo;
  }
  avisar();
}

interface ErroRpc { message: string; code?: string }
type Rpc = (n: string, a?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: ErroRpc | null }>;
const rpc: Rpc = (n, a) => (supabase as unknown as { rpc: Rpc }).rpc(n, a);

let estouLogado = false;

async function ler(): Promise<void> {
  if (semFuncao) return;
  const saida = performance.now();
  const { data: d, error } = await rpc('fn_buraco_negro_ler');
  const chegada = performance.now();
  if (error) {
    if (error.code === 'PGRST202' || /could not find the function/i.test(error.message)) semFuncao = true;
    return;
  }
  acertarRelogio((d as { agora?: string } | null)?.agora, saida, chegada);
  aplicar(d);
}

/**
 * Liga a escuta do banco. Com sessão: uma leitura + o tópico. Sem sessão:
 * uma leitura a cada ~10 s. Devolve o desligar.
 */
export function ligarBanco(logado: boolean): () => void {
  estouLogado = logado;
  void ler();
  if (logado) {
    const soltar = assinarTabela(
      { topico: 'buraco_negro:geral', escutas: [{ sinal: 'mudou' }] },
      {
        onSinal: (payload) => aplicar(payload),
        onReconectado: () => { void ler(); },
      },
    );
    return soltar;
  }
  let id = 0;
  const tique = () => {
    void ler();
    id = window.setTimeout(tique, 9_000 + Math.random() * 2_000);
  };
  id = window.setTimeout(tique, 9_000 + Math.random() * 2_000);
  return () => window.clearTimeout(id);
}

/**
 * A lista dos créditos agora (quem está ativo, foto atual, setores de clone).
 * Só com sessão; sem ela (ou sem a função no banco) os créditos usam o retrato.
 */
export async function lerCreditos(): Promise<unknown> {
  const { data: d, error } = await rpc('fn_buraco_negro_creditos');
  return error ? null : d;
}

// ── o vídeo dos créditos: quem já baixou ──────────────────────────────────

/** Para o placar do ensaio (neste navegador). */
let videoNoEnsaio = false;

/** «Baixei o vídeo»: o banco conta para o placar do super_admin. */
export async function avisarVideoPronto(): Promise<void> {
  if (lerEnsaio()) { videoNoEnsaio = true; return; }
  if (!estouLogado || semFuncao) return;
  // Uma tentativa e mais duas, espaçadas: o aviso é pequeno, mas são ~200 juntos.
  for (let i = 0; i < 3; i++) {
    const { error } = await rpc('fn_buraco_negro_video_pronto');
    if (!error) return;
    await new Promise((ok) => setTimeout(ok, 4000 + Math.random() * 8000));
  }
}

export interface Placar { online: number; prontos: number }

/** Quantos dos que estão online já baixaram o vídeo (só super_admin). */
export async function lerPlacar(): Promise<Placar | null> {
  if (lerEnsaio()) return { online: 1, prontos: videoNoEnsaio ? 1 : 0 };
  const { data: d, error } = await rpc('fn_buraco_negro_video_placar');
  if (error || typeof d !== 'object' || d === null) return null;
  const j = d as Record<string, unknown>;
  return { online: Number(j.online) || 0, prontos: Number(j.prontos) || 0 };
}

/** Ativar, iniciar ou desligar. Valendo: para todo mundo. */
export async function comandar(acao: Acao): Promise<void> {
  const e = lerEnsaio();
  if (e) { definirEnsaio(comandoNoEnsaio(e, acao)); return; }
  const saida = performance.now();
  const { data: d, error } = await rpc('fn_buraco_negro_comandar', { p_acao: acao });
  if (error) throw new Error(error.message);
  acertarRelogio((d as { agora?: string } | null)?.agora, saida, performance.now());
  aplicar(d);
}

// ── o retrato para o React ──────────────────────────────────────────────────

const ouvintes = new Set<() => void>();
function avisar() {
  for (const o of ouvintes) {
    try { o(); } catch { /* quem ouve não derruba os outros */ }
  }
}
function assinar(cb: () => void) {
  ouvintes.add(cb);
  const aoArmazenar = (ev: StorageEvent) => { if (ev.key === CHAVE) cb(); };
  window.addEventListener('storage', aoArmazenar);
  return () => {
    ouvintes.delete(cb);
    window.removeEventListener('storage', aoArmazenar);
  };
}

let ultimo: Retrato = { estado: ESTADO_VAZIO, ensaio: false, controla: false };
function retrato(): Retrato {
  const e = lerEnsaio();
  const novo: Retrato = e ? { estado: e, ensaio: true, controla: true } : { estado: doBanco, ensaio: false, controla: controlaNoBanco };
  const igual = novo.ensaio === ultimo.ensaio && novo.controla === ultimo.controla &&
    novo.estado.ativadoEm === ultimo.estado.ativadoEm && novo.estado.iniciadoEm === ultimo.estado.iniciadoEm &&
    novo.estado.desligadoEm === ultimo.estado.desligadoEm;
  if (!igual) ultimo = novo;
  return ultimo;
}

export function useBuracoNegro(): Retrato {
  return useSyncExternalStore(assinar, retrato, retrato);
}

/** A hora que manda: no ensaio, a deste PC; valendo, a do banco (igual para todos). */
export function relogio(ensaio: boolean): () => number {
  return ensaio ? () => Date.now() : horaDoBanco;
}
