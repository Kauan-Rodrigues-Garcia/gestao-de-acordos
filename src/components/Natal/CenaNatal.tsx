import { useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { ehTemaEscuro } from '@/lib/temas';
import { cn } from '@/lib/utils';
import { usePiscaPisca, varsDaLampada } from './piscaPisca';
import { EVENTO_ACORDO_SALVO, EVENTO_FESTA, EVENTO_TRENO, type CenaNatal } from './tema';
import { Chale } from './chale/Chale';
import { Treno } from './Treno';
import { VAO, naCurva } from './varal';
import { acordarQuandoOlhar, ninguemOlhando } from '@/lib/atencao';
import { useVirada } from './virada/fase';
import { FogosDaVirada } from './virada/Fogos';
import { FogosNoClique } from './virada/FogosNoClique';
import { ligarRojoes } from './virada/rojao';
import './natal.css';
import './virada/virada.css';

/*
 * As camadas do Natal, no mesmo lugar das do Halloween (`Layout`, coluna da
 * direita, que fica `relative` com o tema ligado):
 *
 *   FundoNatal       — atrás do `<main>` transparente: neve caindo e os
 *                      montes de neve no pé da tela. Só aparece nos vãos.
 *   CamadaNatal      — dentro do `<main>`, no alto do conteúdo, e rola junto:
 *                      o varal de luzinhas, a guirlanda e as bolas penduradas.
 *   SobreposicaoNatal — parada por cima do conteúdo: a festa do acordo salvo.
 *   RevoadaNatal     — a tela toda: o trenó do Papai Noel cruzando o céu, de
 *                      vez em quando, em QUALQUER aba (não depende da cena).
 *
 * Tudo com `pointer-events: none`, menos as bolas (clicar balança). Nenhuma
 * camada lê nem grava dado.
 */

const acaso = (min: number, max: number) => min + Math.random() * (max - min);

function useClaro() {
  const { resolvedTheme } = useTheme();
  return !ehTemaEscuro(resolvedTheme);
}

function useLargura() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => {
    const ouvir = () => setW(window.innerWidth);
    window.addEventListener('resize', ouvir);
    return () => window.removeEventListener('resize', ouvir);
  }, []);
  return w;
}

// ── Fundo ─────────────────────────────────────────────────────────────────────

export function FundoNatal({ cena, leve = false }: { cena: CenaNatal; leve?: boolean }) {
  const claro = useClaro();
  // A virada (dezembro): nada caindo — só os fogos subindo e estourando (Cleber, 30/11: «não precisa dos confetes»).
  const virada = useVirada();
  return (
    <div className={cn('nt-fundo', claro && 'nt-claro')} aria-hidden="true">
      {virada && !leve && cena.neve === 'cheia' && <FogosDaVirada />}
      {/* Clicar no fundo solta um fogo (ideia de um operador, 03/12/2026). Fica no modo leve também: só roda quando clicam. */}
      {virada && cena.neve === 'cheia' && <FogosNoClique />}
      {/* Os montes são neve: na virada o Dashboard é praia, e eles saem. */}
      {cena.montes && !virada && <Montes />}
      {cena.neve && !virada && <Neve tipo={leve ? 'leve' : cena.neve === 'cheia' ? 'cheia' : 'normal'} />}
    </div>
  );
}

type TipoDeNeve = 'leve' | 'normal' | 'cheia';

interface Floco { x: number; tam: number; cai: number; atraso: number; op: number }

/** Um número fixo de 0 a 1 por floco e por uso (`k`): a neve é a mesma em toda tela e em toda carga. */
const sorteDoFloco = (i: number, k: number) => ((Math.sin((i + 1) * 12.9898 * k) * 43758.5453) % 1 + 1) % 1;

/**
 * Os flocos de um tipo de neve. `z` é a distância: perto = maior, mais rápido
 * e mais aceso; longe = miúdo, lento e apagado. É o que dá fundura à neve.
 */
