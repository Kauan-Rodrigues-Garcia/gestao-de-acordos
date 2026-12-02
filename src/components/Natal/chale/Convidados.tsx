/**
 * Os convidados da ceia da virada (Cleber, 30/11/2026: «todo mundo,
 * literalmente todo mundo ali no chalé»). Além do Grinch e do urso à mesa
 * (`Ceia.tsx`):
 *
 *   - o PAPAI NOEL na cabeceira do meio, de caneca na mão, brindando junto;
 *   - o BONECO DE NEVE do Dashboard dentro da sala, perto da lareira — de
 *     calor, uma gota escorrendo e uma pocinha no chão;
 *   - o DUENDE no chão, abrindo presente ao pé da árvore;
 *   - as renas e o trenó (os mesmos do céu) moram em `TrenoNoChale.tsx`.
 *
 * Mesma regra do chalé: desenho parado numa peça, o que mexe numa caixa à
 * parte, só `transform`/`opacity`. Coordenadas do quadro (o chão em 176).
 */
import { Cx, D } from './pecas';
import { DesenhoBoneco } from '../BonecoDeNeve';
import { OURO, VERDE, VERMELHO } from './medidas';

const TRACO = '#2A2320';
const PELE = '#F6C9A6';

// ── O Papai Noel à mesa ─────────────────────────────────────────────────────

/** O Papai Noel no meio da mesa: o corpo atrás dela, a cabeça (que ri) e o braço com a caneca (que brinda). */
export function PapaiNoelNaCeia() {
  return (
    <>
      <D x={84} y={104} w={46} h={34}>
        {/* o casaco vermelho com a barra branca e o cinto */}
        <path d="M86 138 Q85 114 107 109 Q129 114 128 138 Z" fill="#D0323A" stroke={TRACO} strokeWidth={0.9} />
        <path d="M104 110 H110 V138 H104 Z" fill="#FFFFFF" />
        <rect x={86.6} y={128} width={40.8} height={4.4} fill="#2A2320" />
        <rect x={103.4} y={127.4} width={7.2} height={5.6} rx={1} fill="none" stroke={OURO} strokeWidth={1.2} />
        {/* o braço que fica, na mesa */}
        <path d="M124 120 Q128 129 121 133" stroke="#D0323A" strokeWidth={5} strokeLinecap="round" fill="none" />
        <circle cx={120.4} cy={133.4} r={2.4} fill="#FFFFFF" stroke={TRACO} strokeWidth={0.5} />
      </D>
      <Cx x={88} y={70} w={38} h={46} o={[107, 112]} className="ce-ri c">
        <D x={88} y={70} w={38} h={46}>
          {/* o rosto, as bochechas, os olhos rindo */}
          <circle cx={107} cy={97} r={9.6} fill={PELE} />
          <circle cx={101.6} cy={99.6} r={2.4} fill="#F29C9C" opacity={0.75} /><circle cx={112.4} cy={99.6} r={2.4} fill="#F29C9C" opacity={0.75} />
          <path d="M101.6 95.4 q1.6 -1.8 3.2 0 M109.2 95.4 q1.6 -1.8 3.2 0" stroke={TRACO} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          {/* a barba de nuvem e o bigode */}
          <path d="M97.4 99 Q96 110 100 114 Q103 118 107 116.6 Q111 118 114 114 Q118 110 116.6 99 Q112 104 107 103.4 Q102 104 97.4 99 Z" fill="#FFFFFF" stroke="#D8DEE6" strokeWidth={0.6} />
          <path d="M100.4 102.6 Q104 99.4 107 102 Q110 99.4 113.6 102.6 Q110 104.6 107 103.4 Q104 104.6 100.4 102.6 Z" fill="#F4F6F9" stroke="#D8DEE6" strokeWidth={0.5} />
          <circle cx={107} cy={99.6} r={1.9} fill="#E8968A" />
          <path d="M104.4 106.6 Q107 108.6 109.6 106.6" stroke="#A9474A" strokeWidth={0.9} fill="none" strokeLinecap="round" />
          {/* o gorro, caído para o lado, com o pompom */}
          <path d="M97 90.4 Q99 76 110 74.6 Q120 74 124 84 Q119 80.6 116 83 Q117 87 117 90.4 Z" fill="#D0323A" stroke={TRACO} strokeWidth={0.7} />
          <circle cx={124.2} cy={85} r={2.8} fill="#FFFFFF" stroke="#D8DEE6" strokeWidth={0.5} />
          <rect x={95.6} y={88.4} width={22.8} height={4.6} rx={2.3} fill="#FFFFFF" stroke="#D8DEE6" strokeWidth={0.5} />
        </D>
      </Cx>
      {/* o braço do brinde: a caneca de chocolate sobe junto com as taças */}
      <D x={82} y={96} w={30} h={30} o={[92, 120]} className="ce-brinde c">
        <path d="M91 120 Q88 112 92 104" stroke="#D0323A" strokeWidth={5} strokeLinecap="round" fill="none" />
        <circle cx={92.4} cy={103.4} r={2.4} fill="#FFFFFF" stroke={TRACO} strokeWidth={0.5} />
        <path d="M88 97 H96 L95.4 104.4 Q92 105.6 88.6 104.4 Z" fill="#2F7D52" />
        <path d="M95.6 98.6 Q98.6 99 98 101.6 Q97.4 103.2 95.2 102.8" stroke="#2F7D52" strokeWidth={1} fill="none" />
        <ellipse cx={92} cy={97.2} rx={4} ry={0.9} fill="#5A3420" />
        <path d="M88 99.4 H96" stroke="#FFFFFF" strokeWidth={0.7} />
      </D>
    </>
  );
}

