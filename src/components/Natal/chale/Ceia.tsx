/**
 * A ceia da virada no chalé (Cleber, 30/11/2026): «o pessoal todo mundo
 * junto, com presentes, como se tivessem se reunido para o Natal».
 *
 * Em dezembro (`virada/fase.ts`) o chalé troca a poltrona e a mesinha pela
 * MESA DA CEIA, e quem passou novembro aprontando senta junto: o Grinch (de
 * bem, sem invadir mais nada), o Papai Noel no meio (`Convidados.tsx`) e o urso
 * do iglu, de chapéu de festa. Na mesa, o chester, o panetone, as doze uvas da virada, o
 * espumante e as velas. De tempos em tempos o Grinch e o urso brindam. O boneco
 * de neve espia pela janela, os presentes ao pé da árvore estão abertos, a
 * faixa «FELIZ 2027» pende sobre a janela e a TV conta o tempo para 2027.
 *
 * Mesma regra do chalé (`pecas.tsx`, `chale.css`): o que não mexe é um desenho
 * só; o que mexe é uma caixa própria, animada só por `transform`/`opacity`.
 * Coordenadas do quadro (600 × 176, o chão em 176).
 */
import { memo, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { relogioNatal } from '../musica';
import { MEIA_NOITE_2027 } from '../virada/fase';
import { faltaPara2027 } from '../virada/contagem';
import { Cx, D } from './pecas';
import { OURO, VERMELHO } from './medidas';
import { CabecaDoGrinch } from './grinch/Grinch';
import { PapaiNoelNaCeia } from './Convidados';

const AZUL_NOITE = '#1B2440';
const TRACO = '#2A2320';

// ── A faixa «FELIZ 2027» ────────────────────────────────────────────────────

const LETRAS = ['F', 'E', 'L', 'I', 'Z', '', '2', '0', '2', '7'];
const CORES_FAIXA = [OURO, AZUL_NOITE, VERMELHO, OURO, AZUL_NOITE, null, VERMELHO, OURO, AZUL_NOITE, VERMELHO];

/** As bandeirinhas sobre a janela, num cordão que balança de leve. */
export const FaixaFeliz = memo(function FaixaFeliz() {
  const x0 = 14, x1 = 172, n = LETRAS.length, passo = (x1 - x0) / n;
  const yDo = (x: number) => 2 + 7 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI);
  return (
    <D x={8} y={-2} w={172} h={30} o={[93, -2]} className="ce-faixa">
      <path d={`M${x0 - 4} 1 Q${(x0 + x1) / 2} 16 ${x1 + 4} 1`} stroke="#8A6A3A" strokeWidth={0.9} fill="none" />
      {LETRAS.map((l, i) => {
        const cor = CORES_FAIXA[i];
        if (!cor) return null;
        const cx = x0 + passo * (i + 0.5), y = yDo(cx);
        const claro = cor === OURO;
        return (
          <g key={i} transform={`rotate(${(i - n / 2) * 1.6} ${cx} ${y})`}>
            <path d={`M${cx - 7} ${y} H${cx + 7} L${cx} ${y + 17} Z`} fill={cor} />
            <path d={`M${cx - 7} ${y} H${cx + 7} L${cx + 5.6} ${y + 2.4} H${cx - 5.6} Z`} fill="#FFFFFF" opacity={0.25} />
            <text x={cx} y={y + 8.6} textAnchor="middle" fontSize={8.4} fontWeight={900} fill={claro ? AZUL_NOITE : '#FFF6DA'} fontFamily="system-ui, sans-serif">{l}</text>
          </g>
        );
      })}
    </D>
  );
});

// ── O boneco de neve na janela ──────────────────────────────────────────────