function criarFlocos(quantos: number, tamanho: [number, number], queda: [number, number]): Floco[] {
  return Array.from({ length: quantos }, (_, i) => {
    const r = (k: number) => sorteDoFloco(i, k);
    const z = r(5), cai = queda[1] - z * (queda[1] - queda[0]);
    return { x: r(1) * 100, tam: tamanho[0] + z * (tamanho[1] - tamanho[0]), cai, atraso: -r(4) * cai, op: 0.4 + z * 0.55 };
  });
}

/**
 * Quantos flocos, de que tamanho (px) e em quantos segundos cruzam a tela
 * (perto, longe). O modo leve fica com os 22 de sempre.
 */
const FLOCOS: Record<TipoDeNeve, Floco[]> = {
  leve: criarFlocos(22, [3, 7], [11, 20]),
  normal: criarFlocos(40, [2, 5.6], [15, 40]),
  cheia: criarFlocos(64, [2, 7], [13, 44]),
};

/**
 * A neve (10/11/2026): flocos de CSS, um `span` cada. Antes a neve cheia era
 * um canvas da tela inteira repintado 20 vezes por segundo — JavaScript e
 * pintura a cada quadro, e por isso travada em 20 quadros. Agora cada floco
 * tem UMA animação de `transform` (`natal.css`), que a placa de vídeo toca
 * sozinha a 60 quadros: a queda com o vento dentro, em onda. Uma só por
 * floco — duas no mesmo elemento não vão para a placa (ver `natal.css`).
 *
 * Com ninguém olhando, `lib/atencao.css` pausa tudo. No modo leve são os 22
 * flocos de sempre, com `data-anima-sempre` (o modo leve não os para).
 */
function Neve({ tipo }: { tipo: TipoDeNeve }) {
  return (
    <div className="nt-flocos" data-anima-sempre={tipo === 'leve' ? '' : undefined}>
      {FLOCOS[tipo].map((f, i) => (
        <span key={i} style={{
          left: `${f.x.toFixed(2)}%`, width: f.tam.toFixed(1) + 'px', height: f.tam.toFixed(1) + 'px', opacity: f.op.toFixed(2),
          animationDuration: `${f.cai.toFixed(1)}s`, animationDelay: `${f.atraso.toFixed(1)}s`,
        }} />
      ))}
    </div>
  );
}

function Montes() {
  return (
    <svg className="nt-montes" viewBox="0 0 1200 120" preserveAspectRatio="none">
      <path className="longe" d="M0 70 C120 40 220 58 330 50 C460 40 540 72 660 60 C780 48 880 30 1000 46 C1090 58 1150 50 1200 44 L1200 120 L0 120 Z" />
      <path className="perto" d="M0 92 C140 74 260 96 400 86 C540 76 640 98 780 90 C920 82 1040 70 1200 84 L1200 120 L0 120 Z" />
    </svg>
  );
}

// ── Camada (alto do conteúdo) ─────────────────────────────────────────────────

/**
 * O varal fica por cima do respiro do conteúdo (o `p-6` da página, 24 px) e
 * de um espaço a mais que a camada abre — senão as lâmpadas caem em cima do
 * título. O espaço é do tamanho do que pende: lâmpadas, ou lâmpadas e bolas.
 */
export function CamadaNatal({ cena, leve = false }: { cena: CenaNatal; leve?: boolean }) {
  // Na virada o varal sai do Dashboard (Cleber, 01/12/2026: «vai ser outra coisa, mas no momento deixa sem»).
  const virada = useVirada();
  const luzes = cena.luzes && !virada;
  const respiro = !luzes ? 0 : cena.enfeites ? 28 : cena.guirlanda ? 18 : 14;
  return (
    <>
      <div className="nt-camada" aria-hidden="true">
        {luzes && <Varal guirlanda={cena.guirlanda} bolas={cena.enfeites} leve={leve} />}
        {cena.chale && <Chale />}
      </div>
      {respiro > 0 && <div aria-hidden="true" style={{ height: respiro }} />}
    </>
  );
}

const CORES_LUZ = ['#FF3B3B', '#FFC531', '#2FD16B', '#3AA0FF', '#FF5FC0'];
/** Posição ao longo do vão (0 a 1) de cada lâmpada. */
const LAMPADAS = [0.17, 0.39, 0.61, 0.83];
const inclinacao = (t: number) => Math.atan((40 * (1 - 2 * t)) / VAO) * 180 / Math.PI;

