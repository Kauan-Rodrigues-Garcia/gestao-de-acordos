/**
 * Os sons da foto da cabine, sintetizados (Web Audio, sem arquivo):
 *
 *   somDoBip     — o bip da contagem (3, 2, 1), o último mais agudo.
 *   somDaCamera  — o clique do obturador: um «tec» seco, o ruído curto da
 *                  cortina e o «tlec» de volta, e um brilhinho de sino.
 *   somDoCarimbo — o «tum» do carimbo (o ticket e o livro).
 *
 * O navegador só toca depois de um gesto: `prepararSomDaFoto` vai no clique
 * da câmera.
 */

let contexto: AudioContext | null = null;
const VOLUME = 0.22;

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

export function prepararSomDaFoto() { ctx(); }

function saida(c: AudioContext, volume = VOLUME) {
  const g = c.createGain();
  g.gain.value = volume;
  g.connect(c.destination);
  return g;
}

function tom(c: AudioContext, s: AudioNode, freq: number, t: number, dura: number, tipo: OscillatorType = 'sine', vol = 1) {
  const o = c.createOscillator();
  o.type = tipo;
  o.frequency.value = freq;
  const env = c.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(vol, t + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  o.connect(env).connect(s);
  o.start(t);
  o.stop(t + dura + 0.03);
}

function ruido(c: AudioContext, s: AudioNode, t: number, dura: number, freq: number, vol: number) {
  const n = Math.max(1, Math.floor(c.sampleRate * dura));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 0.8;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(s);
  src.start(t);
}

export function somDoBip(ultimo: boolean) {
  const c = ctx();
  if (!c) return;
  tom(c, saida(c, VOLUME * 0.7), ultimo ? 1320 : 880, c.currentTime + 0.01, ultimo ? 0.28 : 0.14, 'square', 0.35);
}

export function somDaCamera() {
  const c = ctx();
  if (!c) return;
  const s = saida(c);
  const t = c.currentTime + 0.01;
  // o «tec» da abertura, a cortina correndo e o «tlec» do fechamento
  tom(c, s, 2400, t, 0.03, 'square', 0.5);
  ruido(c, s, t + 0.005, 0.09, 3200, 0.9);
  tom(c, s, 1700, t + 0.11, 0.035, 'square', 0.45);
  ruido(c, s, t + 0.11, 0.06, 2200, 0.6);
  // o brilhinho
  for (const [k, f] of [[0, 1568], [1, 2093], [2, 2637]] as const) tom(c, s, f, t + 0.22 + k * 0.07, 0.5, 'sine', 0.25);
}

export function somDoCarimbo() {
  const c = ctx();
  if (!c) return;
  const s = saida(c);
  const t = c.currentTime + 0.01;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(60, t + 0.16);
  const g = c.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g).connect(s);
  o.start(t);
  o.stop(t + 0.25);
  ruido(c, s, t, 0.05, 900, 0.5);
}