/** Vai dentro do vidro (`Janela`, no lugar do Grinch espiando): sobe, olha a festa, desce. */
export function BonecoNaJanela() {
  return (
    <Cx x={112} y={24} w={44} h={44} o={[134, 68]} className="ce-boneco-janela">
      <D x={112} y={24} w={44} h={44}>
        {/* o cachecol e a cabeça */}
        <circle cx={134} cy={52} r={11.4} fill="#FFFFFF" />
        <circle cx={130.6} cy={48.6} r={5} fill="#FFFFFF" opacity={0.7} />
        <path d="M123.6 56 Q134 63.4 144.4 56 L145 61 Q134 67 123 61 Z" fill={VERMELHO} />
        <path d="M126 58.6 L127 62.4 M130 59.8 L130.6 63.6 M134 60.2 V64 M138 59.8 L137.4 63.6 M142 58.6 L141 62.4" stroke="#FFFFFF" strokeWidth={0.8} opacity={0.6} />
        {/* olhos de carvão, nariz de cenoura e o sorriso */}
        <circle cx={130.4} cy={49.4} r={1.3} fill={TRACO} /><circle cx={137.4} cy={49.4} r={1.3} fill={TRACO} />
        <path d="M134 52 L141.6 53.6 L134 54.4 Z" fill="#F28C28" />
        {[[129.4, 56.2], [131.6, 57.4], [134, 57.8], [136.4, 57.4], [138.6, 56.2]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={0.75} fill={TRACO} />)}
        {/* o chapéu de festa */}
        <path d="M126.6 42.6 L134.8 25.6 L141.4 43.4 Z" fill="#8E5BD6" />
        <path d="M128.8 38 L139 39.4 M131 33 L137.6 34" stroke={OURO} strokeWidth={1.3} />
        <circle cx={134.8} cy={25.8} r={2} fill={OURO} />
        <ellipse cx={134} cy={43} rx={8.4} ry={1.6} fill="#6A3DA8" />
      </D>
    </Cx>
  );
}

// ── A mesa da ceia ──────────────────────────────────────────────────────────

/** Uma taça de espumante (o pé no ponto `x, y`). */
function Taca({ x, y, cheia = true }: { x: number; y: number; cheia?: boolean }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={3.2} ry={0.8} fill="#DDE6F2" />
      <path d={`M${x} ${y} V${y - 6}`} stroke="#DDE6F2" strokeWidth={0.9} />
      <path d={`M${x - 3.2} ${y - 15} L${x + 3.2} ${y - 15} L${x + 1.6} ${y - 6.4} Q${x} ${y - 5.6} ${x - 1.6} ${y - 6.4} Z`} fill="#EAF1FA" opacity={0.75} />
      {cheia && <path d={`M${x - 2.6} ${y - 12} L${x + 2.6} ${y - 12} L${x + 1.4} ${y - 6.8} Q${x} ${y - 6.2} ${x - 1.4} ${y - 6.8} Z`} fill="#F7D774" />}
      {cheia && <circle cx={x - 0.6} cy={y - 9} r={0.4} fill="#FFFFFF" />}
      <path d={`M${x - 2.2} ${y - 14.4} V${y - 8}`} stroke="#FFFFFF" strokeWidth={0.5} opacity={0.7} />
    </g>
  );
}

/** A vela no castiçal; a chama é uma caixa à parte (`Chama`). */
function Castical({ x }: { x: number }) {
  return (
    <g>
      <ellipse cx={x} cy={135} rx={4.4} ry={1.1} fill="#B8862B" />
      <path d={`M${x - 1.2} 135 V129 H${x + 1.2} V135 Z`} fill={OURO} />
      <ellipse cx={x} cy={129} rx={3} ry={0.9} fill="#E2B04A" />
      <rect x={x - 1.6} y={117} width={3.2} height={12} rx={0.8} fill="#F6EFE3" />
      <rect x={x - 1.6} y={117} width={1} height={12} fill="#FFFFFF" opacity={0.7} />
      <path d={`M${x} 117 V115.4`} stroke={TRACO} strokeWidth={0.6} />
    </g>
  );
}