/**
 * O varal de luzinhas. O fio e as lâmpadas são SVG parado; o que pisca é HTML
 * (o halo atrás e o miolo na frente), só opacidade — fica na placa de vídeo e
 * não redesenha a página.
 */
/*
 * O pisca vem do controlador (`piscaPisca.ts`, 06/11/2026): a função muda
 * sozinha — alterna, onda, corre, frenético, estrelas… — como a caixinha do
 * pisca-pisca de loja. Antes era um piscar suave, sempre igual.
 */
function Varal({ guirlanda, bolas, leve }: { guirlanda: boolean; bolas: boolean; leve: boolean }) {
  const largura = useLargura();
  const vaos = Math.ceil(largura / VAO) + 1;
  const modo = usePiscaPisca();
  // No modo leve, o pisca-pisca respira devagar (só opacidade; ver `natal.css`).
  /*
   * As luzes acesas (10/11/2026, PCs fracos): cada lâmpada é UMA caixa (o
   * brilho, com o miolo dentro), e elas moram em duas camadas, uma por fio
   * (`pp-camada pp-a` / `pp-b`). Nas funções em que o fio inteiro pisca junto
   * (alterna, frenético, devagar), quem anima é a camada — duas animações em
   * vez de 96; nas outras, cada lâmpada no seu tempo (`piscaPisca.css`).
   */
  const fio = (canal: 0 | 1) => (
    <div className={cn('nt-varal-fio pp-camada', canal ? 'pp-b' : 'pp-a')}>
      {Array.from({ length: vaos }, (_, v) => LAMPADAS.map((t, i) => {
        const n = v * LAMPADAS.length + i;
        if (n % 2 !== canal) return null;
        const { x, y } = naCurva(t), cor = CORES_LUZ[n % CORES_LUZ.length];
        return (
          <span key={n} className="nt-halo pp-luz"
            style={{ left: v * VAO + x - 15, top: y + (guirlanda ? 16 : 12) - 15, ['--cor' as string]: cor, ...varsDaLampada(n) }}>
            <i className="nt-miolo" />
          </span>
        );
      }))}
    </div>
  );
  return (
    <div className={cn('nt-varal', guirlanda && 'com-guirlanda', leve && 'nt-varal-leve')} data-pisca={leve ? 'devagar' : modo}>
      {Array.from({ length: vaos }, (_, v) => (
        <div key={v} className="nt-vao" style={{ width: VAO }}>
          <svg viewBox={`0 0 ${VAO} 44`} width={VAO} height={44}>
            {guirlanda && <Guirlanda />}
            <path d={`M0 4 Q${VAO / 2} 24 ${VAO} 4`} className="fio" />
            {LAMPADAS.map((t, i) => {
              const { x, y } = naCurva(t);
              return <Soquete key={i} x={x} y={guirlanda ? y + 4 : y} giro={inclinacao(t)} />;
            })}
            {guirlanda && <Laco />}
          </svg>
          {LAMPADAS.map((t, i) => {
            const { x, y } = naCurva(t), n = v * LAMPADAS.length + i;
            return <Vidro key={i} x={x} y={guirlanda ? y + 4 : y} giro={inclinacao(t)} cor={CORES_LUZ[n % CORES_LUZ.length]} />;
          })}
          {bolas && v % 2 === 1 && <Bola indice={v} />}
        </div>
      ))}
      {/* Por cima do vidro das lâmpadas: o brilho acende sobre a cor dela. */}
      {fio(0)}
      {fio(1)}
    </div>
  );
}

/** O soquete de cada lâmpada, no SVG do fio (parado). */
function Soquete({ x, y, giro }: { x: number; y: number; giro: number }) {
  return <rect x="-2.3" y="0" width="4.6" height="4.4" rx=".9" className="soquete" transform={`translate(${x} ${y}) rotate(${giro.toFixed(1)})`} />;
}

