/**
 * cargaDoVideo.ts — o vídeo no computador de cada um ANTES do lançamento
 * (18/12/2026).
 *
 * «Da última vez que lançamos vídeo o sistema de muita gente travou»: todo
 * mundo puxava o arquivo inteiro na mesma hora. Aqui ele desce antes, em
 * pedaços de ~4 MB, espalhado na janela que o super_admin escolhe, e fica
 * guardado no navegador (Cache Storage, que é disco, não memória). No
 * lançamento o vídeo abre do arquivo local e a rede não é usada.
 *
 *   - Um pedaço por vez, com espera entre um e outro (`intervaloMs`).
 *   - Pedaço guardado não desce de novo: F5, fechar o navegador ou trocar de
 *     usuário no mesmo computador continuam de onde parou.
 *   - Com o Gestão aberto em várias abas, uma baixa e as outras esperam.
 *   - `montarVideo` junta os pedaços num `blob:`. O que faltar, desce na hora:
 *     é também a saída de quem não conseguiu guardar (disco cheio).
 */
import { supabase } from '@/lib/supabase';
import type { ErroDaCarga, VideoDaRetro } from './banco';

export const BUCKET = 'retrospectiva';
const PREFIXO = 'retro-video:';
/** Espera entre tentativas do mesmo pedaço. */
const TENTATIVAS_MS = [2_000, 8_000, 30_000];

export class FalhaDaCarga extends Error {
  constructor(readonly motivo: ErroDaCarga, detalhe?: string) { super(detalhe ?? motivo); }
}

// ── Contas (puras) ──────────────────────────────────────────────────────────

export const caminhoDaParte = (versao: string, i: number) => `${versao}/${String(i).padStart(3, '0')}.bin`;

export function tamanhoDaParte(v: VideoDaRetro, i: number): number {
  return i < v.partes - 1 ? v.parte_bytes : v.bytes - v.parte_bytes * (v.partes - 1);
}

/**
 * A espera entre um pedaço e outro: o que falta, espalhado até o fim da janela.
 * Quem chega tarde tem no mínimo meia janela — se 300 pessoas ligarem o
 * computador juntas depois dela, não viram 300 downloads no mesmo minuto.
 * Depois do lançamento, no máximo 10 min.
 */
export function intervaloMs(o: { faltam: number; desdeMs: number; janelaMin: number; agoraMs: number; lancado: boolean }): number {
  const janela = o.janelaMin * 60_000;
  const prazo = Math.max(o.desdeMs + janela - o.agoraMs, janela / 2);
  return (o.lancado ? Math.min(prazo, 10 * 60_000) : prazo) / Math.max(1, o.faltam);
}

/** Megabits por segundo na rede se todo o público carregar dentro da janela. */
export const redeEstimadaMbps = (bytes: number, pessoas: number, janelaMin: number) => (bytes * 8 * pessoas) / (janelaMin * 60) / 1e6;

// ── O que está guardado ─────────────────────────────────────────────────────

const temGuarda = () => typeof caches !== 'undefined';
const abrirGuarda = (versao: string) => caches.open(PREFIXO + versao);
const chave = (versao: string, i: number) => `/retro-video/${caminhoDaParte(versao, i)}`;

async function guardada(v: VideoDaRetro, i: number): Promise<Blob | null> {
  if (!temGuarda()) return null;
  try {
    const r = await (await abrirGuarda(v.versao)).match(chave(v.versao, i));
    const b = r ? await r.blob() : null;
    return b && b.size === tamanhoDaParte(v, i) ? b : null;
  } catch { return null; }
}

/** Os pedaços que este computador ainda não tem. */
export async function queFaltam(v: VideoDaRetro): Promise<number[]> {
  const todas = Array.from({ length: v.partes }, (_, i) => i);
  if (!temGuarda()) return todas;
  try {
    const chaves = await (await abrirGuarda(v.versao)).keys();
    const tem = new Set(chaves.map(k => new URL(k.url).pathname));
    return todas.filter(i => !tem.has(chave(v.versao, i)));
  } catch { return todas; }
}

/** Apaga os vídeos guardados, menos o da versão dada (nula: todos). */
export async function limparVideos(menos: string | null = null): Promise<void> {
  if (!temGuarda()) return;
  try {
    for (const nome of await caches.keys()) {
      if (nome.startsWith(PREFIXO) && nome !== PREFIXO + (menos ?? '')) await caches.delete(nome);
    }
  } catch { /* sem acesso ao armazenamento: nada a limpar */ }
}

// ── Baixar ──────────────────────────────────────────────────────────────────

