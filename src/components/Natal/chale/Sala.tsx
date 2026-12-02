/**
 * A sala repaginada do chalé, na virada (Cleber, 30/11/2026: «um visual novo,
 * algo mais detalhadinho, mais bonito»). O que muda em volta da festa:
 *
 *   - a PAREDE nos tons do sistema, em degradê (a de toras saiu em 01/12);
 *   - o CORDÃO de luzinhas pendurado de gancho a gancho, no alto;
 *   - na janela, FOGOS estourando no céu da noite;
 *   - o GLOBO ESPELHADO pendurado, jogando pontinhos de luz na parede, e dois
 *     balões (dourado e prateado) no lugar das bolas de Natal.
 *
 * Mesma regra do chalé (`pecas.tsx`, `chale.css`): o que não mexe é um desenho
 * só; o que mexe é uma caixa própria, animada só por `transform`/`opacity`.
 * Coordenadas do quadro (600 × 176, o chão em 176).
 */
import { memo } from 'react';
import { cn } from '@/lib/utils';
import { D } from './pecas';
import { A, L, OURO, VIDRO } from './medidas';

// ── A parede ────────────────────────────────────────────────────────────────

/** Estrelinha de quatro pontas do papel de parede (centro em 0,0). */
const ESTRELINHA = 'M0-2.4L.5-.5 2.4 0 .5.5 0 2.4-.5.5-2.4 0-.5-.5Z';

/**
 * A parede da virada (01/12/2026, Cleber: «mais degradê, igual era antes —
 * parecia que a parede de trás era mesmo do sistema»). Volta para os tons do
 * tema, como a parede do Natal (`Parede` em `Cenario.tsx`), e some em degradê
 * para cima e para os lados: não tem borda, a sala sai de dentro da página.
 *
 *   - o fundo: a cor do sistema puxada para o `--primary`, mais forte embaixo;
 *   - o papel: filetes duplos e estrelinhas douradas espaçadas, que apagam
 *     subindo (a parede «evapora» no alto);
 *   - o lambri de sempre (as mesmas classes do Natal), que segue pelo anexo.
 *
 * Tudo parado: um desenho só.
 */