/**
 * O vidro da lâmpada, fora do SVG do fio (09/11/2026): cada um num `span`
 * próprio. Dentro do SVG, as 48 lâmpadas do Dashboard refaziam o estilo e
 * repintavam a página inteira a cada quadro. Depois (09/11/2026, mais leve) o
 * vidro parou de piscar: fica aceso na cor dele, e quem pisca é o brilho e o
 * miolo — 48 animações a menos, e a lâmpada «apagada» continua no tom da cor.
 */
function Vidro({ x, y, giro, cor }: { x: number; y: number; giro: number; cor: string }) {
  return (
    <span className="nt-vidro"
      style={{ left: x, top: y, transform: `rotate(${giro.toFixed(1)}deg)` }}>
      <svg viewBox="-6 3 12 17" width={12} height={17}>
        <path d="M0 3.6 C4.6 4.6 5.6 10 4.1 14 C3.1 17 1.6 19 0 19.6 C-1.6 19 -3.1 17 -4.1 14 C-5.6 10 -4.6 4.6 0 3.6 Z" fill={cor} />
        <ellipse cx="-1.7" cy="9.5" rx=".9" ry="2.7" fill="#FFFFFF" opacity=".55" />
      </svg>
    </span>
  );
}

/** Pinheiro em corda: três traços tracejados um sobre o outro fazem as agulhas. */
function Guirlanda() {
  const d = `M-2 3 Q${VAO / 2} 26 ${VAO + 2} 3`;
  return (
    <g className="guirlanda">
      <path d={d} className="g1" />
      <path d={d} className="g2" />
      <path d={d} className="g3" />
      {[0.12, 0.3, 0.52, 0.72, 0.9].map((t, i) => {
        const { x, y } = naCurva(t);
        return <circle key={i} cx={x + (i % 2 ? 3 : -3)} cy={y + (i % 2 ? -2.5 : 3)} r="1.7" className={i % 3 === 0 ? 'baga-ouro' : 'baga'} />;
      })}
    </g>
  );
}

/** O laço vermelho em cada prego (x = 0 do vão). */
function Laco() {
  return (
    <g className="laco" transform="translate(0 4)">
      <path d="M-1 2 L-5 14 L-2.5 12.5 L-1.2 15.5 Z" />
      <path d="M1 2 L5 14 L2.5 12.5 L1.2 15.5 Z" />
      <path d="M0 0 C-4 -6 -12 -5 -10 1 C-9 4 -4 3 0 0 Z" />
      <path d="M0 0 C4 -6 12 -5 10 1 C9 4 4 3 0 0 Z" />
      <circle r="2.2" className="no" />
    </g>
  );
}

const TONS_BOLA: Record<string, [string, string, string]> = {
  vermelha: ['#FF6B6B', '#D62828', '#8E1414'],
  dourada: ['#FFE48A', '#E2A82A', '#9C6A0E'],
  azul: ['#8FD0FF', '#2E7FD6', '#164B8A'],
  verde: ['#8BE3A4', '#21995A', '#0F5C33'],
};

const CORES_BOLA = ['vermelha', 'dourada', 'azul', 'verde'] as const;

/**
 * Bola de Natal pendurada na guirlanda, no meio de um vão sim, outro não —
 * entre as lâmpadas do meio. Balança sozinha; o clique dá um empurrão.
 */