function Chama({ x, i }: { x: number; i: number }) {
  return (
    <D x={x - 3} y={106} w={6} h={10} o={[x, 115.6]} className="ce-chama" style={{ animationDelay: `${-i * 0.37}s` }}>
      <path d={`M${x} 106.4 Q${x + 2.8} 111 ${x + 1.6} 114 Q${x} 116 ${x - 1.6} 114 Q${x - 2.8} 111 ${x} 106.4 Z`} fill="#FFB347" />
      <path d={`M${x} 109.4 Q${x + 1.4} 112 ${x + 0.8} 113.8 Q${x} 114.8 ${x - 0.8} 113.8 Q${x - 1.4} 112 ${x} 109.4 Z`} fill="#FFF3B0" />
    </D>
  );
}

/** O tampo, a toalha com barrado e o que está em cima: desenhado uma vez. */
const Mesa = memo(function Mesa() {
  return (
    <D x={14} y={96} w={186} h={82}>
      <defs>
        <linearGradient id="ce-toalha" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBF6EC" /><stop offset="1" stopColor="#E9DFCC" />
        </linearGradient>
        <linearGradient id="ce-assado" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9883C" /><stop offset="1" stopColor="#9A4E1C" />
        </linearGradient>
        <radialGradient id="ce-uva" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#B07AD8" /><stop offset="1" stopColor="#5B2A86" />
        </radialGradient>
      </defs>
      <ellipse cx={107} cy={175.4} rx={86} ry={2.6} fill="url(#nt-ch-contato)" />
      {/* os pés */}
      <path d="M32 156 L30 176 M182 156 L184 176" stroke="url(#nt-ch-madeira-h)" strokeWidth={3.4} strokeLinecap="round" />
      {/* a toalha: o tampo, a queda com o barrado vermelho e dourado */}
      <rect x={22} y={133} width={170} height={5} rx={2} fill="#FFFFFF" />
      <path d="M22 136 H192 V156 Q187.75 160 183.5 156 Q179.25 160 175 156 Q170.75 160 166.5 156 Q162.25 160 158 156 Q153.75 160 149.5 156 Q145.25 160 141 156 Q136.75 160 132.5 156 Q128.25 160 124 156 Q119.75 160 115.5 156 Q111.25 160 107 156 Q102.75 160 98.5 156 Q94.25 160 90 156 Q85.75 160 81.5 156 Q77.25 160 73 156 Q68.75 160 64.5 156 Q60.25 160 56 156 Q51.75 160 47.5 156 Q43.25 160 39 156 Q34.75 160 30.5 156 Q26.25 160 22 156 Z" fill="url(#ce-toalha)" />
      <path d="M22 149 H192 V152 H22 Z" fill={VERMELHO} />
      <path d="M22 147.6 H192" stroke={OURO} strokeWidth={0.9} />
      <path d="M22 153.4 H192" stroke={OURO} strokeWidth={0.9} />
      {[40, 74, 107, 140, 174].map(x => (
        <path key={x} d={`M${x} 140.6 l1.2 2.4 l2.6 .2 l-2 1.7 l.7 2.5 l-2.5 -1.4 l-2.5 1.4 l.7 -2.5 l-2 -1.7 l2.6 -.2 Z`} fill={OURO} opacity={0.75} />
      ))}
      {/* o panetone */}
      <rect x={64} y={124} width={18} height={10} rx={1.4} fill="#2D5B8C" />
      <path d="M64 127 H82 M64 131 H82" stroke={OURO} strokeWidth={0.8} />
      <path d="M63.4 124.6 Q63 116 73 115.6 Q83 116 82.6 124.6 Z" fill="#C67A2E" />
      <path d="M66 121 Q69 117.6 73 117.4" stroke="#E7A75A" strokeWidth={1.1} fill="none" strokeLinecap="round" />
      {[[68, 120.6], [75, 119], [78.6, 122], [71.6, 122.6]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={0.7} fill="#7A2A18" />)}
      {/* o chester na travessa */}
      <ellipse cx={107} cy={133.4} rx={15} ry={2.6} fill="#E9EEF5" />
      <ellipse cx={107} cy={132.8} rx={12.6} ry={1.8} fill="#FFFFFF" />
      <ellipse cx={107} cy={127} rx={10} ry={6.4} fill="url(#ce-assado)" />
      <ellipse cx={104.6} cy={124.6} rx={4.6} ry={2.2} fill="#F0A85A" opacity={0.6} />
      <path d="M97.4 128 Q93 125.6 92.6 122.4 M116.6 128 Q121 125.6 121.4 122.4" stroke="#A85A24" strokeWidth={3} strokeLinecap="round" fill="none" />
      <path d="M91.6 121.6 l-1 -1.4 M92.6 121 l-.4 -1.6 M122.4 121.6 l1 -1.4 M121.4 121 l.4 -1.6" stroke="#FFFFFF" strokeWidth={0.9} strokeLinecap="round" />
      {[96, 100, 114, 118].map(x => <circle key={x} cx={x} cy={131.4} r={1.4} fill={x < 107 ? '#3F9A5B' : VERMELHO} />)}
      {/* as doze uvas da virada, na tigela */}
      <path d="M130 128 Q130 134 137 134 Q144 134 144 128 Z" fill="#DDE6F2" opacity={0.85} />
      {[[133, 126.6], [136.4, 126.2], [139.8, 126.6], [134.6, 123.6], [138.2, 123.4], [136.4, 120.8], [131.6, 128.4], [141.4, 128.2]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={1.9} fill="url(#ce-uva)" />
      ))}
      <path d="M136.4 119 Q137.6 116.6 139.6 116.8" stroke="#5A7A2A" strokeWidth={0.7} fill="none" />
      {/* o espumante */}
      <path d="M160 134 V122 Q160 117.6 162.4 116.4 V111 H165.6 V116.4 Q168 117.6 168 122 V134 Z" fill="#1F5E3C" />
      <rect x={162} y={109} width={4} height={4.6} rx={0.6} fill={OURO} />
      <rect x={160.6} y={124} width={6.8} height={6} rx={0.8} fill="#F6EFE3" />
      <text x={164} y={128.6} textAnchor="middle" fontSize={3.2} fontWeight={900} fill={VERMELHO} fontFamily="system-ui, sans-serif">27</text>
      <path d="M161.4 120 V132" stroke="#FFFFFF" strokeWidth={0.7} opacity={0.35} />
      {/* as taças na mesa */}
      <Taca x={88} y={135} />
      <Taca x={150} y={135} />
      <Castical x={44} />
      <Castical x={178} />
    </D>
  );
});

