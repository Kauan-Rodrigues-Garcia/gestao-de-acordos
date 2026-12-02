import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { useModoLeve } from '@/lib/modoLeve';
import { cn } from '@/lib/utils';
import { registrarPraia } from './praiaCanal';
import { sombraNaAreia } from './solBrincadeira';
import './praia.css';

/*
 * A praia no alto do card do recorte do Dashboard, na virada (Cleber,
 * 01/12/2026: «tirar a neve e fazer de areia e água, tipo uma ilha ou praia,
 * para representar as férias — cadeira, água de coco, detalhes bem feitos»).
 * Vai no lugar da neve e do boneco (`TopoNevado` em `BonecoDeNeve.tsx`).
 *
 * Da esquerda para a direita: o mar (com as ondas correndo, o brilho do sol
 * na água e um barquinho), a beira molhada com a espuma, o coqueiro inclinado
 * para o mar, a areia com conchas e estrela-do-mar, o siri que sai da toca de
 * vez em quando, o baldinho, o castelo de areia, os chinelos, o guarda-sol
 * com a cadeira de praia embaixo e a água de coco do lado.
 *
 * Regra do Natal: o que é parado é um desenho só (o SVG grande); o que mexe é
 * uma caixa HTML com UMA animação de `transform`/`opacity`. No modo leve,
 * nada mexe.
 */

/** Quanto a praia sobe acima da borda do card, e a altura da camada. */
const ACIMA = 30;
const ALTURA = ACIMA + 16;
/** O `rounded-xl` do card. */
const RAIO = 12;
/** Abaixo disso só a areia, sem os objetos. */
const LARGURA_MINIMA = 420;

const f = (n: number) => n.toFixed(1);

interface Geo {
  w: number;
  /** Onde a areia encontra o mar. */
  beira: number;
  /** A superfície da areia em `x`. */
  areia: (x: number) => number;
  /** O nível do mar. */
  mar: number;
  borda: (x: number) => number;
}

function geometria(w: number): Geo {
  const borda = (x: number) => {
    const c = Math.min(Math.max(x, 0), w);
    const d = c < RAIO ? RAIO - c : c > w - RAIO ? c - (w - RAIO) : 0;
    return ACIMA + RAIO - Math.sqrt(RAIO * RAIO - d * d);
  };
  const beira = Math.min(380, Math.max(150, w * 0.28));
  const mar = ACIMA - 7;
  const duna = (x: number) => 9.5 + 2.2 * Math.sin(x / 53 + 0.6) + 1.2 * Math.sin(x / 23 + 1.7);
  const suave = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
  // Perto da beira a areia desce até ficar embaixo da água (a praia entra no mar).
  const areia = (x: number) => {
    const t = suave((x - (beira - 24)) / 90);
    const alto = borda(x) - duna(x) * (0.35 + 0.65 * Math.min(1, Math.min(x, w - x) / 26 + 0.4));
    return mar + 1 + (alto - (mar + 1)) * t;
  };
  return { w, beira, areia, mar, borda };
}

/** Um caminho fechado: de cima (a curva `topo`) até a borda do card, entre `x0` e `x1`. */
function massa(x0: number, x1: number, topo: (x: number) => number, baixo: (x: number) => number) {
  let d = `M${f(x0)} ${f(topo(x0))}`;
  for (let x = x0 + 4; x < x1; x += 4) d += ` L${f(x)} ${f(topo(x))}`;
  d += ` L${f(x1)} ${f(topo(x1))}`;
  for (let x = x1; x > x0; x -= 4) d += ` L${f(x)} ${f(baixo(x))}`;
  return `${d} L${f(x0)} ${f(baixo(x0))} Z`;
}