function Bola({ indice }: { indice: number }) {
  const [empurrao, setEmpurrao] = useState(0);
  const n = indice >> 1, tam = n % 2 ? 17 : 21, fio = n % 3 === 1 ? 11 : 5;
  const [claro, base, escuro] = TONS_BOLA[CORES_BOLA[n % CORES_BOLA.length]];
  const id = `nt-bola-${indice}`;
  return (
    <div
      className={cn('nt-bola', empurrao > 0 && 'empurrada')}
      key={empurrao}
      style={{ left: VAO / 2 - tam / 2, top: 18, ['--fio' as string]: `${fio}px`, ['--d' as string]: `${-indice * 0.9}s`, ['--t' as string]: `${3.2 + (indice % 3) * 0.5}s` }}
    >
      <span className="linha" />
      <svg viewBox="0 0 40 46" style={{ width: tam, height: tam * 46 / 40 }} onClick={() => setEmpurrao(e => e + 1)}>
        <defs>
          <radialGradient id={id} cx="36%" cy="34%" r="70%">
            <stop offset="0" stopColor={claro} />
            <stop offset=".55" stopColor={base} />
            <stop offset="1" stopColor={escuro} />
          </radialGradient>
        </defs>
        <circle cx="20" cy="3" r="2.4" fill="none" stroke="#C9A23A" strokeWidth="1.2" />
        <rect x="14.5" y="4.5" width="11" height="6" rx="1.4" fill="#D9B24A" />
        <path d="M15 7 H25" stroke="#A8801E" strokeWidth=".8" />
        <circle cx="20" cy="27" r="17.5" fill={`url(#${id})`} />
        <path d="M3.5 25 Q11.5 20 20 25 T36.5 25" fill="none" stroke="#FFFFFF" strokeOpacity=".6" strokeWidth="1.4" />
        <path d="M4.6 31 Q12 36 20 31 T35.4 31" fill="none" stroke="#FFFFFF" strokeOpacity=".35" strokeWidth="1" strokeDasharray="1 2.4" strokeLinecap="round" />
        <ellipse cx="13.5" cy="19" rx="3.4" ry="5.5" transform="rotate(30 13.5 19)" fill="#FFFFFF" opacity=".45" />
      </svg>
    </div>
  );
}

// ── Sobreposição: a festa do acordo salvo ─────────────────────────────────────

/**
 * Como a chuva de doces do Halloween: a cada 3 a 6 acordos salvos (sorteado
 * de novo a cada vez), caem estrelas, presentes e flocos por um segundo e
 * meio. Todo acordo seria ruído no terceiro.
 */
export function SobreposicaoNatal({ cena }: { cena: CenaNatal }) {
  return (
    <div className="nt-sobre" aria-hidden="true">
      {cena.festa && <Festa />}
    </div>
  );
}