// ── O boneco de neve na sala ────────────────────────────────────────────────

/**
 * O boneco de neve entre a mesa e a lareira: o MESMO desenho do Dashboard
 * (`DesenhoBoneco`, respirando), e, de calor, a gota escorrendo e a pocinha.
 */
export function BonecoNaSala() {
  const x = 211;
  return (
    <>
      <D x={x - 18} y={172} w={36} h={6} o={[x, 175]} className="cv-poca">
        <ellipse cx={x} cy={175} rx={17} ry={1.8} fill="#BFE0F5" opacity={0.85} />
        <ellipse cx={x - 5} cy={174.6} rx={5} ry={0.6} fill="#FFFFFF" opacity={0.8} />
      </D>
      {/* 72 × 76 do desenho, escalado para a sala; o pé no chão. */}
      <div className="cv-boneco-dash dir" style={{ left: x - 28, top: 176 - 58 }}>
        <div className="bn-fole"><DesenhoBoneco /></div>
      </div>
      <D x={x + 6} y={124} w={6} h={16} className="cv-gota">
        <path d={`M${x + 9} 126 Q${x + 11} 129.6 ${x + 9} 130.6 Q${x + 7} 129.6 ${x + 9} 126 Z`} fill="#9AD0F5" />
      </D>
    </>
  );
}

// ── O duende abrindo presente ───────────────────────────────────────────────

/** O duende sentado ao pé da árvore, levantando o presente que acabou de abrir. */
export function DuendeNoChao() {
  const x = 518;
  return (
    <Cx x={x - 14} y={136} w={30} h={42} o={[x, 176]} className="cv-duende">
      <D x={x - 14} y={136} w={30} h={42}>
        <ellipse cx={x} cy={175.4} rx={11} ry={1.6} fill="url(#nt-ch-contato)" />
        {/* as pernas esticadas, listradas, e os sapatos de bico */}
        <path d={`M${x - 4} 170 H${x - 12} M${x + 3} 171 H${x + 10}`} stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
        <path d={`M${x - 4} 170 H${x - 12} M${x + 3} 171 H${x + 10}`} stroke={VERMELHO} strokeWidth={2.6} strokeDasharray="1.3 1.3" />
        <path d={`M${x - 12} 168 q-3 0 -2.6 2.6 l2 .6 Z M${x + 10} 169 q3 0 2.6 2.6 l-2 .6 Z`} fill="#2E5B3A" />
        {/* a túnica */}
        <path d={`M${x - 7} 170 Q${x - 8} 158 ${x} 154 Q${x + 8} 158 ${x + 7} 170 Z`} fill={VERDE} stroke={TRACO} strokeWidth={0.6} />
        <rect x={x - 7.4} y={163} width={14.8} height={2} fill={TRACO} />
        {/* os braços para cima, segurando o carrinho que ganhou */}
        <path d={`M${x - 5} 158 Q${x - 9} 152 ${x - 6} 146 M${x + 5} 158 Q${x + 9} 152 ${x + 6} 146`} stroke={VERDE} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        <rect x={x - 8} y={139} width={16} height={6} rx={2} fill="#E0464B" />
        <rect x={x - 4} y={136.6} width={7} height={3.4} rx={1} fill="#9AD8FF" />
        <circle cx={x - 4.6} cy={145.4} r={2} fill={TRACO} /><circle cx={x + 4.6} cy={145.4} r={2} fill={TRACO} />
        {/* a cabeça, de orelha de bico, e o gorro */}
        <path d={`M${x - 4.4} 151 L${x - 9} 148.6 L${x - 4.6} 154 Z M${x + 4.4} 151 L${x + 9} 148.6 L${x + 4.6} 154 Z`} fill={PELE} stroke={TRACO} strokeWidth={0.5} />
        <circle cx={x} cy={151.6} r={4.8} fill={PELE} stroke={TRACO} strokeWidth={0.6} />
        <path d={`M${x - 2.4} 151 q.8 -.9 1.6 0 M${x + 0.8} 151 q.8 -.9 1.6 0`} stroke={TRACO} strokeWidth={0.6} fill="none" />
        <path d={`M${x - 1.6} 153.6 Q${x} 155.6 ${x + 1.6} 153.6 Z`} fill="#7A2A2A" />
        <path d={`M${x - 5} 148.6 Q${x - 2} 141 ${x + 4} 140.6 Q${x + 9} 141 ${x + 11} 145 Q${x + 7} 143.6 ${x + 5} 146 L${x + 5} 148.6 Z`} fill="#E2B04A" stroke={TRACO} strokeWidth={0.6} />
        <circle cx={x + 11} cy={145.2} r={1.3} fill="#FFFFFF" />
        <rect x={x - 5.8} y={147.6} width={11.6} height={2.4} rx={1.2} fill="#FFFFFF" stroke={TRACO} strokeWidth={0.5} />
      </D>
    </Cx>
  );
}
