/**
 * A foto da cabine como arquivo: as fotos de perfil viram `data:` (o SVG que
 * vira PNG não busca nada fora — imagem de fora num `<img>` de SVG não
 * carrega), e o SVG da tela é desenhado num canvas e baixado em PNG.
 */
import { urlDoAnexo } from '@/services/chat/chat.service';
import { ALTURA_FOTO, LARGURA_FOTO } from './modelos';

const cache = new Map<string, Promise<string | null>>();

/** A foto como `data:` (ou `null` se não deu para ler: aí sai com as iniciais). */
export function fotoEmDados(url: string | null): Promise<string | null> {
  if (!url) return Promise.resolve(null);
  if (url.startsWith('data:')) return Promise.resolve(url);
  let p = cache.get(url);
  if (!p) {
    // O cadastro pode guardar o caminho no storage em vez da URL: assina antes.
    const endereco = /^(https?:|blob:)/i.test(url) ? Promise.resolve<string | null>(url) : urlDoAnexo(url);
    p = endereco
      .then(u => (u ? fetch(u, { mode: 'cors', credentials: 'omit' }) : null))
      .then(r => (r?.ok ? r.blob() : null))
      .then(b => (b ? new Promise<string | null>(ok => {
        const leitor = new FileReader();
        leitor.onload = () => ok(typeof leitor.result === 'string' ? leitor.result : null);
        leitor.onerror = () => ok(null);
        leitor.readAsDataURL(b);
      }) : null))
      .catch((): null => null);
    cache.set(url, p);
  }
  return p;
}

/** Desenha o SVG num canvas (em `escala`) e devolve o PNG. */
export async function svgParaPng(svg: SVGSVGElement, escala = 1.5): Promise<Blob> {
  const copia = svg.cloneNode(true) as SVGSVGElement;
  copia.setAttribute('width', String(LARGURA_FOTO));
  copia.setAttribute('height', String(ALTURA_FOTO));
  copia.removeAttribute('class');
  const texto = new XMLSerializer().serializeToString(copia);
  const url = URL.createObjectURL(new Blob([texto], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((ok, falhou) => { img.onload = () => ok(); img.onerror = () => falhou(new Error('svg')); img.src = url; });
    const cv = document.createElement('canvas');
    cv.width = Math.round(LARGURA_FOTO * escala);
    cv.height = Math.round(ALTURA_FOTO * escala);
    const cx = cv.getContext('2d');
    if (!cx) throw new Error('canvas');
    cx.drawImage(img, 0, 0, cv.width, cv.height);
    return await new Promise<Blob>((ok, falhou) => cv.toBlob(b => (b ? ok(b) : falhou(new Error('png'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Baixa o PNG com o nome dado. */
export async function baixarFoto(svg: SVGSVGElement, nome: string): Promise<void> {
  const png = await svgParaPng(svg);
  const url = URL.createObjectURL(png);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** «roda-gigante-ana-e-bruno-01-12-2026.png» */
export function nomeDoArquivo(nomes: readonly string[], quando: number): string {
  const limpo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const primeiro = (n: string) => limpo(n.trim().split(/\s+/)[0] ?? n);
  const data = new Date(quando).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }).replace(/\//g, '-');
  return `roda-gigante-${nomes.map(primeiro).join('-e-')}-${data}.png`;
}
