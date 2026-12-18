/**
 * O buraco em si, na placa de vídeo (WebGL 1, que todo PC da operação tem).
 *
 * Ray tracing de verdade, um raio por pixel, como os renderizadores de
 * buraco negro de Schwarzschild (o método do Starless, de R. Antonelli):
 * cada raio sai do observador e anda curvado pela gravidade — a aceleração
 * a = −1,5·h²·x/r⁵ (unidades com o horizonte em r = 1, h = |x × v|) dá
 * exatamente as geodésicas nulas. O que sai disso sozinho, sem truque:
 *
 *   - a sombra (raio aparente 2,6 vezes o horizonte) e o anel de fótons fino;
 *   - o disco de acreção visto quase de lado, e a parte de trás dele dobrada
 *     por cima e por baixo da sombra (o visual de «Interestelar»);
 *   - imagens secundárias do disco junto do anel;
 *   - as estrelas do fundo entortadas pela lente.
 *
 * O disco: temperatura de Shakura–Sunyaev (T ∝ r^-¾), turbulência que gira em
 * órbita de Kepler (o de dentro mais rápido), Doppler relativístico com
 * desvio gravitacional (o lado que vem é mais claro e azulado; o que vai,
 * escuro e avermelhado; brilho ∝ g^3,5). O brilho em volta é acumulado ao
 * longo do raio (um bloom volumétrico, sem passada extra).
 *
 * Custo: até ~90 passos por pixel. O canvas cobre a janela, mas só o quadrado
 * do buraco é desenhado (e fora do círculo de 5,3 raios o pixel sai na hora).
 * Quando o buraco cresce, a resolução cai no máximo para 76% e, daí em
 * diante, quem cede é o tamanho do passo do raio — nunca fica pixelado.
 *
 * A luz é viva: a turbulência muda com o tempo, pontos quentes orbitam e
 * somem, o brilho em volta respira e gira, o anel de fótons cintila.
 *
 * Por cima vão as partículas: riscos de movimento (o rastro da velocidade),
 * que aparecem bem no claro e no escuro.
 */

