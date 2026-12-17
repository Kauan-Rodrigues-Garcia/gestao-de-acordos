/**
 * som.ts — os efeitos da batalha: arquivos de banco profissional (Mixkit,
 * licença gratuita), cortados e nivelados. Sem som de estouro em lugar nenhum
 * (pedido do Cleber, 16/12/2026): o acerto é um «tlim», a bomba é a queda de
 * desenho animado. Navegador que bloqueia áudio sem clique fica quieto.
 */
const SONS = ['foguete', 'agua', 'acerto', 'afundou', 'bomba', 'vez', 'tambor', 'premio'] as const;
export type Som = typeof SONS[number];

const VOLUME: Record<Som, number> = { foguete: 0.3, agua: 0.6, acerto: 0.55, afundou: 0.5, bomba: 0.5, vez: 0.45, tambor: 0.45, premio: 0.45 };
const prontos = new Map<Som, HTMLAudioElement>();

export function prepararSons(): void {
  for (const s of SONS) {
    if (prontos.has(s)) continue;
    const a = new Audio(`/sons/batalha/${s}.mp3`);
    a.preload = 'auto';
    a.volume = VOLUME[s];
    prontos.set(s, a);
  }
}

export function tocar(s: Som): void {
  prepararSons();
  const a = prontos.get(s)!;
  try { a.currentTime = 0; void a.play().catch(() => {}); } catch { /* sem áudio: segue mudo */ }
}