export const ParedeDaVirada = memo(function ParedeDaVirada({ topo, anexo }: { topo: number; anexo: number }) {
  const W = L + anexo;
  const alto = -topo;
  const meio = 116;               // onde o papel encontra o lambri
  const colunas = Math.ceil(L / 24);
  const linhas: number[] = [];
  for (let y = meio - 14; y > alto + 6; y -= 22) linhas.push(y);
  return (
    <D x={0} y={alto} w={W} h={A - alto}>
      <defs>
        {/* o fundo e o papel: apagam para cima */}
        <linearGradient id="sl-p-fundo" gradientUnits="userSpaceOnUse" x1={0} y1={alto} x2={0} y2={meio}>
          <stop offset="0" className="sl-p-fundo-0" />
          <stop offset=".5" className="sl-p-fundo-1" />
          <stop offset="1" className="sl-p-fundo-2" />
        </linearGradient>
        <linearGradient id="sl-p-sobe" gradientUnits="userSpaceOnUse" x1={0} y1={alto} x2={0} y2={meio}>
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".55" stopColor="#fff" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id="sl-p-sobe-m" maskUnits="userSpaceOnUse" x={0} y={alto} width={L} height={meio - alto}>
          <rect x={0} y={alto} width={L} height={meio - alto} fill="url(#sl-p-sobe)" />
        </mask>
        {/* as pontas: a sala some devagar nos dois lados (o anexo, só embaixo) */}
        <linearGradient id="sl-p-lados" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={L} y2={0}>
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset={90 / L} stopColor="#fff" stopOpacity="1" />
          <stop offset={(L - 90) / L} stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="sl-mascara" maskUnits="userSpaceOnUse" x={0} y={alto} width={L} height={A - alto}>
          <rect x={0} y={alto} width={L} height={A - alto} fill="url(#sl-p-lados)" />
        </mask>
        <linearGradient id="sl-p-lados-baixo" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={W} y2={0}>
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset={70 / W} stopColor="#fff" stopOpacity="1" />
          <stop offset={(W - (anexo ? 110 : 90)) / W} stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="sl-p-baixo-m" maskUnits="userSpaceOnUse" x={0} y={meio - 4} width={W} height={A - meio + 4}>
          <rect x={0} y={meio - 4} width={W} height={A - meio + 4} fill="url(#sl-p-lados-baixo)" />
        </mask>
        {/* a sombra macia que o lambri faz no papel */}
        <linearGradient id="sl-p-sombra" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".07" />
        </linearGradient>
      </defs>
      <g mask="url(#sl-mascara)">
        <rect x={0} y={alto} width={L} height={meio - alto} fill="url(#sl-p-fundo)" />
        <g mask="url(#sl-p-sobe-m)">
          {/* filetes duplos */}
          {Array.from({ length: colunas }, (_, i) => (
            <g key={i}>
              <rect className="sl-p-filete" x={i * 24 + 3} y={alto} width={1.3} height={meio - alto} />
              <rect className="sl-p-filete" x={i * 24 + 6.4} y={alto} width={0.7} height={meio - alto} />
            </g>
          ))}
          {/* estrelinhas no meio de cada faixa, em xadrez */}
          {linhas.map((y, r) => Array.from({ length: colunas }, (_, i) => (
            <path key={`${r}-${i}`} className="sl-p-estrela" d={ESTRELINHA}
              transform={`translate(${i * 24 + 16.5} ${y + (i % 2 ? 11 : 0)}) scale(${r % 2 ? 0.8 : 1})`} />
          )))}
        </g>
        <rect x={0} y={meio - 22} width={L} height={22} fill="url(#sl-p-sombra)" />
      </g>
      {/* o lambri: a moldura do meio, os painéis e o rodapé (os tons do Natal) */}
      <g mask="url(#sl-p-baixo-m)">
        <rect className="nt-ch-lambri" x={0} y={meio + 2} width={W} height={A - meio - 8} />
        {Array.from({ length: Math.ceil(W / 50) }, (_, i) => (
          <g key={i}>
            <rect className="nt-ch-painel" x={8 + i * 50} y={meio + 10} width={40} height={A - meio - 26} rx={2} />
            <rect className="nt-ch-painel-luz" x={9.5 + i * 50} y={meio + 11.5} width={37} height={1} />
          </g>
        ))}
        <rect className="nt-ch-moldura" x={0} y={meio - 1} width={W} height={4.5} rx={1} />
        <rect className="nt-ch-moldura-luz" x={0} y={meio - 1} width={W} height={1.2} />
        <rect className="sl-p-friso" x={0} y={meio + 3.6} width={W} height={0.8} />
        <rect className="nt-ch-rodape" x={0} y={A - 12} width={W} height={6} />
        <rect x={0} y={A - 6} width={W} height={6} fill="#000" opacity={0.05} />
      </g>
    </D>
  );
});

// ── A viga e o cordão de luzinhas ───────────────────────────────────────────

const CORES_LUZ = ['#FFD54F', '#FF6B6B', '#6BD3FF', '#9CFF8A', '#FF9AD0'];

/** Os pontos do cordão: barrigas entre os ganchos da viga. */
function pontosDoCordao(largura: number, y0: number) {
  const ganchos = Math.max(2, Math.round(largura / 120));
  const passo = largura / ganchos;
  const pts: [number, number][] = [];
  for (let g = 0; g < ganchos; g++) {
    for (let k = 1; k < 7; k++) {
      const t = k / 7;
      pts.push([g * passo + t * passo, y0 + Math.sin(t * Math.PI) * 11]);
    }
  }
  return { pts, passo, ganchos };
}