/** O Grinch à mesa, de bem: o corpo, a cabeça (que ri) e o braço com a taça (que brinda). */
function GrinchNaCeia() {
  return (
    <>
      {/* o corpo: o casaco vermelho com a barra branca, atrás da mesa */}
      <D x={40} y={106} w={44} h={32}>
        <path d="M44 138 Q44 116 62 112 Q80 116 80 138 Z" fill="url(#gr-casaco)" stroke={TRACO} strokeWidth={1} />
        <path d="M58 113 V138" stroke="#FFFFFF" strokeWidth={3} />
        <circle cx={58} cy={124} r={0.9} fill={TRACO} /><circle cx={58} cy={130} r={0.9} fill={TRACO} />
        {/* o braço que fica: a mão na mesa */}
        <path d="M46 126 Q44 132 50 134" stroke="#B02228" strokeWidth={4.4} strokeLinecap="round" fill="none" />
        <circle cx={51} cy={134} r={2.2} fill="#96C637" stroke={TRACO} strokeWidth={0.6} />
      </D>
      <Cx x={36} y={62} w={52} h={54} o={[60, 112]} className="ce-ri">
        <D x={36} y={62} w={52} h={54} className="ce-grinch">
          <g transform="translate(60 112) scale(.92)"><CabecaDoGrinch /></g>
        </D>
      </Cx>
      {/* o braço do brinde: gira no ombro e leva a taça ao meio da mesa */}
      <D x={64} y={98} w={30} h={26} o={[70, 118]} className="ce-brinde">
        <path d="M70 118 Q78 116 82 108" stroke="#B02228" strokeWidth={4.4} strokeLinecap="round" fill="none" />
        <circle cx={82.4} cy={107.4} r={2.4} fill="#96C637" stroke={TRACO} strokeWidth={0.6} />
        <Taca x={83} y={113} />
      </D>
    </>
  );
}