const VERT_QUAD = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG_DISCO = `
precision highp float;
uniform vec2 uC;
uniform float uRs;
uniform float uT;
uniform float uCalor;
uniform float uElev;
uniform float uRoll;
uniform float uBolsao;
uniform float uApaga;
uniform float uPasso;
uniform float uDetalhe;

const float BC = 2.598;
const float DIST = 26.0;
const float RIN = 2.35;
const float ROUT = 9.5;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.55;
  for (int i = 0; i < 3; i++) { v += a * ruido(p); p = p * 2.13 + vec2(17.1, 9.2); a *= 0.5; }
  return v;
}

vec3 corpoNegro(float t) {
  vec3 c = mix(vec3(0.95, 0.16, 0.03), vec3(1.0, 0.48, 0.13), smoothstep(0.0, 0.55, t));
  c = mix(c, vec3(1.0, 0.82, 0.58), smoothstep(0.45, 1.05, t));
  c = mix(c, vec3(1.0, 0.97, 0.92), smoothstep(0.95, 1.4, t));
  c = mix(c, vec3(0.72, 0.84, 1.0), smoothstep(1.35, 2.0, t));
  return c;
}

// Emissão (rgb) e opacidade (a) do disco no ponto onde o raio o cruza.
vec4 disco(vec3 hit, vec3 dir) {
  float rr = length(hit.xz);
  float phi = atan(hit.z, hit.x);
  float w = 3.4 * pow(rr, -1.5);
  float a = phi - uT * w;
  // Riscos alongados na direção da órbita, sem costura: o ruído anda num
  // círculo (ângulo) e depressa no raio.
  vec2 t = vec2(cos(a), sin(a));
  float n = fbm(vec2(rr * 3.2, 0.0) + t * 1.35 + 3.0);
  float n2 = ruido(vec2(rr * 9.0, 7.0) + t * 2.6);
  float bolhas = ruido(t * rr * 1.1 + 21.0);
  // Vida: a turbulência muda com o tempo (não só gira) e acende pontos quentes
  // que orbitam e somem — a luz nunca fica parada.
  float vivo = ruido(t * 2.2 + vec2(rr * 1.3 - uT * 0.9, uT * 0.55));
  float quente = pow(ruido(t * 1.4 + vec2(rr * 0.8, uT * 0.32) + 40.0), 4.0);
  float dens = smoothstep(RIN, RIN + 0.4, rr) * (1.0 - smoothstep(ROUT - 4.5, ROUT, rr));
  dens *= (0.38 + 0.95 * n) * (0.68 + 0.5 * n2) * (0.8 + 0.35 * bolhas) * (0.72 + 0.6 * vivo);
  dens *= 1.0 + 2.6 * quente * smoothstep(ROUT - 2.0, RIN, rr);
  // Buraco grande: mais uma oitava de riscos finos, para o disco continuar nítido de perto.
  float fino = ruido(vec2(rr * 24.0, 11.0) + t * 5.5 - vec2(0.0, uT * 0.4));
  dens *= mix(1.0, 0.72 + 0.56 * fino, uDetalhe);

  vec3 tang = vec3(-hit.z, 0.0, hit.x) / rr;
  float beta = sqrt(0.5 / rr);
  float cosT = dot(tang, -dir);
  float g = sqrt(1.0 - beta * beta) / (1.0 - beta * cosT);
  float gg = g * sqrt(1.0 - 1.0 / rr);
  float temp = pow(RIN / rr, 0.75);
  vec3 c = corpoNegro(temp * gg * 1.25);
  float I = pow(gg, 3.5) * pow(RIN / rr, 1.4);
  return vec4(c * I * dens * 3.0, clamp(dens * 1.25, 0.0, 1.0));
}

void main() {
  vec2 o = (gl_FragCoord.xy - uC) / uRs;
  float cr = cos(uRoll), sr = sin(uRoll);
  o = vec2(cr * o.x - sr * o.y, sr * o.x + cr * o.y);
  float ro = length(o);
  // Longe demais: nem disco, nem brilho; não gasta o raio.
  if (ro > 5.3) { gl_FragColor = vec4(0.0); return; }
  vec2 b = o * BC;

  float ce = cos(uElev), se = sin(uElev);
  vec3 cam = vec3(0.0, se, -ce) * DIST;
  vec3 f = vec3(0.0, -se, ce);
  vec3 dirX = vec3(1.0, 0.0, 0.0);
  vec3 dirY = vec3(0.0, ce, se);
  vec3 pos = cam + dirX * b.x + dirY * b.y;
  vec3 vel = f;
  vec3 hc = cross(pos, vel);
  float h2 = dot(hc, hc);

  vec3 col = vec3(0.0);
  float acc = 0.0;
  float brilho = 0.0;
  float caiu = 0.0;
  for (int i = 0; i < 90; i++) {
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    if (r < 1.0) { caiu = 1.0; break; }
    float dt = clamp(0.085 * r * uPasso, 0.025, 1.7);
    vel += (-1.5 * h2 / (r2 * r2 * r)) * pos * dt;
    vec3 np = pos + vel * dt;
    if (pos.y * np.y < 0.0) {
      vec3 hit = mix(pos, np, pos.y / (pos.y - np.y));
      float rr = length(hit.xz);
      if (rr > RIN && rr < ROUT) {
        vec4 d = disco(hit, normalize(vel));
        col += (1.0 - acc) * d.rgb;
        acc += (1.0 - acc) * d.a;
        if (acc > 0.97) break;
      }
    }
    float rx = length(np.xz);
    brilho += exp(-abs(np.y) * 2.4) * smoothstep(ROUT + 3.0, RIN, rx) * smoothstep(1.1, RIN + 0.3, rx) * dt;
    pos = np;
    if (r > DIST * 1.15 && dot(pos, vel) > 0.0) break;
  }

  // O bolsão de espaço: só colado na sombra, para o anel e o disco
  // brilharem em tema claro sem esconder a lente (o sistema entortado em volta).
  float bolsao = pow(1.0 - smoothstep(1.0, 2.3, ro), 2.2) * uBolsao;
  vec3 fundo = vec3(0.0);
  if (caiu < 0.5) {
    vec3 dn = normalize(vel);
    vec2 sc = vec2(atan(dn.z, dn.x), asin(clamp(dn.y, -1.0, 1.0))) * 55.0;
    vec2 cel = floor(sc);
    float hs = hash(cel);
    vec2 dentro = fract(sc) - 0.5 - (vec2(hash(cel + 3.1), hash(cel + 7.7)) - 0.5) * 0.5;
    float estrela = step(0.982, hs) * smoothstep(0.13, 0.0, length(dentro)) * (0.55 + 0.45 * sin(uT * 2.2 + hs * 60.0));
    fundo = vec3(0.86, 0.9, 1.0) * estrela * bolsao * 1.4;
  }
  // O brilho em volta respira e gira (nuvens de luz passando), não é um halo fixo.
  float ang = atan(o.y, o.x);
  vec2 ca = vec2(cos(ang), sin(ang));
  float nuvem = ruido(ca * 1.7 + vec2(ro * 1.4 - uT * 0.35, uT * 0.42));
  float pulso = 0.9 + 0.1 * sin(uT * 1.9) + 0.06 * sin(uT * 4.3 + 1.0);
  vec3 luz = vec3(1.0, 0.5, 0.17) * brilho * 0.05 * (0.6 + uCalor) * (0.65 + 0.7 * nuvem) * pulso;
  // O anel de fótons: fino, cintilando em volta da sombra.
  float anel = exp(-pow((ro - 1.015) / 0.022, 2.0)) * (1.0 - caiu * 0.6);
  float cint = 0.55 + 0.9 * ruido(ca * 3.0 + vec2(uT * 1.6, -uT * 0.7));
  luz += vec3(1.0, 0.86, 0.66) * anel * cint * (0.35 + 0.5 * uCalor);

  // O espaço do bolsão não é cinza: um azul-noite bem fundo.
  vec3 espaco = vec3(0.012, 0.014, 0.035) * bolsao * (1.0 - caiu);
  vec3 c = (col + (1.0 - acc) * (fundo + luz + espaco)) * (0.55 + 0.85 * uCalor);
  c *= 1.0 - uApaga;
  c = 1.0 - exp(-c * 1.45);
  float lum = max(c.r, max(c.g, c.b));
  float alfa = max(max(acc, max(caiu, bolsao)), clamp(lum * 1.1, 0.0, 1.0));
  gl_FragColor = vec4(c, alfa);
}
`;