/** O desenho parado: mar, areia, sombras e os objetos. */
const Cenario = memo(function Cenario({ g, id, objetos }: { g: Geo; id: string; objetos: boolean }) {
  const { w, beira, areia, mar, borda } = g;
  const xU = w - 150;            // o guarda-sol
  const xC = w - 126;            // a cadeira
  const xK = w - 84;             // a água de coco
  const xCh = w - 182;           // os chinelos
  const xCa = w - 238;           // o castelo
  const xB = w - 270;            // o baldinho
  const xP = beira + 58;         // o coqueiro
  const sU = areia(xU), sK = areia(xK), sCh = areia(xCh), sCa = areia(xCa), sB = areia(xB), sP = areia(xP);
  // grãos de areia: um sorteio fixo, para não mudar de lugar
  const graos = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    let s = 7;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let x = beira + 10; x < w - 10; x += 9 + r() * 14) out.push({ x, y: areia(x) + 2 + r() * (borda(x) - areia(x) - 2) });
    return out;
  }, [w, beira, areia, borda]);
  return (
    <svg className="pr-cenario" width={w} height={ALTURA} viewBox={`0 0 ${w} ${ALTURA}`}>
      <defs>
        <linearGradient id={`${id}-mar`} x1="0" y1={mar} x2="0" y2={ACIMA + 4} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7FE6E3" /><stop offset=".45" stopColor="#26B9CC" /><stop offset="1" stopColor="#1586AE" />
        </linearGradient>
        <linearGradient id={`${id}-raso`} x1={beira - 30} y1="0" x2={beira + 34} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" /><stop offset=".5" stopColor="#FFFFFF" stopOpacity=".55" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        {/* a água rasa: o mesmo mar, apagando para a direita por cima da areia molhada */}
        <mask id={`${id}-raso-m`} maskUnits="userSpaceOnUse" x={beira - 30} y={0} width={70} height={ALTURA}>
          <rect x={beira - 30} y={0} width={70} height={ALTURA} fill={`url(#${id}-raso)`} />
        </mask>
        <clipPath id={`${id}-cupula`}>
          <path d="M-32 -38 Q-30 -56 0 -58 Q30 -56 32 -38 Q24 -35 16 -38 Q8 -35 0 -38 Q-8 -35 -16 -38 Q-24 -35 -32 -38 Z" />
        </clipPath>
        <linearGradient id={`${id}-areia`} x1="0" y1={ACIMA - 14} x2="0" y2={ACIMA + 4} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FCEBC0" /><stop offset=".5" stopColor="#F1D08E" /><stop offset="1" stopColor="#DDB06A" />
        </linearGradient>
        <linearGradient id={`${id}-molhada`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#C9A062" stopOpacity=".9" /><stop offset="1" stopColor="#C9A062" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-coco`} cx=".35" cy=".35" r=".75">
          <stop offset="0" stopColor="#9BD86A" /><stop offset=".6" stopColor="#4FA33A" /><stop offset="1" stopColor="#2F7526" />
        </radialGradient>
      </defs>

      {/* a areia (a parte de baixo da beira fica sob a água rasa) */}
      <path d={massa(beira - 40, w + 1, areia, x => borda(x) + 2.5)} fill={`url(#${id}-areia)`} />
      <path d={massa(beira - 40, beira + 40, areia, x => borda(x) + 2.5)} fill={`url(#${id}-molhada)`} />
      {graos.map((p, i) => <circle key={i} cx={f(p.x)} cy={f(p.y)} r={0.55} fill="#B98A4E" opacity={0.45} />)}

      {/* o mar fundo, e a água rasa que vai clareando por cima da areia molhada */}
      <path d={massa(0, beira - 29, () => mar, x => borda(x) + 3)} fill={`url(#${id}-mar)`} />
      <path d={massa(beira - 30, beira + 40, () => mar, x => borda(x) + 3)} fill={`url(#${id}-mar)`} mask={`url(#${id}-raso-m)`} />
      {/* reflexos parados na água */}
      {[0.14, 0.38, 0.62].map((t, i) => <path key={i} d={`M${f(beira * t)} ${f(mar + 4 + i % 2 * 2)} h${10 + i * 3}`} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={1} strokeLinecap="round" />)}

      {objetos && (
        <>
          {/* o coqueiro: o tronco em gomos, curvo para o mar (a copa balança à parte) */}
          <ellipse data-sombra={xP} cx={xP - 16} cy={sP + 1.6} rx={24} ry={2.6} fill="#000" opacity={0.1} />
          <TroncoDoCoqueiro x={xP} y={sP + 1} />

          {/* conchas e a estrela-do-mar */}
          <path transform={`translate(${f(beira + 120)} ${f(areia(beira + 120) + 3)}) rotate(14) scale(.9)`} d="M0-5 L1.2-1.6 5-1.5 2-.6 3.1 3.2 0 1.2-3.1 3.2-2-.6-5-1.5-1.2-1.6Z" fill="#FF8A4C" stroke="#D9622A" strokeWidth={0.5} />
          {[[beira + 170, '#FFC6D0'], [w - 320, '#FFFFFF'], [w - 58, '#F6D3E8']].map(([x, cor], i) => (
            <g key={i} transform={`translate(${f(Number(x))} ${f(areia(Number(x)) + 3.4)})`}>
              <path d="M-3 0 Q0 -5 3 0 Z" fill={String(cor)} stroke="#D7A9B4" strokeWidth={0.5} />
              <path d="M-1.5 0 L0 -3.6 M0 0 L0 -4 M1.5 0 L0 -3.6" stroke="#D7A9B4" strokeWidth={0.4} />
            </g>
          ))}

          {/* o baldinho e a pazinha (as sombras dele e do castelo só aparecem com o sol solto) */}
          <ellipse data-sombra={xB} className="pr-sombra-extra" cx={xB + 1} cy={sB + 1.4} rx={7} ry={1.4} fill="#000" opacity={0.1} />
          <g transform={`translate(${xB} ${sB + 1})`}>
            <path d="M-5 -9 H5 L4 0 H-4 Z" fill="#E84A5F" />
            <rect x={-5.4} y={-10} width={10.8} height={1.8} rx={0.9} fill="#FF7A8C" />
            <path d="M-5 -9 Q0 -15 5 -9" stroke="#3A4664" strokeWidth={0.7} fill="none" />
            <path d="M7 -1 L12 -12" stroke="#F2B544" strokeWidth={1.4} strokeLinecap="round" />
            <path d="M5.4 0.4 Q7 -3.4 9 -1 Q8 1.4 5.4 0.4 Z" fill="#F2B544" />
          </g>

          {/* o castelo de areia, com a bandeirinha */}
          <ellipse data-sombra={xCa} className="pr-sombra-extra" cx={xCa} cy={sCa + 1.4} rx={15} ry={1.8} fill="#000" opacity={0.1} />
          <g transform={`translate(${xCa} ${sCa + 1})`}>
            <rect x={-10} y={-10} width={20} height={10} fill="#E3B873" />
            <rect x={-13} y={-16} width={7} height={16} fill="#D9AA62" />
            <rect x={6} y={-16} width={7} height={16} fill="#D9AA62" />
            {[-13, -10.6, -8.2, 6, 8.4, 10.8].map((x, i) => <rect key={i} x={x} y={-18} width={1.6} height={2.4} fill="#D9AA62" />)}
            {[-9, -5.5, -2, 1.5, 5].map((x, i) => <rect key={i} x={x} y={-12} width={2} height={2.2} fill="#E3B873" />)}
            <path d="M-3 0 V-5 Q0 -8 3 -5 V0 Z" fill="#B8894A" />
            <path d="M9.5 -18 V-25" stroke="#8A5A2E" strokeWidth={0.7} />
            <path d="M9.5 -25 L14 -23.4 L9.5 -21.8 Z" fill="#E84A5F" />
          </g>

          {/* os chinelos */}
          <g transform={`translate(${xCh} ${sCh + 1.6})`}>
            <ellipse cx={-4} cy={0} rx={5.2} ry={1.8} fill="#2F8FD8" />
            <path d="M-6 -.6 Q-4 -3.4 -2 -.6" stroke="#FFFFFF" strokeWidth={0.9} fill="none" />
            <ellipse cx={5} cy={-0.4} rx={5.2} ry={1.8} fill="#2F8FD8" transform="rotate(-10 5 -.4)" />
            <path d="M3 -1 Q5 -3.8 7 -1.2" stroke="#FFFFFF" strokeWidth={0.9} fill="none" />
          </g>

          {/* a sombra do guarda-sol, a cadeira embaixo e o guarda-sol */}
          <ellipse data-sombra={xU} cx={xU + 6} cy={sU + 2} rx={36} ry={3.2} fill="#000" opacity={0.12} />
          {/* a cadeira de praia, de lado, virada para o mar */}
          <g transform={`translate(${xC} ${areia(xC) + 1})`}>
            {/* as pernas em X e o braço, de madeira */}
            <path d="M-11 0 L5 -12 M9 0 L-5 -10" stroke="#9A6634" strokeWidth={1.4} strokeLinecap="round" />
            <path d="M-8 -11.5 H7" stroke="#B07A43" strokeWidth={1.2} strokeLinecap="round" />
            {/* o pano listrado: o assento que cede e o encosto deitado para trás */}
            <path d="M-10 -9 Q-1 -4.6 6.4 -8.4 L13 -22" stroke="#2F8FD8" strokeWidth={3.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            <path d="M-10 -9 Q-1 -4.6 6.4 -8.4 L13 -22" stroke="#FFFFFF" strokeWidth={3.2} fill="none" strokeLinejoin="round" strokeDasharray="1.8 2.4" />
            {/* o encosto de madeira por trás do pano */}
            <path d="M7.6 -6 L14.6 -23" stroke="#8A5A2E" strokeWidth={1.1} strokeLinecap="round" />
            {/* a toalha jogada no encosto */}
            <path d="M10.2 -18.6 L13.6 -17 L11.6 -11.4 L9 -12.6 Z" fill="#FFC14D" />
            <path d="M9.6 -15.4 L12.6 -14" stroke="#FF8A4C" strokeWidth={0.7} />
          </g>
          {/* a água de coco, com o canudinho */}
          <g transform={`translate(${xK} ${sK + 1})`}>
            <ellipse data-sombra={xK} cx={0} cy={0.6} rx={7} ry={1.4} fill="#000" opacity={0.12} />
            <ellipse cx={0} cy={-6} rx={6.4} ry={6.2} fill={`url(#${id}-coco)`} />
            <ellipse cx={0.4} cy={-11.2} rx={3.4} ry={1.4} fill="#EEF7CF" stroke="#B9D98F" strokeWidth={0.5} />
            <path d="M1 -11.4 L4.6 -21 L8.6 -22.4" stroke="#FF5FA2" strokeWidth={1.2} fill="none" strokeLinecap="round" />
            <path d="M1.6 -13.2 L2.3 -15.1 M3 -17 L3.7 -18.9 M5.6 -21.4 L7.4 -22" stroke="#FFFFFF" strokeWidth={1.2} />
            <path d="M-3.6 -9.4 Q-4.8 -6 -3.2 -2.6" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          </g>
          {/* o guarda-sol: o cabo fincado e a cúpula listrada */}
          <g transform={`translate(${xU} ${sU + 1}) rotate(-6)`}>
            <path d="M0 0 V-57" stroke="#F6EFE3" strokeWidth={1.6} />
            <path d="M0 0 V-57" stroke="#8D9BB8" strokeWidth={0.6} />
            {/* a cúpula: o pano branco e os gomos vermelhos saindo da ponta (recortados na cúpula) */}
            <g clipPath={`url(#${id}-cupula)`}>
              <rect x={-34} y={-60} width={68} height={26} fill="#FFF6E8" />
              {[0, 1, 2].map(k => { const x = -32 + k * 21.33; return <path key={k} d={`M0 -60 L${f(x)} -34 L${f(x + 10.67)} -34 Z`} fill="#E84A5F" />; })}
              {/* a sombra do lado de baixo da cúpula */}
              <path d="M-34 -38 Q0 -44 34 -38 V-34 H-34 Z" fill="#7A1F30" opacity={0.18} />
            </g>
            <path d="M-32 -38 Q-30 -56 0 -58 Q30 -56 32 -38" fill="none" stroke="#C23A4E" strokeWidth={0.6} opacity={0.45} />
            <circle cx={0} cy={-58.4} r={1.5} fill="#F2C14E" />
          </g>
        </>
      )}
    </svg>
  );
});