/** O urso do iglu à mesa, de chapéu de festa e cachecol: brinda com o Grinch. */
function UrsoNaCeia() {
  return (
    <>
      <D x={128} y={92} w={52} h={46}>
        <defs>
          <radialGradient id="ce-urso" cx=".35" cy=".3" r=".85">
            <stop offset="0" stopColor="#FFFFFF" /><stop offset=".65" stopColor="#F3F1EC" /><stop offset="1" stopColor="#D5DDE6" />
          </radialGradient>
        </defs>
        {/* o corpo */}
        <path d="M134 138 Q133 116 154 112 Q175 116 174 138 Z" fill="url(#ce-urso)" />
        {/* o cachecol */}
        <path d="M141 115.6 Q154 121 167 115.6 L168 120 Q154 126 140 120 Z" fill={VERMELHO} />
        <path d="M160 119 L162 132 L167.4 131 L164.6 118.4 Z" fill="#BC2E30" />
        <path d="M161 124 H165.6 M161.6 128 H166.4" stroke="#FFFFFF" strokeWidth={0.8} opacity={0.7} />
        {/* o braço que fica, na mesa */}
        <path d="M170 124 Q174 131 168 134" stroke="#EEF0F2" strokeWidth={6} strokeLinecap="round" fill="none" />
      </D>
      <Cx x={136} y={68} w={38} h={48} o={[154, 114]} className="ce-ri b">
        <D x={136} y={68} w={38} h={48}>
          {/* as orelhas, a cabeça, o focinho */}
          <circle cx={143.6} cy={93} r={4.4} fill="url(#ce-urso)" /><circle cx={164.4} cy={93} r={4.4} fill="url(#ce-urso)" />
          <circle cx={143.6} cy={93} r={2.2} fill="#E7C9CF" /><circle cx={164.4} cy={93} r={2.2} fill="#E7C9CF" />
          <circle cx={154} cy={102} r={12.4} fill="url(#ce-urso)" />
          <ellipse cx={154} cy={107.4} rx={6} ry={4.4} fill="#FFFFFF" />
          <ellipse cx={154} cy={105} rx={2.4} ry={1.7} fill={TRACO} />
          <path d="M154 106.6 V108.4 M151.6 109 Q154 111.4 156.4 109" stroke={TRACO} strokeWidth={0.8} fill="none" strokeLinecap="round" />
          <path d="M147.6 100.4 q1.4 -1.6 2.8 0 M157.6 100.4 q1.4 -1.6 2.8 0" stroke={TRACO} strokeWidth={1} fill="none" strokeLinecap="round" />
          <circle cx={146.4} cy={104.4} r={1.6} fill="#F4A9B4" opacity={0.6} /><circle cx={161.6} cy={104.4} r={1.6} fill="#F4A9B4" opacity={0.6} />
          {/* o chapéu de festa, inclinado */}
          <g transform="rotate(12 156 90)">
            <path d="M147.6 91.4 L156.6 70.4 L164.2 92.4 Z" fill={OURO} />
            <path d="M150.4 85 L161.4 86.8 M152.8 79 L159.4 80.2" stroke={VERMELHO} strokeWidth={1.5} />
            <path d="M154.6 74.4 L158 75" stroke={VERMELHO} strokeWidth={1.2} />
            <ellipse cx={156} cy={92} rx={8.6} ry={1.8} fill="#B98A2C" />
          </g>
          <circle cx={160.6} cy={70.6} r={2.4} fill="#E0464B" />
        </D>
      </Cx>
      {/* o braço do brinde, espelhado com o do Grinch */}
      <D x={120} y={98} w={30} h={26} o={[140, 118]} className="ce-brinde b">
        <path d="M140 118 Q131 116 128 108" stroke="#EEF0F2" strokeWidth={5.4} strokeLinecap="round" fill="none" />
        <circle cx={127.6} cy={107.4} r={2.8} fill="#FFFFFF" />
        <Taca x={127} y={113} />
      </D>
    </>
  );
}

