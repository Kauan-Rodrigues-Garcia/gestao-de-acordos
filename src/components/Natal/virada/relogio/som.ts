/**
 * O som do relógio da virada (`RelogioDaVirada.tsx`), sintetizado (Web Audio,
 * sem arquivo): o tique-taque pesado de um relógio grande numa sala de pedra.
 *
 * Cada batida tem três partes: o estalo do escape (ruído curto num filtro de
 * banda), o corpo de madeira/metal (um grave que cai de tom) e o anel do metal
 * (dois senos desafinados que somem rápido). Tudo passa por um eco gerado aqui
 * (resposta de impulso de ruído decaindo), que dá o tamanho da sala. Tique e
 * taque alternam de tom; na virada do minuto entra um sino grave.
 *
 * Só toca com a tela do relógio aberta, e o navegador só libera o som depois
 * de um gesto — a tela abre num clique.
 */

let contexto: AudioContext | null = null;
let saida: GainNode | null = null;
let eco: ConvolverNode | null = null;

const VOLUME = 0.32;
const MOLHADO = 0.42;

function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!contexto) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    try { contexto = new C(); } catch { return null; }
  }
  if (contexto.state === 'suspended') void contexto.resume();
  return contexto;
}

/** A sala: 2,6 s de ruído estéreo decaindo, um pouco mais escuro no fim. */
function montarSaida(c: AudioContext) {
  if (saida && eco) return { saida, eco };
  saida = c.createGain();
  saida.gain.value = VOLUME;
  saida.connect(c.destination);

  const dur = 2.6;
  const n = Math.floor(c.sampleRate * dur);
  const impulso = c.createBuffer(2, n, c.sampleRate);
  for (let canal = 0; canal < 2; canal++) {
    const d = impulso.getChannelData(canal);
    let suave = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      // filtro de 1 polo que fecha com o tempo: o eco vai ficando mais grave
      const k = 0.55 + 0.4 * t;
      suave = suave * k + (Math.random() * 2 - 1) * (1 - k);
      d[i] = suave * Math.pow(1 - t, 2.4) * 3;
    }
  }
  eco = c.createConvolver();
  eco.buffer = impulso;
  const g = c.createGain();
  g.gain.value = MOLHADO;
  eco.connect(g).connect(saida);
  return { saida, eco };
}

function ruido(c: AudioContext, seg: number, curva = 3): AudioBuffer {
  const n = Math.max(1, Math.floor(c.sampleRate * seg));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, curva);
  return buf;
}

/** Liga um nó na saída seca e no eco. */
function ligar(no: AudioNode, s: GainNode, e: ConvolverNode, seco = 1) {
  const g = no.context.createGain();
  g.gain.value = seco;
  no.connect(g).connect(s);
  no.connect(e);
}

/** Uma batida do relógio. `taque` = a segunda do par (mais grave). */
export function somDoTique(taque: boolean) {
  const c = ctx();
  if (!c || document.hidden) return;
  const { saida: s, eco: e } = montarSaida(c);
  const t = c.currentTime + 0.005;

  // 1) o estalo do escape
  const estalo = c.createBufferSource();
  estalo.buffer = ruido(c, 0.035, 4);
  const banda = c.createBiquadFilter();
  banda.type = 'bandpass';
  banda.frequency.value = taque ? 2300 : 3300;
  banda.Q.value = 2.2;
  const gEstalo = c.createGain();
  gEstalo.gain.value = 1.5;
  estalo.connect(banda).connect(gEstalo);
  ligar(gEstalo, s, e);
  estalo.start(t);

  // 2) o corpo: um grave seco que cai de tom
  const corpo = c.createOscillator();
  corpo.type = 'sine';
  corpo.frequency.setValueAtTime(taque ? 92 : 118, t);
  corpo.frequency.exponentialRampToValueAtTime(taque ? 46 : 58, t + 0.28);
  const gCorpo = c.createGain();
  gCorpo.gain.setValueAtTime(0, t);
  gCorpo.gain.linearRampToValueAtTime(0.9, t + 0.004);
  gCorpo.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  corpo.connect(gCorpo);
  ligar(gCorpo, s, e, 0.9);
  corpo.start(t);
  corpo.stop(t + 0.36);

  // 3) o anel do metal
  for (const [f, v] of [[taque ? 940 : 1180, 0.08], [taque ? 1390 : 1730, 0.05]] as const) {
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g);
    ligar(g, s, e, 0.7);
    o.start(t);
    o.stop(t + 0.24);
  }
}

/** O sino grave da virada do minuto (e da meia-noite). */
export function somDoSino() {
  const c = ctx();
  if (!c || document.hidden) return;
  const { saida: s, eco: e } = montarSaida(c);
  const t = c.currentTime + 0.01;
  // parciais de sino (fundamental baixa e as inarmônicas por cima)
  const base = 73.4;
  for (const [mult, v, dur] of [[1, 0.5, 3.2], [2.0, 0.22, 2.4], [2.76, 0.14, 1.8], [5.4, 0.06, 1.1], [0.5, 0.28, 3.6]] as const) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = base * mult;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    ligar(g, s, e, 0.8);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

/** A tela abrindo: um sopro grave que sobe e some (a fumaça entrando). */
export function somDeAbrir() {
  const c = ctx();
  if (!c) return;
  const { saida: s, eco: e } = montarSaida(c);
  const t = c.currentTime + 0.01;

  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(42, t);
  o.frequency.exponentialRampToValueAtTime(96, t + 0.9);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.7, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  o.connect(g);
  ligar(g, s, e, 0.8);
  o.start(t);
  o.stop(t + 1.45);

  const sopro = c.createBufferSource();
  sopro.buffer = ruido(c, 1.3, 1.2);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(180, t);
  f.frequency.exponentialRampToValueAtTime(1800, t + 0.5);
  f.frequency.exponentialRampToValueAtTime(220, t + 1.25);
  const gs = c.createGain();
  gs.gain.value = 0.45;
  sopro.connect(f).connect(gs);
  ligar(gs, s, e, 0.7);
  sopro.start(t);
}