/*
 * O coqueiro (refeito 01/12/2026, Cleber: «dá uma melhorada nesse coqueiro»):
 * como nos guias de desenho de palmeira, o tronco é feito de gomos empilhados,
 * cada um com o anel (a cicatriz da folha) saltado na borda de cima, e as
 * folhas são pinadas — uma nervura em arco com os folíolos serrilhados dos
 * dois lados, o de cima mais claro e o de baixo mais escuro (a dobra da folha).
 */

/** Do pé do tronco até onde a copa prende. */
const TOPO_DO_TRONCO = { dx: -22, dy: -57 };

type P = { x: number; y: number };
const bez3 = (a: P, b: P, c: P, d: P, t: number): P => {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
  };
};

/** O tronco: gomos de baixo para cima, desenhados de cima para baixo (o anel de baixo cobre o pé do de cima). */
function TroncoDoCoqueiro({ x, y }: { x: number; y: number }) {
  const A = { x, y }, B = { x: x + 2, y: y - 22 }, C = { x: x - 6, y: y - 44 };
  const D = { x: x + TOPO_DO_TRONCO.dx, y: y + TOPO_DO_TRONCO.dy };
  const N = 10;
  const gomos: ReactElement[] = [];
  for (let i = N - 1; i >= 0; i--) {
    const t0 = i / N, t1 = (i + 1) / N;
    const p0 = bez3(A, B, C, D, t0), p1 = bez3(A, B, C, D, t1);
    const tx = p1.x - p0.x, ty = p1.y - p0.y, len = Math.hypot(tx, ty);
    const nx = -ty / len, ny = tx / len;
    const w0 = (6.8 - 3 * t0) / 2, w1 = ((6.8 - 3 * t1) / 2) * 1.16;
    // a borda de cima, em arco (o anel saltado)
    const ux = tx / len, uy = ty / len;
    const topo = `L${f(p1.x - nx * w1)} ${f(p1.y - ny * w1)} Q${f(p1.x + ux * 1.6)} ${f(p1.y + uy * 1.6)} ${f(p1.x + nx * w1)} ${f(p1.y + ny * w1)}`;
    gomos.push(
      <g key={i}>
        <path d={`M${f(p0.x + nx * w0)} ${f(p0.y + ny * w0)} L${f(p0.x - nx * w0)} ${f(p0.y - ny * w0)} ${topo} Z`} fill={i % 2 ? '#9C6634' : '#A9733D'} />
        {/* a luz do sol do lado do mar, e o anel */}
        <path d={`M${f(p0.x - nx * w0 * 0.55)} ${f(p0.y - ny * w0 * 0.55)} L${f(p1.x - nx * w1 * 0.5)} ${f(p1.y - ny * w1 * 0.5)}`} stroke="#D6A266" strokeWidth={0.9} strokeLinecap="round" opacity={0.75} />
        <path d={`M${f(p1.x - nx * w1)} ${f(p1.y - ny * w1)} Q${f(p1.x + ux * 1.6)} ${f(p1.y + uy * 1.6)} ${f(p1.x + nx * w1)} ${f(p1.y + ny * w1)}`} stroke="#5E3A18" strokeWidth={0.75} fill="none" opacity={0.7} />
      </g>,
    );
  }
  return <g>{gomos}</g>;
}

