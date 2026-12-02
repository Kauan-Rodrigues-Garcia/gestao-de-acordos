/**
 * O globo do sol da saudação (virada, `SolDaSaudacao.tsx`): o mesmo jeito da
 * bola de Natal (`BolaDaSaudacao.tsx`) — uma esfera em Canvas 2D com a
 * textura presa na superfície, girando de verdade: os grãos da fotosfera e as
 * manchas somem atrás da curva e achatam perto da borda.
 *
 * A textura se repete a cada 120° (um setor sorteado, copiado três vezes), e
 * por isso o giro parado é uma tira de `QUADROS_DO_CICLO` quadros pintada UMA
 * vez, correndo atrás de uma janela (animação de `transform` em degraus, a
 * placa de vídeo toca sozinha). Solto na mão, o globo é repintado por quadro.
 */

/** O sol é visto um pouco de cima, como a bola. */
const INCLINACAO = 0.28;

export const CICLO = (2 * Math.PI) / 3;
export const QUADROS_DO_CICLO = 72;
/** Giro de repouso (rad/s): devagar, sol de verão. */
export const GIRO_BASE = 0.55;
export const CICLO_MS = (CICLO / GIRO_BASE) * 1000;

/** Onde a tira deve estar (ms da animação) para mostrar o giro `giro`. */
export const tempoDoGiro = (giro: number) => ((((giro % CICLO) + CICLO) % CICLO) / CICLO) * CICLO_MS;

interface Grao { lat: number; lon: number; r: number; claro: boolean }
interface Mancha { lat: number; lon: number; r: number }