function Festa() {
  const ref = useRef<HTMLCanvasElement>(null);
  // Na virada a festa do acordo salvo vira rojão: sobe do pé da tela e estoura (`virada/rojao.ts`).
  const virada = useVirada();
  useEffect(() => {
    if (virada && ref.current) return ligarRojoes(ref.current);
    const cv = ref.current; if (!cv) return;
    const cx = cv.getContext('2d'); if (!cx) return;
    const CORES_PRESENTE = [['#D62828', '#FFD45E'], ['#21995A', '#FF5A5A'], ['#2E7FD6', '#FFFFFF'], ['#E2A82A', '#D62828']];
    type Peca = { x: number; y: number; vx: number; vy: number; r: number; vr: number; a: number; tipo: 0 | 1 | 2; cor: number; tam: number };
    let pecas: Peca[] = [], rodando = false, faltam = Math.floor(acaso(3, 7));
    const estrela = (r: number) => {
      cx.beginPath();
      for (let i = 0; i < 10; i++) {
        const raio = i % 2 ? r * 0.45 : r, ang = -Math.PI / 2 + i * Math.PI / 5;
        cx.lineTo(Math.cos(ang) * raio, Math.sin(ang) * raio);
      }
      cx.closePath();
    };
    const desenhar = (p: Peca) => {
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.globalAlpha = p.a;
      if (p.tipo === 0) {
        cx.fillStyle = '#FFD23F'; estrela(p.tam); cx.fill();
        cx.fillStyle = '#FFF4C2'; estrela(p.tam * 0.45); cx.fill();
      } else if (p.tipo === 1) {
        const [caixa, fita] = CORES_PRESENTE[p.cor], s = p.tam;
        cx.fillStyle = caixa; cx.fillRect(-s, -s * 0.8, s * 2, s * 1.8);
        cx.fillStyle = fita; cx.fillRect(-s * 0.18, -s * 0.8, s * 0.36, s * 1.8); cx.fillRect(-s, -s * 0.05, s * 2, s * 0.32);
        cx.beginPath(); cx.ellipse(-s * 0.35, -s, s * 0.38, s * 0.22, -0.5, 0, Math.PI * 2); cx.ellipse(s * 0.35, -s, s * 0.38, s * 0.22, 0.5, 0, Math.PI * 2); cx.fill();
      } else {
        cx.strokeStyle = '#FFFFFF'; cx.lineWidth = 1.6; cx.lineCap = 'round';
        cx.beginPath();
        for (let i = 0; i < 3; i++) { const ang = i * Math.PI / 3; cx.moveTo(-Math.cos(ang) * p.tam, -Math.sin(ang) * p.tam); cx.lineTo(Math.cos(ang) * p.tam, Math.sin(ang) * p.tam); }
        cx.stroke();
      }
      cx.restore();
    };
    const quadro = () => {
      const w = cv.clientWidth, h = cv.clientHeight;
      cx.clearRect(0, 0, w, h);
      pecas = pecas.filter(p => p.a > 0.02 && p.y < h + 30);
      for (const p of pecas) { p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.vx *= 0.995; p.r += p.vr; if (p.y > h * 0.62) p.a *= 0.95; desenhar(p); }
      if (pecas.length) requestAnimationFrame(quadro); else rodando = false;
    };
    const soltar = () => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = devicePixelRatio || 1;
      cv.width = w * dpr; cv.height = h * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = 0; i < 38; i++) {
        const tipo = (i % 5 === 0 ? 1 : i % 3 === 0 ? 2 : 0) as 0 | 1 | 2;
        pecas.push({ x: acaso(0, w), y: acaso(-h * 0.25, -10), vx: acaso(-0.6, 0.6), vy: acaso(1.6, 3.4), r: acaso(0, 6), vr: acaso(-0.06, 0.06), a: 1, tipo, cor: Math.floor(acaso(0, 4)), tam: tipo === 1 ? acaso(7, 10) : tipo === 0 ? acaso(6, 10) : acaso(4, 7) });
      }
      if (!rodando) { rodando = true; requestAnimationFrame(quadro); }
    };
    const aoSalvar = () => { if (--faltam > 0) return; faltam = Math.floor(acaso(3, 7)); soltar(); };
    window.addEventListener(EVENTO_ACORDO_SALVO, aoSalvar);
    window.addEventListener(EVENTO_FESTA, soltar);
    return () => { window.removeEventListener(EVENTO_ACORDO_SALVO, aoSalvar); window.removeEventListener(EVENTO_FESTA, soltar); pecas = []; };
  }, [virada]);
  return <canvas ref={ref} className="nt-festa" />;
}

// ── Revoada: o trenó ──────────────────────────────────────────────────────────

/**
 * De tempos em tempos o Papai Noel cruza o alto da tela com as renas, deixando
 * um rastro de brilho e faíscas caindo. Só no estilo detalhado.
 *
 * Tudo sorteado a cada voo (Cleber, 04/11/2026: «melhorar a aleatoriedade»):
 *   quando — um intervalo «sem memória» (exponencial, média de ~3 min, entre
 *            40 s e 7 min): não dá para adivinhar a próxima;
 *   lado   — da direita para a esquerda ou o contrário;
 *   altura, velocidade e tamanho — mais longe = menor, mais lento e mais
 *            apagado;
 *   arco   — sobe ou desce um pouco no meio do caminho, e chega mais alto ou
 *            mais baixo do que saiu.
 */
interface Voo {
  id: number;
  paraDireita: boolean;
  altura: number;
  duracao: number;
  escala: number;
  curva: number;
  desvio: number;
  largura: number;
}

function sortearVoo(largura: number): Voo {
  const escala = acaso(0.72, 1.12);
  return {
    id: Date.now(),
    paraDireita: Math.random() < 0.5,
    altura: acaso(40, 170),
    // Mais longe (menor) também é mais lento.
    duracao: acaso(12, 17) / (0.55 + escala * 0.45),
    escala,
    curva: acaso(-34, 26),
    desvio: acaso(-40, 40),
    largura,
  };
}

/** Onde fica a traseira do trenó no desenho (fração da largura, voando para a esquerda). */
const TRASEIRA_DO_TRENO = 0.97;

interface Faisca { x: number; y: number; vx: number; vy: number; vida: number; dura: number; tam: number; cor: number; fase: number }