/** As faíscas do tim-tim, no meio da mesa, no auge do brinde. */
function TimTim() {
  return (
    <D x={96} y={84} w={22} h={18} className="ce-timtim">
      {[[101, 92, 2.6], [113, 90, 2.2], [107, 87, 3]].map(([x, y, r], i) => (
        <path key={i} d={`M${x} ${y - r} L${x + r * 0.25} ${y - r * 0.25} L${x + r} ${y} L${x + r * 0.25} ${y + r * 0.25} L${x} ${y + r} L${x - r * 0.25} ${y + r * 0.25} L${x - r} ${y} L${x - r * 0.25} ${y - r * 0.25} Z`} fill="#FFE07A" />
      ))}
      <path d="M100 98 L103 96 M114 97 L111 95.6" stroke="#FFE07A" strokeWidth={0.8} strokeLinecap="round" />
    </D>
  );
}

/** A mesa da ceia inteira: no lugar da poltrona e da mesinha. */
export function MesaDaCeia() {
  return (
    <>
      <GrinchNaCeia />
      <UrsoNaCeia />
      <PapaiNoelNaCeia />
      <Mesa />
      <Chama x={44} i={0} />
      <Chama x={178} i={1} />
      <TimTim />
    </>
  );
}

// ── O gato de chapéu ────────────────────────────────────────────────────────

/** O chapéu de festa na cabeça do gato que dorme no tapete (a cabeça dele não mexe). */
export const ChapeuDoGato = memo(function ChapeuDoGato() {
  return (
    <D x={210} y={140} w={16} h={18}>
      <g transform="rotate(-18 218 154)">
        <path d="M212.6 155 L218 141.4 L223 155.6 Z" fill="#3F9A5B" />
        <path d="M214.4 150.6 L221.4 151.4 M216 146.2 L220 146.8" stroke={OURO} strokeWidth={1.1} />
        <circle cx={218} cy={141.6} r={1.5} fill={VERMELHO} />
      </g>
    </D>
  );
});

// ── Os presentes abertos ────────────────────────────────────────────────────