function dormir(ms: number, sinal?: AbortSignal): Promise<void> {
  return new Promise((ok, falha) => {
    if (sinal?.aborted) { falha(new DOMException('parou', 'AbortError')); return; }
    const parar = () => { clearTimeout(t); falha(new DOMException('parou', 'AbortError')); };
    const t = setTimeout(() => { sinal?.removeEventListener('abort', parar); ok(); }, ms);
    sinal?.addEventListener('abort', parar, { once: true });
  });
}

export async function baixarParte(v: VideoDaRetro, i: number, sinal?: AbortSignal): Promise<Blob> {
  const url = supabase.storage.from(BUCKET).getPublicUrl(caminhoDaParte(v.versao, i)).data.publicUrl;
  for (let tentativa = 0; ; tentativa++) {
    try {
      // `no-store`: quem guarda é o Cache Storage; no cache do navegador ficaria em dobro.
      const r = await fetch(url, { cache: 'no-store', signal: sinal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = await r.blob();
      if (b.size !== tamanhoDaParte(v, i)) throw new Error('pedaço incompleto');
      return b;
    } catch (e) {
      if (sinal?.aborted) throw e;
      const espera = TENTATIVAS_MS[tentativa];
      if (espera === undefined) throw new FalhaDaCarga('rede', e instanceof Error ? e.message : undefined);
      await dormir(espera, sinal);
    }
  }
}

async function guardar(v: VideoDaRetro, i: number, b: Blob): Promise<void> {
  if (!temGuarda()) throw new FalhaDaCarga('sem_guarda');
  try {
    await (await abrirGuarda(v.versao)).put(chave(v.versao, i), new Response(b, { headers: { 'content-type': 'application/octet-stream' } }));
  } catch (e) {
    throw new FalhaDaCarga(e instanceof DOMException && e.name === 'QuotaExceededError' ? 'sem_espaco' : 'sem_guarda');
  }
}

/** Uma aba por vez, no computador inteiro. Sem Web Locks (navegador velho), segue sem a fila. */
function naFila<T>(sinal: AbortSignal, fazer: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks) return fazer();
  return navigator.locks.request('retro-video', { signal: sinal }, fazer) as Promise<T>;
}

/**
 * Baixa o que falta, um pedaço por vez. `espera(faltam)` diz quanto aguardar
 * antes de cada um; `aoAndar(prontas)` avisa a cada pedaço. Termina com tudo
 * guardado, ou falha com `FalhaDaCarga` (ou `AbortError`, se pararem).
 */
export async function carregarAosPoucos(v: VideoDaRetro, o: {
  sinal: AbortSignal; espera: (faltam: number) => number; aoAndar: (prontas: number) => void;
}): Promise<void> {
  if (!temGuarda()) throw new FalhaDaCarga('sem_guarda');
  await naFila(o.sinal, async () => {
    const falta = await queFaltam(v);
    let prontas = v.partes - falta.length;
    o.aoAndar(prontas);
    if (falta.length === 0) return;

    const espaco = await navigator.storage?.estimate?.().catch(() => null);
    const precisa = falta.reduce((s, i) => s + tamanhoDaParte(v, i), 0);
    if (espaco?.quota && espaco.quota - (espaco.usage ?? 0) < precisa * 1.1) throw new FalhaDaCarga('sem_espaco');

    let primeira = true;
    for (const i of falta) {
      const espera = o.espera(v.partes - prontas);
      // O primeiro pedaço cai num ponto sorteado: os computadores não andam juntos.
      await dormir(primeira ? espera * Math.random() : espera * (0.8 + Math.random() * 0.4), o.sinal);
      primeira = false;
      // Quem clicou em «Assistir» antes da hora já pode ter baixado este.
      if (!(await guardada(v, i))) await guardar(v, i, await baixarParte(v, i, o.sinal));
      prontas += 1;
      o.aoAndar(prontas);
    }
  });
}

/**
 * O vídeo inteiro num `blob:` (quem chama solta com `URL.revokeObjectURL`). O
 * que já está guardado sai do disco; o que falta desce agora, sem espera.
 */
export async function montarVideo(v: VideoDaRetro, aoAndar?: (fracao: number) => void, sinal?: AbortSignal): Promise<string> {
  const partes: Blob[] = [];
  for (let i = 0; i < v.partes; i++) {
    let b = await guardada(v, i);
    if (!b) {
      b = await baixarParte(v, i, sinal);
      await guardar(v, i, b).catch(() => { /* sem espaço: toca da memória */ });
    }
    partes.push(b);
    aoAndar?.((i + 1) / v.partes);
  }
  return URL.createObjectURL(new Blob(partes, { type: 'video/mp4' }));
}