/** Um brilho redondo pronto (desenhado uma vez): cada faísca é só um `drawImage` dele. */
function criarBrilho(cor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(12, 12, 0, 12, 12, 12);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.25, cor);
  grad.addColorStop(1, 'rgba(255, 233, 166, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 24, 24);
  return c;
}

/** O próximo voo: exponencial em torno de 3 min, nunca antes de 40 s nem depois de 7 min. */
const proximoVooEm = () => Math.min(420_000, Math.max(40_000, -Math.log(1 - Math.random()) * 180_000));

/** Quanto o trenó começa e termina fora da tela, e as medidas do desenho dele (`.nt-treno-svg`). */
const FORA_DA_TELA = 340;
const LARGURA_DO_TRENO = 280;
const ALTURA_DO_TRENO = LARGURA_DO_TRENO * 64 / 270;
/** O rastro a 30 quadros por segundo: faísca não precisa de mais. */
const QUADRO_DO_RASTRO_MS = 33;
/** A curva do `ease-in-out` do arco (`nt-arco`), de perto o bastante para a faísca nascer no lugar. */
const suave = (t: number) => t * t * (3 - 2 * t);

/**
 * O trenó é um evento à parte, como os morcegos do Halloween (Cleber,
 * 05/11/2026: «independente da aba que a pessoa estiver»): o `Layout` monta a
 * revoada uma vez, fora da cena da rota, e o relógio do próximo voo continua
 * correndo quando a pessoa troca de aba. `ativo`: estilo detalhado, fora do
 * modo leve.
 */
