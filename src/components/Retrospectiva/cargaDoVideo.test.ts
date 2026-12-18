/**
 * O vídeo antes do lançamento: a conta da espera, guardar em pedaços, continuar
 * de onde parou e montar sem rede.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VideoDaRetro } from './banco';
import { carregarAosPoucos, intervaloMs, limparVideos, montarVideo, queFaltam, redeEstimadaMbps, tamanhoDaParte } from './cargaDoVideo';

const V: VideoDaRetro = { versao: 'v1', partes: 3, bytes: 10, parte_bytes: 4 };
const MIN = 60_000;

class GuardaDeMentira {
  itens = new Map<string, Blob>();
  async match(k: string) { const b = this.itens.get(k); return b ? { blob: async () => b } : undefined; }
  async put(k: string, r: Response) { this.itens.set(k, await r.blob()); }
  async keys() { return [...this.itens.keys()].map(k => ({ url: `http://localhost${k}` })); }
}
let guardas: Map<string, GuardaDeMentira>;
let rede: ReturnType<typeof vi.fn>;

beforeEach(() => {
  guardas = new Map();
  vi.stubGlobal('caches', {
    open: async (n: string) => { if (!guardas.has(n)) guardas.set(n, new GuardaDeMentira()); return guardas.get(n); },
    keys: async () => [...guardas.keys()],
    delete: async (n: string) => guardas.delete(n),
  });
  rede = vi.fn(async (url: string) => {
    const i = Number(/(\d+)\.bin$/.exec(url)?.[1]);
    return new Response(new Blob(['x'.repeat(tamanhoDaParte(V, i))]));
  });
  vi.stubGlobal('fetch', rede);
  URL.createObjectURL = vi.fn((b: Blob) => `blob:${b.size}`) as typeof URL.createObjectURL;
});
const carregar = (sinal = new AbortController().signal, aoAndar = vi.fn()) =>
  carregarAosPoucos(V, { sinal, espera: () => 0, aoAndar }).then(() => aoAndar.mock.calls.map(c => c[0]));

describe('a conta', () => {
  it('a última parte é o resto', () => expect([0, 1, 2].map(i => tamanhoDaParte(V, i))).toEqual([4, 4, 2]));
  it('espalha o que falta até o fim da janela', () => {
    expect(intervaloMs({ faltam: 10, desdeMs: 0, janelaMin: 60, agoraMs: 10 * MIN, lancado: false })).toBe(5 * MIN);
  });
  it('quem chega depois da janela tem meia janela, e até 10 min com o vídeo no ar', () => {
    expect(intervaloMs({ faltam: 10, desdeMs: 0, janelaMin: 60, agoraMs: 500 * MIN, lancado: false })).toBe(3 * MIN);
    expect(intervaloMs({ faltam: 10, desdeMs: 0, janelaMin: 60, agoraMs: 500 * MIN, lancado: true })).toBe(MIN);
  });
  it('estima a rede', () => expect(redeEstimadaMbps(90e6, 300, 60)).toBeCloseTo(60));
});

describe('carregar e montar', () => {
  it('guarda tudo e depois monta sem usar a rede', async () => {
    expect(await carregar()).toEqual([0, 1, 2, 3]);
    expect(await queFaltam(V)).toEqual([]);
    rede.mockClear();
    expect(await montarVideo(V)).toBe('blob:10');
    expect(rede).not.toHaveBeenCalled();
  });

  it('interrompido, continua só com o que falta', async () => {
    const parar = new AbortController();
    const andou = vi.fn((n: number) => { if (n === 2) parar.abort(); });
    await expect(carregar(parar.signal, andou)).rejects.toThrow();
    rede.mockClear();
    expect(await carregar()).toEqual([2, 3]);
    expect(rede).toHaveBeenCalledTimes(1);
  });

  it('disco cheio: avisa o motivo, e o vídeo ainda toca baixando na hora', async () => {
    GuardaDeMentira.prototype.put = vi.fn(async () => { throw new DOMException('cheio', 'QuotaExceededError'); });
    await expect(carregar()).rejects.toMatchObject({ motivo: 'sem_espaco' });
    expect(await montarVideo(V)).toBe('blob:10');
  });

  it('limpar apaga as outras versões', async () => {
    await caches.open('retro-video:v0'); await caches.open('retro-video:v1'); await caches.open('outra-coisa');
    await limparVideos('v1');
    expect([...guardas.keys()]).toEqual(['retro-video:v1', 'outra-coisa']);
    await limparVideos();
    expect([...guardas.keys()]).toEqual(['outra-coisa']);
  });
});
