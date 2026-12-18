/**
 * enviarVideo.ts — o MP4 do super_admin sobe para o bucket «retrospectiva» em
 * pedaços (18/12/2026).
 *
 * Em pedaços porque o arquivo inteiro não passa: o Storage próprio e o
 * Cloudflare limitam o tamanho de um envio. E são os mesmos pedaços que cada
 * computador baixa depois (`cargaDoVideo.ts`).
 */
import { supabase } from '@/lib/supabase';
import { registrarVideo, type VideoDaRetro } from './banco';
import { baixarParte, BUCKET, caminhoDaParte } from './cargaDoVideo';

export const PARTE_BYTES = 4 * 1024 * 1024;
export const MAX_BYTES = 400 * 1024 * 1024;

export interface DadosDoArquivo { duracaoS: number | null; largura: number; altura: number }

/** Duração e tamanho da imagem; falha se o navegador não tocar o arquivo. */
export function lerDadosDoVideo(arquivo: Blob): Promise<DadosDoArquivo> {
  return new Promise((ok, falha) => {
    const url = URL.createObjectURL(arquivo);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      ok({ duracaoS: Number.isFinite(v.duration) ? v.duration : null, largura: v.videoWidth, altura: v.videoHeight });
      URL.revokeObjectURL(url);
    };
    v.onerror = () => { URL.revokeObjectURL(url); falha(new Error('O navegador não conseguiu abrir esse vídeo. Use um MP4 (H.264).')); };
    v.src = url;
  });
}

/** Recado sobre o peso do vídeo, ou nulo se está leve. Não impede o envio. */
export function avisoDePeso(bytes: number, d: DadosDoArquivo): string | null {
  const mb = bytes / 1e6;
  const mbps = d.duracaoS ? (bytes * 8) / d.duracaoS / 1e6 : 0;
  if (mb <= 120 && mbps <= 6 && d.largura <= 1920) return null;
  return `Vídeo pesado para computador fraco: ${Math.round(mb)} MB${mbps ? `, ${mbps.toFixed(1).replace('.', ',')} Mbps` : ''}, ${d.largura}×${d.altura}. `
    + 'Dá para usar, mas a versão para a web (node scripts/video-para-web.mjs) carrega mais rápido e trava menos.';
}

async function subirParte(caminho: string, pedaco: Blob): Promise<void> {
  const corpo = new Blob([pedaco], { type: 'application/octet-stream' });
  for (let tentativa = 0; ; tentativa++) {
    const { error } = await supabase.storage.from(BUCKET).upload(caminho, corpo, {
      contentType: 'application/octet-stream', cacheControl: '31536000', upsert: true,
    });
    if (!error) return;
    if (/bucket not found/i.test(error.message)) throw new Error('Falta aplicar a migration da retrospectiva (pasta «retrospectiva»).');
    if (tentativa >= 3) throw new Error(`O envio parou: ${error.message}`);
    await new Promise(r => setTimeout(r, 1_500 * (tentativa + 1)));
  }
}

async function apagarPasta(versao: string): Promise<void> {
  const pasta = supabase.storage.from(BUCKET);
  const { data } = await pasta.list(versao, { limit: 1000 });
  if (data?.length) await pasta.remove(data.map(f => `${versao}/${f.name}`));
}

/** Sobe, confere que o endereço público entrega, registra no banco e apaga o vídeo anterior. */
export async function enviarVideo(arquivo: File, duracaoS: number | null, anterior: string | null, aoAndar: (fracao: number) => void): Promise<void> {
  if (arquivo.size > MAX_BYTES) throw new Error('Vídeo grande demais (máx. 400 MB).');
  const v: VideoDaRetro = {
    versao: crypto.randomUUID(), bytes: arquivo.size, parte_bytes: PARTE_BYTES, partes: Math.ceil(arquivo.size / PARTE_BYTES),
  };
  try {
    for (let i = 0; i < v.partes; i++) {
      await subirParte(caminhoDaParte(v.versao, i), arquivo.slice(i * PARTE_BYTES, (i + 1) * PARTE_BYTES));
      aoAndar((i + 1) / v.partes);
    }
    await baixarParte(v, v.partes - 1);
  } catch (e) {
    await apagarPasta(v.versao).catch(() => {});
    throw e;
  }
  // Fora do `try`: se a resposta do banco se perder, o registro pode ter valido.
  await registrarVideo(v, arquivo.name, duracaoS);
  if (anterior) await apagarPasta(anterior).catch(() => {});
}