export function RevoadaNatal({ ativo }: { ativo: boolean }) {
  const [voo, setVoo] = useState<Voo | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ativo) return;
    let t: number | undefined;
    const voar = () => {
      setVoo(sortearVoo(caixa.current?.clientWidth ?? window.innerWidth));
      window.clearTimeout(t);
      t = window.setTimeout(voar, proximoVooEm());
    };
    t = window.setTimeout(voar, acaso(6_000, 50_000));
    window.addEventListener(EVENTO_TRENO, voar);
    return () => { window.clearTimeout(t); window.removeEventListener(EVENTO_TRENO, voar); };
  }, [ativo]);
  /*
   * O rastro: faíscas que saem da traseira do trenó e ficam no céu onde nasceram.
   *
   * Mais leve desde 10/11/2026:
   *   - onde o trenó está sai da CONTA do voo (o relógio da animação dele), e
   *     não de medir o desenho na tela a cada quadro — medir obrigava o
   *     navegador a refazer o leiaute da página 60 vezes por segundo;
   *   - o canvas é só a faixa do céu por onde ele passa, e não a tela inteira;
   *   - 30 quadros por segundo, e dorme com ninguém olhando (o voo também para).
   */
  const rastro = useRef<HTMLCanvasElement>(null);
  const treno = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!voo) return;
    const cv = rastro.current, trenoEl = treno.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !trenoEl || !ctx) return;
    // A faixa: do ponto mais alto do arco até onde as faíscas ainda caem acesas.
    const topo = Math.max(0, voo.altura + Math.min(0, voo.curva, voo.desvio) - 30);
    const altura = Math.round(voo.altura + Math.max(0, voo.curva, voo.desvio) + ALTURA_DO_TRENO + 150 - topo);
    cv.style.top = `${topo}px`;
    cv.style.height = `${altura}px`;
    cv.width = voo.largura;
    cv.height = altura;
    const brilhos = [criarBrilho('#FFE9A6'), criarBrilho('#FFFFFF'), criarBrilho('#FFD54F')];
    const faiscas: Faisca[] = [];
    // O relógio do voo é o da própria animação: pausou (ninguém olhando), ele para junto.
    const relogio = trenoEl.getAnimations()[0] ?? null;
    const comecou = performance.now(), duracaoMs = voo.duracao * 1000;
    const x0 = voo.paraDireita ? -FORA_DA_TELA : voo.largura + 20, x1 = voo.paraDireita ? voo.largura + 20 : -FORA_DA_TELA;
    // A traseira fica na ponta direita do desenho; voando para a direita, ele está espelhado.
    const traseira = ((voo.paraDireita ? 1 - TRASEIRA_DO_TRENO : TRASEIRA_DO_TRENO) - 0.5) * LARGURA_DO_TRENO * voo.escala;
    const recua = voo.paraDireita ? -1 : 1;     // as faíscas saem para trás
    let antes = comecou, quadro = 0, rodando = true;
    let dormindo: (() => void) | null = null;
    const proximo = () => { if (rodando) quadro = requestAnimationFrame(passo); };
    const passo = (agora: number) => {
      if (!rodando) return;
      if (ninguemOlhando()) { dormindo = acordarQuandoOlhar(() => { dormindo = null; antes = performance.now(); proximo(); }); return; }
      if (agora - antes < QUADRO_DO_RASTRO_MS - 4) { proximo(); return; }
      const dt = Math.min(0.05, (agora - antes) / 1000);
      antes = agora;
      const p = Math.min(1, Math.max(0, (relogio ? Number(relogio.currentTime ?? 0) : agora - comecou) / duracaoMs));
      const arco = p < 0.5 ? voo.curva * suave(p * 2) : voo.curva + (voo.desvio - voo.curva) * suave((p - 0.5) * 2);
      const x = x0 + (x1 - x0) * p + LARGURA_DO_TRENO / 2 + traseira;
      const y = voo.altura + arco + ALTURA_DO_TRENO / 2 + 0.16 * ALTURA_DO_TRENO * voo.escala - topo;
      if (p < 1) {
        for (let i = 0; i < 3; i++) {
          faiscas.push({
            x: x + acaso(-6, 6), y: y + acaso(-5, 5),
            vx: recua * acaso(10, 50), vy: acaso(-10, 25),
            vida: 0, dura: acaso(0.8, 1.7), tam: acaso(3, 7.5) * voo.escala,
            cor: Math.floor(acaso(0, brilhos.length)), fase: acaso(0, Math.PI * 2),
          });
        }
      }
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (let i = faiscas.length - 1; i >= 0; i--) {
        const f = faiscas[i];
        f.vida += dt;
        if (f.vida >= f.dura) { faiscas.splice(i, 1); continue; }
        f.vy += 45 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        const resta = 1 - f.vida / f.dura;
        // Cintila enquanto apaga.
        ctx.globalAlpha = resta * (0.65 + 0.35 * Math.sin(f.fase + f.vida * 18));
        const t = f.tam * (0.5 + resta * 0.5);
        ctx.drawImage(brilhos[f.cor], f.x - t, f.y - t, t * 2, t * 2);
      }
      ctx.globalAlpha = 1;
      proximo();
    };
    proximo();
    return () => { rodando = false; cancelAnimationFrame(quadro); dormindo?.(); ctx.clearRect(0, 0, cv.width, cv.height); };
  }, [voo]);

  if (!ativo) return null;
  return (
    <div ref={caixa} className="nt-revoada" aria-hidden="true">
      {voo && <canvas ref={rastro} className="nt-revoada-rastro" />}
      {voo && (
        <div
          key={voo.id}
          ref={treno}
          className="nt-treno"
          style={{
            top: voo.altura,
            ['--x0' as string]: `${voo.paraDireita ? -FORA_DA_TELA : voo.largura + 20}px`,
            ['--x1' as string]: `${voo.paraDireita ? voo.largura + 20 : -FORA_DA_TELA}px`,
            ['--dur' as string]: `${voo.duracao.toFixed(1)}s`,
            ['--curva' as string]: `${voo.curva.toFixed(0)}px`,
            ['--desvio' as string]: `${voo.desvio.toFixed(0)}px`,
            opacity: 0.75 + (voo.escala - 0.72) * 0.6,
          }}
          onAnimationEnd={e => { if (e.target === e.currentTarget) setVoo(null); }}
        >
          <div className="nt-treno-arco">
            <div className="nt-treno-vira" style={{ transform: `scale(${voo.escala.toFixed(2)}) scaleX(${voo.paraDireita ? -1 : 1})` }}>
              <Treno />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