/** Os presentes ao pé da árvore, já abertos: tampas no chão, papel de seda, laços soltos. */
export const PresentesAbertos = memo(function PresentesAbertos() {
  return (
    <>
      <D x={458} y={120} w={140} h={58}>
        <ellipse cx={480} cy={175.4} rx={18} ry={1.8} fill="url(#nt-ch-contato)" />
        <ellipse cx={568} cy={175.4} rx={22} ry={1.8} fill="url(#nt-ch-contato)" />
        {/* a caixa verde aberta, com o ursinho saindo do papel de seda */}
        <path d="M492 158 l6 -3.6 V172.4 l-6 3.6 Z" fill="#1F5E3C" />
        <rect x={466} y={158} width={26} height={18} rx={1.5} fill="#2F7D52" />
        <rect x={477.4} y={158} width={3.2} height={18} fill={VERMELHO} />
        <path d="M466 158 l6 -3.6 H498 l-6 3.6 Z" fill="#1A4D32" />
        <circle cx={481} cy={150.6} r={5.6} fill="#B9814C" />
        <circle cx={476.6} cy={146.4} r={2.2} fill="#B9814C" /><circle cx={485.4} cy={146.4} r={2.2} fill="#B9814C" />
        <ellipse cx={481} cy={152.4} rx={2.6} ry={1.9} fill="#E2C29A" />
        <circle cx={479} cy={149.6} r={0.7} fill={TRACO} /><circle cx={483} cy={149.6} r={0.7} fill={TRACO} />
        <circle cx={481} cy={151.6} r={0.7} fill={TRACO} />
        <path d="M468 158 Q470 151 474 155 Q475 149 479 156 M484 156 Q487 149 490 155 Q493 151 496 157" fill="#FFFFFF" stroke="#E6E1D6" strokeWidth={0.5} />
        {/* a tampa verde, encostada na caixa */}
        <g transform="rotate(-62 462 176)">
          <rect x={462} y={170} width={28} height={6} rx={1.2} fill="#2F7D52" />
          <rect x={474.4} y={170} width={3.2} height={6} fill={VERMELHO} />
        </g>
        {/* o laço solto e uma fita enrolada no chão */}
        <path d="M500 172 C496 166 492 170 499 173 Z M500 172 C504 166 508 170 501 173 Z" fill={VERMELHO} />
        <circle cx={500} cy={172.4} r={1.3} fill="#A92F35" />
        <path d="M506 175 q3 -5 6 0 q3 -5 6 0 q3 -5 6 0" stroke={OURO} strokeWidth={1.1} fill="none" />
        {/* papel de presente amassado */}
        <path d="M534 176 l3 -5 l5 2 l3 -4 l4 5 l-2 2 Z" fill={VERMELHO} />
        <path d="M537 171 l5 2 M542 173 l3 -4" stroke="#FFFFFF" strokeWidth={0.6} opacity={0.6} />
        {/* a caixa dourada (a do Gestão) aberta, com o papel de seda saindo */}
        <path d="M580 150 l6 -3.6 V172.4 l-6 3.6 Z" fill="#B98A2C" />
        <rect x={552} y={150} width={28} height={26} rx={1.5} fill="#E2B04A" className="nt-ch-presente-gestao frente" />
        <rect x={564.4} y={150} width={3.2} height={26} fill={VERMELHO} />
        <path d="M552 150 l6 -3.6 H586 l-6 3.6 Z" fill="#9C7424" />
        <path d="M554 150 Q557 140 562 146 Q564 138 569 146 Q572 139 576 147 Q579 143 582 149" fill="#FFFFFF" stroke="#E6E1D6" strokeWidth={0.5} />
        <path d="M563 143 l2 -6 l2 6 Z" fill="#9AD8FF" />
        {/* a tampa dourada no chão, virada */}
        <g transform="rotate(8 588 172)">
          <rect x={582} y={168} width={14} height={6} rx={1.2} fill="#E2B04A" className="nt-ch-presente-gestao tampa" />
          <rect x={587.4} y={168} width={3.2} height={6} fill={VERMELHO} />
        </g>
        {/* um presente ainda fechado, pequeno, atrás */}
        <rect x={538} y={160} width={12} height={10} rx={1} fill="#2D5B8C" />
        <rect x={543} y={160} width={2.4} height={10} fill={OURO} />
        <path d="M544.2 160 C541 156 538.6 158.4 543.6 160 Z M544.2 160 C547.4 156 549.8 158.4 544.8 160 Z" fill={OURO} />
      </D>
    </>
  );
});

// ── A TV: a contagem para 2027 ──────────────────────────────────────────────

/** Um relógio que anda de segundo em segundo (só no último dia) ou de minuto em minuto. */
function useAgoraDaContagem(): number {
  const [agora, setAgora] = useState(relogioNatal);
  useEffect(() => {
    const ultimoDia = MEIA_NOITE_2027 - relogioNatal() < 86_400_000;
    const id = window.setInterval(() => setAgora(relogioNatal()), ultimoDia ? 1000 : 30_000);
    return () => window.clearInterval(id);
  }, []);
  return agora;
}

/** A tela da TV na virada: os fogos atrás, «FALTAM», o número grande e «DIAS». HTML, para o texto sair nítido. */
export function TelaDaVirada({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const { grande, pequeno, virou } = faltaPara2027(useAgoraDaContagem());
  const relogio = grande.includes(':');
  return (
    <div className="ce-tv" style={{ left: x, top: y, width: w, height: h }}>
      <span className="ce-tv-fogo a" /><span className="ce-tv-fogo b" /><span className="ce-tv-fogo c" />
      <div className="ce-tv-texto">
        {!virou && <span className="ce-tv-pequeno">FALTAM</span>}
        <span className={cn('ce-tv-grande', relogio && 'relogio')}>{grande}</span>
        <span className="ce-tv-pequeno">{pequeno}{!virou && !relogio ? ' PARA 2027' : ''}</span>
      </div>
    </div>
  );
}