const VERT_PONTO = `
attribute vec4 aP;
attribute vec2 aV;
uniform vec2 uTela;
uniform float uK;
varying float vB;
varying vec2 vDir;
varying float vLen;
varying float vW;
varying float vS;
void main() {
  vec2 c = aP.xy / uTela * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  float sp = length(aV);
  vDir = sp > 0.001 ? aV / sp : vec2(1.0, 0.0);
  vLen = min(sp * 0.05, 48.0) * uK;
  vW = aP.z * uK;
  vS = vLen + vW * 2.0 + 3.0;
  gl_PointSize = vS;
  vB = aP.w;
}
`;

const FRAG_PONTO = `
precision mediump float;
varying float vB;
varying vec2 vDir;
varying float vLen;
varying float vW;
varying float vS;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * vS;
  vec2 a = -vDir * vLen * 0.5;
  vec2 ab = vDir * vLen;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  float d = length(p - a - ab * h);
  float nucleo = smoothstep(vW * 0.5 + 1.0, 0.0, d);
  float al = nucleo * mix(0.18, 1.0, h) * vB;
  vec3 c = mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.96, 0.88), clamp(vB * 0.85, 0.0, 1.0));
  gl_FragColor = vec4(c * al, al * 0.8);
}
`;

function compilar(gl: WebGLRenderingContext, tipo: number, fonte: string): WebGLShader {
  const s = gl.createShader(tipo)!;
  gl.shaderSource(s, fonte);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
  return s;
}