/** Uma folha pinada: ângulo (graus, 0 = direita), comprimento, quanto a ponta cai. */
function folha(graus: number, L: number, cai: number, fundo: boolean) {
  const a = (graus * Math.PI) / 180;
  const S = { x: 0, y: 0 };
  const E = { x: Math.cos(a) * L, y: Math.sin(a) * L + cai };
  const Q = { x: Math.cos(a) * L * 0.5, y: Math.sin(a) * L * 0.5 - L * 0.22 };
  const em = (t: number): P => ({ x: (1 - t) * (1 - t) * S.x + 2 * (1 - t) * t * Q.x + t * t * E.x, y: (1 - t) * (1 - t) * S.y + 2 * (1 - t) * t * Q.y + t * t * E.y });
  const normal = (t: number): P => {
    const tx = 2 * (1 - t) * (Q.x - S.x) + 2 * t * (E.x - Q.x), ty = 2 * (1 - t) * (Q.y - S.y) + 2 * t * (E.y - Q.y);
    const l = Math.hypot(tx, ty) || 1;
    return { x: -ty / l, y: tx / l };
  };
  const W = 6.4 * (L / 30);
  const largura = (t: number) => W * Math.max(0.25, 1 - Math.pow((t - 0.42) / 0.62, 2));
  const n = 12;
  const lado = (s: 1 | -1) => {
    let d = `M${f(em(0.05).x)} ${f(em(0.05).y)}`;
    for (let i = 0; i < n; i++) {
      const t = 0.08 + (0.9 * i) / (n - 1);
      const b = em(t), ponta = em(Math.min(1, t + 0.08)), nn = normal(t);
      const w = largura(t);
      d += ` L${f(b.x)} ${f(b.y)} L${f(ponta.x + nn.x * w * s)} ${f(ponta.y + nn.y * w * s + 0.8 * t)}`;
    }
    d += ` L${f(E.x)} ${f(E.y)}`;
    // volta pela nervura
    for (let t = 0.95; t > 0.05; t -= 0.15) d += ` L${f(em(t).x)} ${f(em(t).y)}`;
    return d + ' Z';
  };
  // o lado de cima (normal para cima) é o claro
  const cimaE = normal(0.5).y < 0 ? 1 : -1;
  const claro = fundo ? '#2E8040' : '#4DB45B', escuro = fundo ? '#22612F' : '#338A42';
  return (
    <g key={`${graus}-${L}`}>
      <path d={lado(cimaE === 1 ? -1 : 1)} fill={escuro} />
      <path d={lado(cimaE === 1 ? 1 : -1)} fill={claro} />
      <path d={`M0 0 Q${f(Q.x)} ${f(Q.y)} ${f(E.x)} ${f(E.y)}`} stroke={fundo ? '#1D5228' : '#8ACD62'} strokeWidth={0.8} fill="none" strokeLinecap="round" />
    </g>
  );
}

