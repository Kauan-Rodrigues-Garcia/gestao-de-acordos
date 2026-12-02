/**
 * O som da onda de choque do sol (`SolDaSaudacao.tsx`), sintetizado (Web
 * Audio, sem arquivo): um «vuuum» grave que desce e um sopro de ar por cima.
 * Baixinho: a operação usa fone. O navegador só toca depois de um gesto, e o
 * choque sempre vem depois do aperto no sol.
 */

let contexto: AudioContext | null = null;
const VOLUME = 0.18;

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

export function somDoChoque() {
  const c = ctx();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const saida = c.createGain();
  saida.gain.value = VOLUME;
  saida.connect(c.destination);

  // o «vuuum»: um seno grave caindo de tom
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.7);
  const env = c.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(1, t + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  o.connect(env).connect(saida);
  o.start(t);
  o.stop(t + 0.95);

  // o sopro: ruído passando por um filtro que abre e fecha
  const n = Math.floor(c.sampleRate * 0.8);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(400, t);
  f.frequency.exponentialRampToValueAtTime(2600, t + 0.12);
  f.frequency.exponentialRampToValueAtTime(300, t + 0.8);
  const g = c.createGain();
  g.gain.value = 0.55;
  src.connect(f).connect(g).connect(saida);
  src.start(t);
}