/** A viga do teto, os ganchos, o fio e as lâmpadas (duas camadas que se revezam). */
export function VigaComLuzes({ topo }: { topo: number }) {
  // Só sobre a sala: o anexo fica embaixo dos botões da página.
  const W = L;
  const y = -topo;
  const { pts, passo, ganchos } = pontosDoCordao(W, y + 9);
  const fio = Array.from({ length: ganchos }, (_, g) => `M${g * passo} ${y + 9} Q${g * passo + passo / 2} ${y + 31} ${(g + 1) * passo} ${y + 9}`).join(' ');
  return (
    <>
      <D x={0} y={y} w={W} h={34}>
        {/* o cordão, preso nos ganchos do teto (some nas pontas, como a parede) */}
        <g mask="url(#sl-mascara)">
          <path d={fio} stroke="#2E3A2A" strokeWidth={0.8} fill="none" />
          {Array.from({ length: ganchos + 1 }, (_, g) => <circle key={g} cx={g * passo} cy={y + 9} r={1.4} fill="#B8862B" />)}
        </g>
      </D>
      {[0, 1].map(c => (
        <D key={c} x={0} y={y + 6} w={W} h={30} className={cn('sl-luzes', c ? 'b' : 'a')}>
          <g mask="url(#sl-mascara)">{pts.map(([x, py], i) => (i % 2 === c ? (
            <g key={i}>
              <circle cx={x} cy={py + 3.4} r={4.4} fill={CORES_LUZ[i % CORES_LUZ.length]} opacity={0.25} />
              <rect x={x - 0.9} y={py} width={1.8} height={1.6} fill="#2E3A2A" />
              <ellipse cx={x} cy={py + 3.4} rx={1.7} ry={2.2} fill={CORES_LUZ[i % CORES_LUZ.length]} />
            </g>
          ) : null))}</g>
        </D>
      ))}
    </>
  );
}

// ── Os fogos na janela ──────────────────────────────────────────────────────

