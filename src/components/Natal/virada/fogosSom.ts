/**
 * Os sons dos fogos do clique (`FogosNoClique.tsx`). O assobio e o estouro são
 * sintetizados (Web Audio, como o do sol em `solSom.ts`); o peido do fiasco é
 * o arquivo que o Cleber escolheu (myinstants, «Zoeira - Efeito - Peido 1»),
 * em `public/sons/virada/peido.mp3`. Baixinho: a operação usa fone.
 */

let contexto: AudioContext | null = null;
const VOLUME = 0.14;

function ctx(): AudioContext | null {
  if (typeof window === 'undefined' || document.hidden) return null;
  if (!contexto) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    try { contexto = new C(); } catch { return null; }
  }
  if (contexto.state === 'suspended') void contexto.resume();
  return contexto;
}

function ruido(c: AudioContext, segundos: number, queda = 1.4): AudioBufferSourceNode {
  const n = Math.max(1, Math.floor(c.sampleRate * segundos));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, queda);
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

/** O «fiuuu» subindo, por `ms`. */
export function somDoAssobio(ms: number) {
  const c = ctx();
  if (!c) return;
  const t = c.currentTime + 0.01, dur = Math.max(0.2, ms / 1000);
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(700, t);
  o.frequency.exponentialRampToValueAtTime(2100, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(VOLUME * 0.22, t + 0.06);
  g.gain.setValueAtTime(VOLUME * 0.22, t + dur - 0.05);
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** O «pá» do estouro: um baque grave e um chiado que abre e fecha. */
export function somDoEstouro() {
  const c = ctx();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const saida = c.createGain();
  saida.gain.value = VOLUME;
  saida.connect(c.destination);

  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.35);
  const env = c.createGain();
  env.gain.setValueAtTime(0.9, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  o.connect(env).connect(saida);
  o.start(t);
  o.stop(t + 0.5);

  const src = ruido(c, 0.9, 2);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(3200, t);
  f.frequency.exponentialRampToValueAtTime(250, t + 0.8);
  const g = c.createGain();
  g.gain.value = 0.7;
  src.connect(f).connect(g).connect(saida);
  src.start(t);
}

let peido: HTMLAudioElement | null = null;

/** Carrega o peido antes da hora: no fiasco ele tem de sair no instante do engasgo. */
export function prepararPeido() {
  if (peido || typeof Audio === 'undefined') return;
  peido = new Audio('/sons/virada/peido.mp3');
  peido.preload = 'auto';
  peido.volume = 0.55;
}

export function somDoPeido() {
  if (document.hidden) return;
  prepararPeido();
  if (!peido) return;
  peido.currentTime = 0;
  void peido.play().catch(() => {});
}