/** As folhas de trás (escuras) e as da frente, em volta do topo do tronco. */
const FOLHAS_DE_TRAS: [number, number, number][] = [[-162, 28, 9], [-18, 28, 9], [-104, 20, 3], [-74, 22, 5]];
const FOLHAS_DA_FRENTE: [number, number, number][] = [[174, 34, 16], [6, 34, 16], [-138, 30, 11], [-42, 30, 11], [148, 24, 15], [34, 24, 15]];

/** A copa do coqueiro, com os cocos: uma caixa própria, que balança. */
function CopaDoCoqueiro({ x, y }: { x: number; y: number }) {
  return (
    <div className="pr-copa" style={{ left: x - 42, top: y - 24 }}>
      <svg width={84} height={52} viewBox="-42 -24 84 52">
        <defs>
          <radialGradient id="pr-coco-marrom" cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor="#A87A45" /><stop offset=".55" stopColor="#6E4A22" /><stop offset="1" stopColor="#4A3015" />
          </radialGradient>
        </defs>
        {FOLHAS_DE_TRAS.map(([g, l, c]) => folha(g, l, c, true))}
        {/* os cocos, no meio das folhas */}
        {[[-2.8, 3.2], [2.8, 3.6], [0, 1.2]].map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={2.9} fill="url(#pr-coco-marrom)" />
            <circle cx={cx - 0.9} cy={cy - 1} r={0.7} fill="#FFFFFF" opacity={0.35} />
          </g>
        ))}
        {FOLHAS_DA_FRENTE.map(([g, l, c]) => folha(g, l, c, false))}
      </svg>
    </div>
  );
}

