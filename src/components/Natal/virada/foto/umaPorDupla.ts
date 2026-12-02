import { rpcSemTipo } from '@/lib/supabaseSemTipo';
import type { DadosDaFoto } from './modelos';

/**
 * UMA foto por dupla, para sempre (Cleber, 02/12/2026: «se cair a mesma dupla
 * de novo, não pode tirar foto; só pode tirar foto com dupla diferente»).
 * Migration 20261202150000: `natal_roda_fotos_duplas` guarda a foto de cada
 * dupla; a primeira que sai fica sendo a dela.
 *
 * No `npm run dev` sem as funções (o laboratório), o registro fica no
 * `localStorage`, para dar para testar.
 */

export interface FotoRegistrada { chave: number; cabine: number; semente: number; numero?: number }

const semFuncao = (msg: string) => /fn_natal_roda_(foto_da_dupla|registrar_foto)|could not find|does not exist/i.test(msg);
const CHAVE_LOCAL = 'virada:fotos-duplas:local';
const duplaLocal = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
function lerLocal(): Record<string, FotoRegistrada> {
  try { return JSON.parse(localStorage.getItem(CHAVE_LOCAL) ?? '{}') as Record<string, FotoRegistrada>; } catch { return {}; }
}

/** A foto que a dupla (eu + par) já tem, ou `null`. Em erro, `null` (o banco barra de novo no registro). */
export async function fotoDaDupla(meuId: string, parId: string): Promise<FotoRegistrada | null> {
  const { data, error } = await rpcSemTipo<{ chave: number; cabine: number; semente: number }[]>('fn_natal_roda_foto_da_dupla', { p_par: parId });
  if (error) {
    if (import.meta.env.DEV && semFuncao(error.message)) return lerLocal()[duplaLocal(meuId, parId)] ?? null;
    return null;
  }
  const l = data?.[0];
  return l ? { chave: Number(l.chave), cabine: Number(l.cabine), semente: Number(l.semente) } : null;
}

/**
 * A foto acabou de sair: registra como a da dupla. Devolve `true` se ela é a
 * foto da dupla (nova, ou a mesma que o par já registrou) e `false` se a dupla
 * já tinha outra (a tela não mostra a nova).
 */
export async function registrarFoto(meuId: string, parId: string, f: FotoRegistrada): Promise<boolean> {
  const { data, error } = await rpcSemTipo<{ semente: number; nova: boolean }[]>('fn_natal_roda_registrar_foto', {
    p_chave: f.chave, p_cabine: f.cabine, p_semente: f.semente,
  });
  if (error) {
    if (import.meta.env.DEV && semFuncao(error.message)) {
      const todas = lerLocal(), k = duplaLocal(meuId, parId);
      if (!todas[k]) { todas[k] = { ...f, numero: Object.keys(todas).length + 1 }; try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(todas)); } catch { /* modo privado */ } }
      return todas[k].semente === f.semente;
    }
    // Produção antes da migration 20261202150000: segue como antes (a trava entra quando ela for aplicada).
    if (semFuncao(error.message)) return true;
    // Sem confirmar no banco, não mostra (é melhor que deixar a dupla tirar duas).
    return false;
  }
  const l = data?.[0];
  return !!l && (l.nova || Number(l.semente) === f.semente);
}

interface LinhaMinhaFoto {
  chave: number | string; cabine: number; semente: number | string; tirada_em: string; numero: number | string | null;
  a_id: string; a_nome: string; a_foto: string | null; a_setor: string | null;
  b_id: string; b_nome: string; b_foto: string | null; b_setor: string | null;
}

/**
 * As fotos das MINHAS duplas que o banco registrou (migration 20261202190000),
 * de qualquer computador: quem trocou de máquina ou limpou o navegador ainda
 * acha a foto em «Suas fotos» e consegue mandar para o livro. Sem a função
 * (ou sem login, no laboratório), `[]`: fica só o que está no navegador.
 */
export async function minhasFotosDoBanco(): Promise<DadosDaFoto[]> {
  const { data, error } = await rpcSemTipo<LinhaMinhaFoto[]>('fn_natal_roda_minhas_fotos', {});
  if (error || !Array.isArray(data)) return [];
  return data.map(l => ({
    chave: Number(l.chave), cabine: Number(l.cabine), semente: Number(l.semente), quando: Date.parse(l.tirada_em),
    numero: l.numero != null && Number(l.numero) > 0 ? Number(l.numero) : null,
    pessoas: [
      { id: l.a_id, nome: l.a_nome, foto: l.a_foto, setor: l.a_setor },
      { id: l.b_id, nome: l.b_nome, foto: l.b_foto, setor: l.b_setor },
    ] as const,
  }));
}

const semNumero = (msg: string) => /fn_natal_roda_numero_da_foto|could not find|does not exist/i.test(msg);

/**
 * O número (a ordem) da foto da dupla — o desenho das fotos novas sai dele
 * (`escolhaPelaOrdem` em `modelos.tsx`; migration 20261202170000). `null` se o
 * banco ainda não tem a função (o desenho sai só da semente).
 */
export async function numeroDaFoto(meuId: string, parId: string, f: FotoRegistrada): Promise<number | null> {
  const { data, error } = await rpcSemTipo<number | null>('fn_natal_roda_numero_da_foto', {
    p_chave: f.chave, p_cabine: f.cabine, p_semente: f.semente,
  });
  if (error) {
    if (import.meta.env.DEV && semNumero(error.message)) {
      const l = lerLocal()[duplaLocal(meuId, parId)];
      return l && l.semente === f.semente ? l.numero ?? null : null;
    }
    return null;
  }
  const n = Number(data);
  return Number.isFinite(n) && n > 0 ? n : null;
}