function programa(gl: WebGLRenderingContext, v: string, f: string): WebGLProgram {
  const p = gl.createProgram()!;
  gl.attachShader(p, compilar(gl, gl.VERTEX_SHADER, v));
  gl.attachShader(p, compilar(gl, gl.FRAGMENT_SHADER, f));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  return p;
}

/** Floats por partícula: x, y, tamanho, brilho, vx, vy. */
export const FLOATS_PONTO = 6;

export interface QuadroDisco {
  /** Centro e raio da sombra, em px CSS. */
  x: number;
  y: number;
  rs: number;
  t: number;
  calor: number;
  /** Força do bolsão escuro em volta (0 a 1). */
  bolsao: number;
  /** A luz do disco se apagando no fim (0 a 1). */
  apaga: number;
  pontos: Float32Array;
  nPontos: number;
}

export interface Disco {
  desenhar(q: QuadroDisco): void;
  /** Teto de pixels sombreados por quadro (a resolução se ajusta a ele). */
  definirOrcamento(px: number): void;
  destruir(): void;
}

const DEGRAUS = [1, 0.92, 0.84, 0.76];

export function criarDisco(canvas: HTMLCanvasElement): Disco | null {
  const gl = canvas.getContext('webgl', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false,
    stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance',
  });
  if (!gl) return null;

  let pDisco: WebGLProgram;
  let pPonto: WebGLProgram;
  try {
    pDisco = programa(gl, VERT_QUAD, FRAG_DISCO);
    pPonto = programa(gl, VERT_PONTO, FRAG_PONTO);
  } catch (e) {
    console.warn('[buraco-negro] shader', e);
    return null;
  }

  const bufQuad = gl.createBuffer();
  const bufPontos = gl.createBuffer();
  const quad = new Float32Array(12);
  const aPos = gl.getAttribLocation(pDisco, 'aPos');
  const aP = gl.getAttribLocation(pPonto, 'aP');
  const aV = gl.getAttribLocation(pPonto, 'aV');
  const u = {
    c: gl.getUniformLocation(pDisco, 'uC'),
    rs: gl.getUniformLocation(pDisco, 'uRs'),
    t: gl.getUniformLocation(pDisco, 'uT'),
    calor: gl.getUniformLocation(pDisco, 'uCalor'),
    elev: gl.getUniformLocation(pDisco, 'uElev'),
    roll: gl.getUniformLocation(pDisco, 'uRoll'),
    bolsao: gl.getUniformLocation(pDisco, 'uBolsao'),
    apaga: gl.getUniformLocation(pDisco, 'uApaga'),
    passo: gl.getUniformLocation(pDisco, 'uPasso'),
    detalhe: gl.getUniformLocation(pDisco, 'uDetalhe'),
    tela: gl.getUniformLocation(pPonto, 'uTela'),
    k: gl.getUniformLocation(pPonto, 'uK'),
  };
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let orcamento = 1_150_000;
  let passo = 1;
  let degrau = 0;
  let querDegrau = 0;
  let desdeQuer = 0;
  let w = 0;
  let h = 0;

  function ajustar(areaQuad: number) {
    // O maior degrau que cabe no orçamento; troca só depois de meio segundo (sem piscar).
    let alvo = DEGRAUS.length - 1;
    for (let i = 0; i < DEGRAUS.length; i++) {
      const e = DEGRAUS[i] * Math.min(window.devicePixelRatio || 1, 1.25);
      if (areaQuad * e * e <= orcamento) { alvo = i; break; }
    }
    const agora = performance.now();
    if (alvo !== querDegrau) { querDegrau = alvo; desdeQuer = agora; }
    if (querDegrau !== degrau && (agora - desdeQuer > 450 || w === 0)) degrau = querDegrau;
    // Abaixo do último degrau não se perde mais pixel (era o pixelado): o raio
    // é que anda em passos maiores (o disco é macio, ninguém nota).
    const base = Math.min(window.devicePixelRatio || 1, 1.25);
    const e = DEGRAUS[degrau] * base;
    passo = Math.min(2.3, Math.max(1, Math.sqrt((areaQuad * e * e) / orcamento)));
    const cw = Math.max(1, Math.round(window.innerWidth * e));
    const ch = Math.max(1, Math.round(window.innerHeight * e));
    if (cw !== w || ch !== h) {
      w = cw;
      h = ch;
      canvas.width = w;
      canvas.height = h;
    }
  }

  return {
    definirOrcamento(px) { orcamento = px; },
    desenhar(q) {
      const vw = window.innerWidth, vh = window.innerHeight;
      const meia = q.rs * 5.2;
      const x0 = Math.max(0, q.x - meia), x1 = Math.min(vw, q.x + meia);
      const y0 = Math.max(0, q.y - meia), y1 = Math.min(vh, q.y + meia);
      ajustar(Math.max(0, x1 - x0) * Math.max(0, y1 - y0));
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const k = w / vw;

      if (x1 > x0 && y1 > y0) {
        const nx = (v: number) => (v / vw) * 2 - 1;
        const ny = (v: number) => 1 - (v / vh) * 2;
        const a = nx(x0), b = nx(x1), c = ny(y0), d = ny(y1);
        quad.set([a, c, b, c, a, d, a, d, b, c, b, d]);
        gl.useProgram(pDisco);
        gl.uniform2f(u.c, q.x * k, h - q.y * k);
        gl.uniform1f(u.rs, q.rs * k);
        gl.uniform1f(u.t, q.t);
        gl.uniform1f(u.calor, q.calor);
        gl.uniform1f(u.elev, 0.105);
        gl.uniform1f(u.roll, 0.12);
        gl.uniform1f(u.bolsao, q.bolsao);
        gl.uniform1f(u.apaga, q.apaga);
        gl.uniform1f(u.passo, passo);
        gl.uniform1f(u.detalhe, Math.min(1, Math.max(0, (q.rs - 50) / 120)));
        gl.bindBuffer(gl.ARRAY_BUFFER, bufQuad);
        gl.bufferData(gl.ARRAY_BUFFER, quad, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.disableVertexAttribArray(aPos);
      }

      // A poeira por cima do bolsão e do disco; o que cai some na sombra (`particulas.ts`).
      if (q.nPontos > 0) {
        gl.useProgram(pPonto);
        gl.uniform2f(u.tela, vw, vh);
        gl.uniform1f(u.k, k);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufPontos);
        gl.bufferData(gl.ARRAY_BUFFER, q.pontos.subarray(0, q.nPontos * FLOATS_PONTO), gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(aP);
        gl.enableVertexAttribArray(aV);
        gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, FLOATS_PONTO * 4, 0);
        gl.vertexAttribPointer(aV, 2, gl.FLOAT, false, FLOATS_PONTO * 4, 16);
        gl.drawArrays(gl.POINTS, 0, q.nPontos);
        gl.disableVertexAttribArray(aP);
        gl.disableVertexAttribArray(aV);
      }
    },
    destruir() {
      gl.deleteBuffer(bufQuad);
      gl.deleteBuffer(bufPontos);
      gl.deleteProgram(pDisco);
      gl.deleteProgram(pPonto);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