/** O barquinho à vela, balançando no mar. */
function Barquinho({ x, y }: { x: number; y: number }) {
  return (
    <div className="pr-barco" style={{ left: x - 9, top: y - 15 }}>
      <svg width={18} height={17} viewBox="0 0 18 17">
        <path d="M9 1 V12" stroke="#5E3A18" strokeWidth={0.8} />
        <path d="M9.6 1.6 L16 11 H9.6 Z" fill="#FFFFFF" />
        <path d="M8.4 3 L3.4 11 H8.4 Z" fill="#FFD23F" />
        <path d="M2 12 H16 L13.6 15.4 H4.4 Z" fill="#E84A5F" />
      </svg>
    </div>
  );
}

/** O siri: sai da toca, anda de lado na areia e volta. */
function Siri({ x, y }: { x: number; y: number }) {
  return (
    <div className="pr-siri" style={{ left: x - 6, top: y - 7 }}>
      <svg width={12} height={8} viewBox="0 0 12 8">
        <path d="M1 2 L2.6 4 M11 2 L9.4 4" stroke="#E2572E" strokeWidth={0.9} strokeLinecap="round" />
        <circle cx={1} cy={1.6} r={1.2} fill="#F06A3C" />
        <circle cx={11} cy={1.6} r={1.2} fill="#F06A3C" />
        <ellipse cx={6} cy={5} rx={3.8} ry={2.6} fill="#F06A3C" />
        <path d="M2.6 6 L1 7.6 M3.4 6.6 L2.6 8 M9.4 6 L11 7.6 M8.6 6.6 L9.4 8" stroke="#E2572E" strokeWidth={0.7} />
        <circle cx={4.8} cy={3} r={0.7} fill="#141B33" /><circle cx={7.2} cy={3} r={0.7} fill="#141B33" />
      </svg>
    </div>
  );
}