/** Um sorteio fixo: a textura é a mesma em toda tela e em toda carga. */
function sorteio(semente: number) {
  let s = semente;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

function sortearSetor() {
  const r = sorteio(11);
  const graos: Grao[] = [];
  for (let i = 0; i < 30; i++) {
    // `asin` espalha por igual na esfera (sem amontoar nos polos).
    graos.push({ lat: Math.asin(r() * 2 - 1) * 0.92, lon: r() * CICLO, r: 0.09 + r() * 0.08, claro: i % 3 !== 0 });
  }
  const manchas: Mancha[] = [
    { lat: 0.3, lon: 0.35, r: 0.15 },
    { lat: 0.36, lon: 0.62, r: 0.08 },
    { lat: -0.42, lon: 1.5, r: 0.11 },
  ];
  return { graos, manchas };
}
const SETOR = sortearSetor();

/** Desenha o globo de raio `raio` no centro de uma caixa `lado × lado`. */
export function desenharSol(cx: CanvasRenderingContext2D, giro: number, lado: number, raio: number) {
  const C = lado / 2;
  cx.clearRect(0, 0, lado, lado);

  const projetar = (lat: number, lon: number) => {
    const X = Math.cos(lat) * Math.sin(lon);
    const Y = Math.sin(lat);
    const Z = Math.cos(lat) * Math.cos(lon);
    const y = Y * Math.cos(INCLINACAO) - Z * Math.sin(INCLINACAO);
    const z = Z * Math.cos(INCLINACAO) + Y * Math.sin(INCLINACAO);
    return { x: C + raio * X, y: C - raio * y, z };
  };
  /** Uma manchinha redonda presa na superfície: achata na direção da borda. */
  const marca = (lat: number, lon: number, r: number, cor: string, alfa: number) => {
    const p = projetar(lat, lon);
    if (p.z <= 0.04) return;
    cx.save();
    cx.translate(p.x, p.y);
    cx.rotate(Math.atan2(p.y - C, p.x - C));
    cx.scale(Math.max(0.18, p.z), 1);
    cx.globalAlpha = alfa * (0.35 + 0.65 * p.z);
    cx.fillStyle = cor;
    cx.beginPath(); cx.arc(0, 0, r * raio, 0, Math.PI * 2); cx.fill();
    cx.restore();
  };

  // ── O brilho colado na borda (a cromosfera), por baixo da esfera ──
  const aura = cx.createRadialGradient(C, C, raio * 0.9, C, C, raio * 1.3);
  aura.addColorStop(0, 'rgba(255, 222, 120, .9)');
  aura.addColorStop(0.45, 'rgba(255, 176, 50, .38)');
  aura.addColorStop(1, 'rgba(255, 150, 40, 0)');
  cx.fillStyle = aura;
  cx.beginPath(); cx.arc(C, C, raio * 1.3, 0, Math.PI * 2); cx.fill();

  // ── A esfera: a luz vem de dentro, mais clara no meio ──
  const base = cx.createRadialGradient(C - raio * 0.18, C - raio * 0.22, 0, C, C, raio * 1.02);
  base.addColorStop(0, '#FFF9DC');
  base.addColorStop(0.32, '#FFE36B');
  base.addColorStop(0.7, '#FFB42C');
  base.addColorStop(1, '#F2730F');
  cx.beginPath(); cx.arc(C, C, raio, 0, Math.PI * 2);
  cx.fillStyle = base;
  cx.fill();

  cx.save();
  cx.beginPath(); cx.arc(C, C, raio, 0, Math.PI * 2); cx.clip();
  for (let k = 0; k < 3; k++) {
    const desvio = k * CICLO + giro;
    // a fotosfera granulada
    for (const g of SETOR.graos) marca(g.lat, g.lon + desvio, g.r, g.claro ? '#FFF6C2' : '#E9801A', g.claro ? 0.42 : 0.3);
    // as manchas: a penumbra e o miolo escuro
    for (const m of SETOR.manchas) {
      marca(m.lat, m.lon + desvio, m.r * 1.7, '#D2671A', 0.5);
      marca(m.lat, m.lon + desvio, m.r, '#7A300A', 0.78);
    }
    // as fáculas: um arquinho claro perto de cada mancha grande
    const f = projetar(SETOR.manchas[0].lat + 0.16, SETOR.manchas[0].lon + desvio - 0.1);
    const f2 = projetar(SETOR.manchas[0].lat + 0.2, SETOR.manchas[0].lon + desvio + 0.18);
    if (f.z > 0.1 && f2.z > 0.1) {
      cx.globalAlpha = 0.55 * Math.min(f.z, f2.z);
      cx.strokeStyle = '#FFFBE0';
      cx.lineWidth = Math.max(0.8, raio * 0.07);
      cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(f.x, f.y); cx.lineTo(f2.x, f2.y); cx.stroke();
    }
  }
  cx.restore();
  cx.globalAlpha = 1;

  // ── O escurecimento da borda (o limbo do sol) e o aro quente ──
  const limbo = cx.createRadialGradient(C, C, raio * 0.55, C, C, raio);
  limbo.addColorStop(0, 'rgba(200, 70, 0, 0)');
  limbo.addColorStop(1, 'rgba(190, 60, 0, .42)');
  cx.fillStyle = limbo;
  cx.beginPath(); cx.arc(C, C, raio, 0, Math.PI * 2); cx.fill();
  cx.strokeStyle = 'rgba(255, 220, 120, .55)';
  cx.lineWidth = Math.max(0.7, raio * 0.06);
  cx.beginPath(); cx.arc(C, C, raio - cx.lineWidth / 2, 0, Math.PI * 2); cx.stroke();
}

/** A tira de quadros do giro parado (ver o topo do arquivo). */
export function pintarTira(cv: HTMLCanvasElement, dpr: number, lado: number, raio: number) {
  cv.width = lado * QUADROS_DO_CICLO * dpr;
  cv.height = lado * dpr;
  const cx = cv.getContext('2d');
  if (!cx) return;
  for (let i = 0; i < QUADROS_DO_CICLO; i++) {
    cx.setTransform(dpr, 0, 0, dpr, i * lado * dpr, 0);
    desenharSol(cx, (i / QUADROS_DO_CICLO) * CICLO, lado, raio);
  }
  cx.setTransform(1, 0, 0, 1, 0, 0);
}