/** Um estouro: raios em volta de um centro (desenho parado; a caixa cresce e some). */
function Estouro({ cx, cy, r, cor, classe }: { cx: number; cy: number; r: number; cor: string; classe: string }) {
  const raios = 12;
  return (
    <D x={cx - r - 1} y={cy - r - 1} w={r * 2 + 2} h={r * 2 + 2} o={[cx, cy]} className={cn('sl-estouro', classe)}>
      {Array.from({ length: raios }, (_, i) => {
        const a = (i / raios) * Math.PI * 2;
        return (
          <g key={i}>
            <path d={`M${cx + Math.cos(a) * r * 0.35} ${cy + Math.sin(a) * r * 0.35} L${cx + Math.cos(a) * r * 0.85} ${cy + Math.sin(a) * r * 0.85}`} stroke={cor} strokeWidth={0.9} strokeLinecap="round" />
            <circle cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={0.9} fill="#FFFFFF" />
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={1.2} fill="#FFFFFF" />
    </D>
  );
}

/** O que a janela mostra na virada (vai no lugar do espião, dentro do vidro): três estouros, cada um no seu tempo. */
export function FogosNaJanela() {
  const { x, y } = VIDRO;
  return (
    <>
      <Estouro cx={x + 16} cy={y + 14} r={9} cor="#FFD54F" classe="e1" />
      <Estouro cx={x + 44} cy={y + 10} r={11} cor="#FF6B9A" classe="e2" />
      <Estouro cx={x + 30} cy={y + 24} r={7} cor="#6BD3FF" classe="e3" />
    </>
  );
}

// ── O globo espelhado e os balões ───────────────────────────────────────────

/** O globo pendurado entre a chaminé e a prateleira, girando (o brilho troca), e os pontinhos de luz na parede. */
export function GloboEspelhado({ topo }: { topo: number }) {
  const gx = 432, gy = 30, r = 9;
  const ladrilhos = (desloca: number) => {
    const out: { x: number; y: number; claro: boolean }[] = [];
    for (let fy = -r + 1.5; fy < r; fy += 3) {
      const meia = Math.sqrt(Math.max(0, r * r - fy * fy));
      for (let fx = -meia + ((fy + r) % 6 ? 1.5 : 0); fx < meia - 1; fx += 3) out.push({ x: gx + fx, y: gy + fy, claro: ((fx + fy) * 7 + desloca) % 3 < 1 });
    }
    return out;
  };
  return (
    <>
      {/* os pontinhos que o globo joga na parede */}
      <D x={380} y={6} w={110} h={80} className="sl-pontos a">
        {[[392, 14], [406, 52], [470, 18], [480, 60], [452, 70], [398, 76]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.5} fill={['#FFFFFF', '#FFE07A', '#9AD8FF'][i % 3]} />)}
      </D>
      <D x={380} y={6} w={110} h={80} className="sl-pontos b">
        {[[388, 34], [418, 70], [462, 40], [484, 26], [440, 78], [410, 22]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.3} fill={['#FF9AD0', '#FFFFFF', '#FFE07A'][i % 3]} />)}
      </D>
      <D x={gx - 1} y={-topo} w={2} h={gy - r + topo}>
        <path d={`M${gx} ${-topo} V${gy - r}`} stroke="#9AA3AD" strokeWidth={0.8} />
      </D>
      <D x={gx - r - 1} y={gy - r - 1} w={r * 2 + 2} h={r * 2 + 2}>
        <defs>
          <radialGradient id="sl-globo" cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor="#FFFFFF" /><stop offset=".5" stopColor="#C9D3E0" /><stop offset="1" stopColor="#6E7C90" />
          </radialGradient>
        </defs>
        <circle cx={gx} cy={gy} r={r} fill="url(#sl-globo)" />
      </D>
      {/* duas camadas de ladrilhos acesos: o revezamento faz o globo «girar» */}
      {[0, 1].map(c => (
        <D key={c} x={gx - r - 1} y={gy - r - 1} w={r * 2 + 2} h={r * 2 + 2} className={cn('sl-ladrilhos', c ? 'b' : 'a')}>
          {ladrilhos(c * 1.5).map((l, i) => l.claro && <rect key={i} x={l.x - 1.1} y={l.y - 1.1} width={2.2} height={2.2} fill="#FFFFFF" opacity={0.85} />)}
        </D>
      ))}
    </>
  );
}

/** Um balão de festa com fio, balançando (cada um no seu ritmo). */
function Balao({ x, y, cor, brilho, topo, classe }: { x: number; y: number; cor: string; brilho: string; topo: number; classe: string }) {
  return (
    <D x={x - 9} y={-topo} w={18} h={y + 14 + topo} o={[x, -topo]} className={cn('sl-balao', classe)}>
      <path d={`M${x} ${-topo} V${y - 11}`} stroke="#8A8F98" strokeWidth={0.6} />
      <path d={`M${x} ${y - 11} q-2 4 0 7 q2 3 0 6`} stroke="#8A8F98" strokeWidth={0.6} fill="none" />
      <ellipse cx={x} cy={y} rx={7} ry={8.4} fill={cor} />
      <ellipse cx={x - 2.4} cy={y - 3} rx={1.8} ry={2.8} fill={brilho} opacity={0.7} />
      <path d={`M${x - 1.4} ${y + 8.6} L${x + 1.4} ${y + 8.6} L${x} ${y + 10.4} Z`} fill={cor} />
    </D>
  );
}

/** Os balões: dourado à esquerda da chaminé, prateado na ponta da sala. */
export function Baloes({ topo }: { topo: number }) {
  return (
    <>
      <Balao x={232} y={16} cor={OURO} brilho="#FFF3C4" topo={topo} classe="b1" />
      <Balao x={588} y={22} cor="#C9D3E0" brilho="#FFFFFF" topo={topo} classe="b2" />
    </>
  );
}