/** Vai dentro de um card `relative` com `rounded-xl` (no lugar da neve). */
export function PraiaDoRecorte() {
  const leve = useModoLeve();
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  const id = useId().replace(/:/g, '');
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setLargura(Math.round(el.clientWidth));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const g = useMemo(() => (largura > 0 ? geometria(largura) : null), [largura]);
  const objetos = largura >= LARGURA_MINIMA;

  /*
   * O pôr do sol (Cleber, 01/12/2026): o sol solto da saudação, largado em
   * cima do mar, afunda nele (`SolDaSaudacao.tsx`). A praia conta pelo canal
   * onde fica o mar, e o sol avisa quando ela entardece: o céu fica laranja,
   * o reflexo do sol corre na água, sobe um vapor e o barquinho vira silhueta.
   * `tarde`: onde o sol afundou (em px da praia), ou `null` de dia.
   */
  const [tarde, setTarde] = useState<number | null>(null);
  const geo = useRef(g);
  geo.current = g;
  useEffect(() => registrarPraia({
    mar: () => {
      const el = caixa.current, gg = geo.current;
      if (!el || !gg) return null;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight) return null;
      return { esq: r.left, dir: r.left + gg.beira - 12, linha: r.top + gg.mar };
    },
    entardecer: x => {
      const el = caixa.current;
      setTarde(x === null || !el ? null : x - el.getBoundingClientRect().left);
    },
    // As sombras da areia seguem o sol solto (Cleber, 02/12/2026): mexe só no
    // `transform` das elipses marcadas com `data-sombra` (o x do objeto).
    luz: sol => {
      const el = caixa.current, gg = geo.current;
      if (!el || !gg) return;
      el.classList.toggle('com-sol', sol !== null);
      const r = el.getBoundingClientRect();
      for (const e of el.querySelectorAll<SVGElement>('[data-sombra]')) {
        if (!sol) { e.style.transform = ''; e.style.opacity = ''; continue; }
        const x = Number(e.dataset.sombra);
        const s = sombraNaAreia(r.left + x, r.top + gg.areia(x), sol.x, sol.y);
        e.style.transform = `translateX(${s.desvio.toFixed(1)}px) scaleX(${s.estica.toFixed(2)})`;
        e.style.opacity = s.opacidade < 1 ? '0.03' : '';
      }
    },
  }), []);

  return (
    <div ref={caixa} className={cn('pr-praia', leve && 'quieto', tarde !== null && 'entardecer')} aria-hidden="true">
      {/* o céu do fim de tarde, atrás de tudo (some de dia) */}
      <span className="pr-ceu" />
      {g && (
        <>
          <Cenario g={g} id={id} objetos={objetos} />
          {/* as ondas: duas faixas de crista correndo sobre o mar, recortadas na beira */}
          <div className="pr-ondas" style={{ width: g.beira + 6, top: g.mar - 4 }}>
            <i className="a" /><i className="b" />
          </div>
          {/* a espuma na beira, indo e voltando */}
          <span className="pr-espuma" style={{ left: g.beira - 30, top: g.mar + 1 }} />
          {/* o brilho do sol na água */}
          {[0.2, 0.47, 0.7, 0.88].map((t, i) => (
            <span key={i} className="pr-brilho" style={{ left: f(g.beira * t), top: f(g.mar + 2 + (i % 2) * 3), '--d': `${-i * 1.3}s` } as CSSProperties} />
          ))}
          {objetos && (
            <>
              <Barquinho x={g.beira * 0.42} y={g.mar + 2} />
              <CopaDoCoqueiro x={g.beira + 58 + TOPO_DO_TRONCO.dx} y={g.areia(g.beira + 58) + 1 + TOPO_DO_TRONCO.dy} />
              <Siri x={g.beira + 150} y={g.areia(g.beira + 150) + 1} />
            </>
          )}
          {/* o reflexo do sol se pondo, correndo na água, e o vapor subindo de onde ele afundou */}
          {tarde !== null && (
            <>
              <span className="pr-reflexo" style={{ left: tarde - 26, top: g.mar + 1 }}>
                <i /><i /><i /><i />
              </span>
              <span className="pr-vapor" style={{ left: tarde - 14, top: g.mar - 10 }}>
                <i /><i /><i />
              </span>
            </>
          )}
        </>
      )}
    </div>
  );
}
