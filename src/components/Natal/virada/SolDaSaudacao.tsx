import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as PE } from 'react';
import { createPortal } from 'react-dom';
import { useModoLeve } from '@/lib/modoLeve';
import { ninguemOlhando, ouvirAtencao } from '@/lib/atencao';
import { cn } from '@/lib/utils';
import { velocidadeDoArremesso, type Amostra } from '../cesta/fisica';
import { CICLO_MS, GIRO_BASE, QUADROS_DO_CICLO, desenharSol, pintarTira, tempoDoGiro } from './solGlobo';
import { praiaDaVirada } from './praiaCanal';
import {
  FOLGA_PARADO_PX, ZOEIRAS_DO_SOL, cargaDepois, descansando, desvioAngular, mergulhoEm, sortearZoeira, tocouNoMar, turboDepois,
} from './solBrincadeira';
import { criarSombras } from './sombrasDoSol';
import { somDoChoque } from './solSom';
import '../saudacao.css';
import './sol.css';

/*
 * O sol de férias da saudação do Dashboard, na virada (Cleber, 01/12/2026).
 * Fica no lugar da bola pendurada (`BolaDaSaudacao.tsx`), e é feito do mesmo
 * jeito que ela: um globo 3D girando (`solGlobo.ts`), com o halo que respira,
 * duas coroas de raios girando ao contrário e, de vez em quando (sorteio de 8
 * a 15 s, e no clique), uma RAJADA de feixes.
 *
 * A brincadeira (Cleber, 01/12/2026: «quando eu pegar, o gestão escurece e
 * sai um brilho de luz de sol do sol que você está segurando; dá para ficar
 * arrastando, uns 20 segundinhos, e ele volta para o lugar girando»): puxar o
 * sol o tira do lugar (`SolSolto`, portal no `body`). A tela escurece em volta
 * dele e ele solta feixes e ondas de luz. Segurando, vai colado no mouse;
 * largando, flutua com o embalo do gesto e quica nas bordas do conteúdo (sol
 * não cai: sem gravidade). Depois de `BRINCADEIRA_S` ele volta voando num
 * arco, a tela clareia e ele continua girando no lugar.
 *
 * Mais tarde, no mesmo dia (`solBrincadeira.ts`):
 *   - arrastar em CÍRCULO acelera o giro do globo e das coroas;
 *   - largar o sol em cima do MAR da praia do card do recorte é o pôr do sol:
 *     ele afunda na linha da água, a praia entardece (`praiaCanal.ts`), e
 *     depois ele nasce de novo e volta para o lugar;
 *   - depois de brincar, ele DESCANSA 5 minutos: puxar não o tira do lugar,
 *     ele faz que não e solta uma zoeira (o balão da bola de Natal).
 *
 * 02/12/2026 (Cleber: «puxou o sol, fica tudo escuro e não sai»):
 *   - segurar o sol PARADO carrega energia (`cargaDepois`): ele vai ficando
 *     branco, treme, junta faíscas e, cheio, solta uma ONDA DE CHOQUE — a
 *     escuridão some com ela e o sol volta para o lugar;
 *   - `Esc` também acaba a brincadeira na hora (a dica diz isso);
 *   - com a tela escura, o sol é a lâmpada: os cards e os objetos da praia
 *     fazem sombra para o lado oposto (`sombrasDoSol.ts`).
 */

/** A caixa na linha do `text-2xl` (32 px): sai 2 px para cima e para baixo. */
const LADO = 36;
const RAIO = 14;
const SOBRA = (LADO - 32) / 2;
/** Solto, o sol fica maior (desenhado nesse tamanho, sem esticar). */
const LADO_SOLTO = 72;
const RAIO_SOLTO = 28;
const ESCALA_PRESO = RAIO / RAIO_SOLTO;

const BRINCADEIRA_S = 20;
const VOLTA_MS = 1400;
/** Menos que isso de movimento é um clique, não um puxão. */
const CLIQUE_PX = 6;
/** Solto, o embalo que sobra a cada segundo (flutua e vai parando). */
const AR = 0.3;
const VELOCIDADE_MAX = 1500;
const QUIQUE = 0.7;
const CHAVE_BRINCOU = 'virada:sol:brincou-em';
/** A onda de choque: quanto o sol fica parado, branco, antes de voltar. */
const CHOQUE_MS = 650;
/** A dica («segura parado…») aparece um pouco depois de puxar, e some sozinha. */
const DICA_DEPOIS_MS = 1600;
const DICA_DURA_MS = 5200;

function movimentoReduzido(): boolean {
  // Como a bola: só a escolha do CreatorsLab. O `prefers-reduced-motion` do
  // sistema NÃO conta (Cleber, 01/12/2026: o Windows dele em «melhor
  // desempenho» avisa `reduce`, e o sol ficava parado, sem o 3D).
  try { return localStorage.getItem('creatorsLab:movimento') === 'reduzido'; } catch { return false; }
}

const brincouEm = (): number | null => {
  try { const v = Number(localStorage.getItem(CHAVE_BRINCOU)); return v > 0 ? v : null; } catch { return null; }
};
const marcarBrincou = () => { try { localStorage.setItem(CHAVE_BRINCOU, String(Date.now())); } catch { /* modo privado */ } };

const sortear = () => 8000 + Math.random() * 7000;
const suave = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

type Ponto = { x: number; y: number };
/** Onde o mouse pegou o sol (em relação ao centro) e onde o mouse está. */
type Pegada = { dx: number; dy: number; px: number; py: number };

/** As paredes: a área do conteúdo (o `<main>`), ou a janela. */
function paredes() {
  const r = document.querySelector('main')?.getBoundingClientRect();
  return r ? { esq: r.left, dir: r.right, cima: r.top, baixo: r.bottom } : { esq: 0, dir: window.innerWidth, cima: 0, baixo: window.innerHeight };
}

/** Raios afinando em volta do centro de um SVG `lado × lado` (alternam comprido e curto). */
function feixes(lado: number, quantos: number, r0: number, r1: number, abre: number, gira = 0) {
  const M = lado / 2;
  let d = '';
  for (let i = 0; i < quantos; i++) {
    const a = (i / quantos) * Math.PI * 2 + gira;
    const p = (r: number, da: number) => `${(M + r * Math.cos(a + da)).toFixed(2)} ${(M + r * Math.sin(a + da)).toFixed(2)}`;
    const fim = i % 2 ? r0 + (r1 - r0) * 0.7 : r1;
    d += `M${p(r0, -abre)} L${p(fim, -abre * 0.12)} L${p(fim, abre * 0.12)} L${p(r0, abre)} Z`;
  }
  return d;
}

/** Os degradês dos raios (um só `<svg>` por página precisa deles; os ids se repetem sem problema). */
function DegradesDosRaios() {
  return (
    <defs>
      <radialGradient id="sl-raio-longo" cx=".5" cy=".5" r=".5">
        <stop offset=".3" stopColor="#FFD23A" stopOpacity="1" />
        <stop offset=".62" stopColor="#FFB020" stopOpacity=".55" />
        <stop offset="1" stopColor="#FF9A1F" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sl-raio-curto" cx=".5" cy=".5" r=".5">
        <stop offset=".38" stopColor="#FFF0A0" stopOpacity="1" />
        <stop offset="1" stopColor="#FFC53A" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** Os raios longos e finos (giram num sentido). */
function RaiosLongos() {
  const L = 64;
  return (
    <svg width={L} height={L} viewBox={`0 0 ${L} ${L}`}>
      <DegradesDosRaios />
      <path d={feixes(L, 12, 13, 31, 0.13)} fill="url(#sl-raio-longo)" />
    </svg>
  );
}

/** Os raios curtos e largos (giram ao contrário). */
function RaiosCurtos() {
  const L = 64;
  return (
    <svg width={L} height={L} viewBox={`0 0 ${L} ${L}`}>
      <DegradesDosRaios />
      <path d={feixes(L, 8, 13, 23, 0.26, Math.PI / 8)} fill="url(#sl-raio-curto)" />
    </svg>
  );
}

/** O reflexo que pisca no alto do globo (uma estrelinha de quatro pontas). */
function Reflexo() {
  return (
    <svg width={14} height={14} viewBox="-7 -7 14 14">
      <path d="M0 -7 Q.7 -.7 7 0 Q.7 .7 0 7 Q-.7 .7 -7 0 Q-.7 -.7 0 -7 Z" fill="#FFFFFF" />
    </svg>
  );
}

/** Os feixes longos da rajada (atrás do sol, crescem e somem uma vez). */
function Rajada() {
  const L = 104;
  return (
    <svg width={L} height={L} viewBox={`0 0 ${L} ${L}`}>
      <defs>
        <radialGradient id="sl-feixe" cx=".5" cy=".5" r=".5">
          <stop offset=".2" stopColor="#FFE27A" stopOpacity=".95" />
          <stop offset="1" stopColor="#FFC93C" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={L / 2} cy={L / 2} r={30} fill="url(#sl-feixe)" opacity={0.6} />
      <path d={feixes(L, 8, 14, 50, 0.2, Math.PI / 8)} fill="url(#sl-feixe)" />
    </svg>
  );
}

/** As faíscas que vão juntando em volta do sol enquanto ele carrega. */
function Faiscas() {
  return (
    <span className="sl-faiscas" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--a': `${i * 45 + 20}deg`, '--d': `${-(i % 4) * 0.18}s` } as CSSProperties} />)}
    </span>
  );
}

/** A luz do sol solto: os feixes longos (giram) por cima da tela escura. */
function LuzDoSol() {
  const L = 560;
  return (
    <svg width={L} height={L} viewBox={`0 0 ${L} ${L}`}>
      <defs>
        <radialGradient id="sl-luz" cx=".5" cy=".5" r=".5">
          <stop offset=".06" stopColor="#FFF2B0" stopOpacity=".85" />
          <stop offset=".35" stopColor="#FFD24A" stopOpacity=".32" />
          <stop offset="1" stopColor="#FFB020" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={feixes(L, 16, 26, 280, 0.085)} fill="url(#sl-luz)" />
    </svg>
  );
}

/** O halo, as duas coroas e o reflexo: o mesmo enfeite no sol preso e no solto (que é maior). */
function Brilho({ solto = false }: { solto?: boolean }) {
  return (
    <>
      <span className={cn('sl-halo', solto && 'solto')} />
      <span className={cn('sl-coroa', solto && 'solto')}><RaiosLongos /></span>
      <span className={cn('sl-coroa curta', solto && 'solto')}><RaiosCurtos /></span>
    </>
  );
}

type FaseSolta = 'brincando' | 'mergulho' | 'choque' | 'voltando';

/**
 * `ancora` e `paradoDesde`: onde o mouse parou e desde quando (a carga). Sair
 * mais que `FOLGA_PARADO_PX` da âncora recomeça a contagem.
 */
type Arrasto = Pegada & { amostras: Amostra[]; rumo: number | null; ultimo: Ponto; virou: number; ancora: Ponto; paradoDesde: number };
const novoArrasto = (p: Pegada): Arrasto => {
  const t = performance.now();
  return { ...p, amostras: [{ x: p.px, y: p.py, t }], rumo: null, ultimo: { x: p.px, y: p.py }, virou: 0, ancora: { x: p.px, y: p.py }, paradoDesde: t };
};
/** Menos que isso entre dois eventos não conta para medir a direção. */
const PASSO_DO_RUMO = 4;

/**
 * O sol solto, por cima de tudo (portal no `body`). Um `requestAnimationFrame`
 * só: move o sol, a luz e o buraco claro da escuridão (todos por `transform`)
 * e repinta o globo grande.
 */
function SolSolto({ de, pega, casa, aoTerminar, quieto }: {
  de: Ponto;
  pega: Pegada;
  /** Onde está agora o centro do sol preso (para onde ele volta). */
  casa: () => Ponto;
  /** Chegou; `giro` é onde o desenho parou, para o preso continuar dali. */
  aoTerminar: (giro: number) => void;
  /** Modo leve / movimento reduzido: a luz não gira nem pulsa. */
  quieto: boolean;
}) {
  const sol = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const luz = useRef<HTMLDivElement>(null);
  const noite = useRef<HTMLDivElement>(null);
  const [fase, setFase] = useState<FaseSolta>('brincando');
  const faseAtual = useRef<FaseSolta>('brincando');
  const [pondo, setPondo] = useState(false);
  /** Onde estourou a onda de choque (`null`: não estourou). */
  const [choque, setChoque] = useState<Ponto | null>(null);
  const [dica, setDica] = useState(false);
  /** `Esc`: acaba a brincadeira no próximo quadro. */
  const sair = useRef(false);
  /** A escuridão é um degradê grande o bastante para cobrir a tela de qualquer ponto. */
  const [S] = useState(() => Math.ceil(Math.hypot(window.innerWidth, window.innerHeight)));
  const corpo = useRef({ x: de.x, y: de.y, vx: 0, vy: 0, giro: 0, turbo: 0 });
  /*
   * O arrasto. `rumo`, `ultimo` e `virou`: a direção em que o mouse anda e o
   * quanto ela já virou desde o último quadro (o círculo que acelera o giro),
   * medidos nos eventos do mouse — por quadro, um quadro sem evento zerava tudo.
   */
  const arrasto = useRef<Arrasto | null>(novoArrasto(pega));

  const mudarFase = (f: FaseSolta) => { faseAtual.current = f; setFase(f); };

  useEffect(() => {
    const cv = tela.current;
    const cx = cv?.getContext('2d');
    if (!cv || !cx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = LADO_SOLTO * dpr;
    cv.height = LADO_SOLTO * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let p = paredes();
    const remedir = () => { p = paredes(); };
    window.addEventListener('resize', remedir);
    const c = corpo.current;
    const inicio = performance.now();
    let antes = inicio, quadro = 0, vivo = true;
    let volta: { desde: number; x0: number; y0: number; escala0: number } | null = null;
    let mergulho: { desde: number; x: number; y0: number; anoiteceu: boolean; amanheceu: boolean } | null = null;
    /** Quando o giro das coroas foi ajustado. */
    let coroasEm = 0;
    let carga = 0, cargaEscrita = -1;
    let estouro: { desde: number; x: number; y: number } | null = null;
    // Com a tela escura o sol é a lâmpada: cards e praia fazem sombra (modo leve: só a praia).
    const sombras = criarSombras({ cartoes: !quieto });
    /** A carga no visual: `--carga` no sol e na luz (só quando muda). */
    const mostrarCarga = (k: number) => {
      if (Math.abs(k - cargaEscrita) < 0.01 && !(k === 0 && cargaEscrita !== 0)) return;
      cargaEscrita = k;
      const v = k.toFixed(3);
      sol.current?.style.setProperty('--carga', v);
      luz.current?.style.setProperty('--carga', v);
      sol.current?.classList.toggle('carregando', k > 0);
    };

    const pousar = (x: number, y: number, escala: number) => {
      // carregando, ele treme (mais forte perto de estourar)
      const tremor = quieto ? 0 : carga * carga * 2.6;
      const tx = x + (tremor ? (Math.random() - 0.5) * tremor : 0), ty = y + (tremor ? (Math.random() - 0.5) * tremor : 0);
      const t = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
      if (sol.current) sol.current.style.transform = `${t} translate(-50%, -50%) scale(${(escala * (1 + carga * 0.18)).toFixed(3)})`;
      if (luz.current) luz.current.style.transform = `${t} translate(-50%, -50%) scale(${((0.4 + 0.6 * escala) * (1 + carga * 0.35)).toFixed(3)})`;
      if (noite.current) noite.current.style.transform = `translate(${(x - S).toFixed(1)}px, ${(y - S).toFixed(1)}px)`;
    };
    /** Corta o sol abaixo da linha da água (`linha` na tela); `null` tira o corte. */
    const cortarNaAgua = (y: number, escala: number, linha: number | null) => {
      const e = sol.current;
      if (!e) return;
      if (linha === null) { e.style.clipPath = ''; return; }
      const ly = LADO_SOLTO / 2 + (linha - y) / escala;
      e.style.clipPath = `polygon(-300px -300px, ${LADO_SOLTO + 300}px -300px, ${LADO_SOLTO + 300}px ${ly.toFixed(1)}px, -300px ${ly.toFixed(1)}px)`;
    };
    /** As coroas giram mais rápido com o turbo (de vez em quando: mudar a velocidade custa pouco, mas não a cada quadro). */
    const acertarCoroas = (agora: number) => {
      if (agora - coroasEm < 120 || !sol.current) return;
      coroasEm = agora;
      const taxa = 1 + Math.min(10, Math.abs(c.turbo) * 0.45);
      for (const a of sol.current.getAnimations({ subtree: true })) {
        if ((a as CSSAnimation).animationName === 'sl-gira') a.updatePlaybackRate(taxa);
      }
    };

    const passo = (agora: number) => {
      if (!vivo) return;
      const dt = Math.min(0.033, (agora - antes) / 1000);
      antes = agora;

      // ── A onda de choque: estourou, fica um instante branco e volta ──
      if (estouro) {
        const k = Math.min(1, (agora - estouro.desde) / CHOQUE_MS);
        carga = 1 - k;
        mostrarCarga(carga);
        c.giro += (GIRO_BASE + 10 * (1 - k)) * dt;
        desenharSol(cx, c.giro, LADO_SOLTO, RAIO_SOLTO);
        // o soco do estouro: incha e desincha
        pousar(estouro.x, estouro.y, 1 + 0.35 * Math.sin(Math.min(1, k * 2.2) * Math.PI));
        if (k >= 1) {
          volta = { desde: agora, x0: estouro.x, y0: estouro.y, escala0: 1 };
          estouro = null;
          mudarFase('voltando');
        }
        quadro = requestAnimationFrame(passo);
        return;
      }

      // ── A volta para o lugar ──
      if (volta) {
        const k = Math.min(1, (agora - volta.desde) / VOLTA_MS);
        const u = suave(k);
        const alvo = casa();
        const mx = (volta.x0 + alvo.x) / 2, my = Math.min(volta.y0, alvo.y) - 120;
        const x = (1 - u) * (1 - u) * volta.x0 + 2 * (1 - u) * u * mx + u * u * alvo.x;
        const y = (1 - u) * (1 - u) * volta.y0 + 2 * (1 - u) * u * my + u * u * alvo.y;
        c.turbo = turboDepois(c.turbo, 0, dt);
        c.giro += (GIRO_BASE + 6 * (1 - k) * (1 - k) + c.turbo) * dt;
        desenharSol(cx, c.giro, LADO_SOLTO, RAIO_SOLTO);
        pousar(x, y, volta.escala0 + (ESCALA_PRESO - volta.escala0) * u);
        acertarCoroas(agora);
        if (k >= 1) { aoTerminar(c.giro); return; }
        quadro = requestAnimationFrame(passo);
        return;
      }

      // ── O pôr do sol: afunda no mar, fica lá um pouco e nasce de novo ──
      if (mergulho) {
        const praia = praiaDaVirada();
        const mar = praia?.mar() ?? null;
        const linha = mar?.linha ?? mergulho.y0 + RAIO_SOLTO;
        const m = mergulhoEm(agora - mergulho.desde);
        const escala = 0.86;
        const fundo = linha + RAIO_SOLTO * escala + 6;
        const nasceAte = linha - RAIO_SOLTO * escala - 18;
        let y = fundo;
        // O halo e as coroas apagam enquanto ele afunda (senão o brilho ficava boiando em cima da água).
        let brilho = 0;
        if (m.fase === 'afundando') {
          y = mergulho.y0 + (fundo - mergulho.y0) * suave(m.k);
          brilho = 1 - suave(m.k);
          if (!mergulho.anoiteceu && m.k > 0.12) { mergulho.anoiteceu = true; praia?.entardecer(mergulho.x); }
        } else if (m.fase === 'nascendo') {
          if (!mergulho.amanheceu) { mergulho.amanheceu = true; praia?.entardecer(null); setPondo(false); }
          y = fundo + (nasceAte - fundo) * suave(m.k);
          brilho = suave(m.k);
        } else if (m.fase === 'fim') {
          sombras.limpar();
          cortarNaAgua(0, 1, null);
          sol.current?.style.setProperty('--brilho', '1');
          volta = { desde: agora, x0: mergulho.x, y0: nasceAte, escala0: escala };
          mergulho = null;
          mudarFase('voltando');
          quadro = requestAnimationFrame(passo);
          return;
        }
        c.turbo = turboDepois(c.turbo, 0, dt);
        c.giro += (GIRO_BASE + c.turbo) * dt;
        desenharSol(cx, c.giro, LADO_SOLTO, RAIO_SOLTO);
        pousar(mergulho.x, y, escala);
        sombras.mover(mergulho.x, y, agora);
        cortarNaAgua(y, escala, linha);
        sol.current?.style.setProperty('--brilho', brilho.toFixed(3));
        quadro = requestAnimationFrame(passo);
        return;
      }

      // ── Brincando: na mão ou flutuando ──
      const a = arrasto.current;
      let virou = 0;
      // Segurando parado, carrega; mexeu ou largou, descarrega.
      carga = cargaDepois(carga, a ? agora - a.paradoDesde : null, dt);
      mostrarCarga(carga);
      if (carga >= 1 || sair.current) {
        arrasto.current = null;
        sombras.limpar();
        if (sair.current) {
          // Esc: volta direto, sem estouro
          carga = 0;
          mostrarCarga(0);
          volta = { desde: agora, x0: c.x, y0: c.y, escala0: 1 };
          mudarFase('voltando');
        } else {
          estouro = { desde: agora, x: c.x, y: c.y };
          c.vx = 0; c.vy = 0;
          setChoque({ x: c.x, y: c.y });
          somDoChoque();
          mudarFase('choque');
        }
        quadro = requestAnimationFrame(passo);
        return;
      }
      if (a) {
        // Segurando: colado no mouse; a velocidade é para o giro e o embalo ao largar.
        const nx = a.px - a.dx, ny = a.py - a.dy;
        if (dt > 0) { c.vx = (nx - c.x) / dt; c.vy = (ny - c.y) / dt; }
        c.x = nx;
        c.y = ny;
        // Em círculo: a direção do mouse foi virando desde o quadro passado, e o globo acelera.
        virou = a.virou;
        a.virou = 0;
      } else {
        // Largado: flutua com o embalo e vai parando, quicando nas bordas.
        const ar = Math.pow(AR, dt);
        c.vx *= ar;
        c.vy *= ar;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const r = RAIO_SOLTO;
        if (c.x - r < p.esq) { c.x = p.esq + r; c.vx = Math.abs(c.vx) * QUIQUE; }
        if (c.x + r > p.dir) { c.x = p.dir - r; c.vx = -Math.abs(c.vx) * QUIQUE; }
        if (c.y - r < p.cima) { c.y = p.cima + r; c.vy = Math.abs(c.vy) * QUIQUE; }
        if (c.y + r > p.baixo) { c.y = p.baixo - r; c.vy = -Math.abs(c.vy) * QUIQUE; }
        // Largado em cima do mar: o pôr do sol.
        if (carga === 0 && tocouNoMar(c.x, c.y, RAIO_SOLTO, Math.hypot(c.vx, c.vy), praiaDaVirada()?.mar() ?? null)) {
          mergulho = { desde: agora, x: c.x, y0: c.y, anoiteceu: false, amanheceu: false };
          c.vx = 0; c.vy = 0;
          mudarFase('mergulho');
          setPondo(true);
          quadro = requestAnimationFrame(passo);
          return;
        }
      }
      c.turbo = turboDepois(c.turbo, virou, dt);
      c.giro += (GIRO_BASE + Math.min(8, Math.hypot(c.vx, c.vy) / 160) + c.turbo) * dt;
      desenharSol(cx, c.giro, LADO_SOLTO, RAIO_SOLTO);
      acertarCoroas(agora);
      // Sai do lugar crescendo (do tamanho de preso ao de solto) no primeiro instante.
      const cresce = Math.min(1, (agora - inicio) / 260);
      pousar(c.x, c.y, ESCALA_PRESO + (1 - ESCALA_PRESO) * suave(cresce));
      sombras.mover(c.x, c.y, agora);
      if ((agora - inicio) / 1000 >= BRINCADEIRA_S) {
        arrasto.current = null;
        sombras.limpar();
        volta = { desde: agora, x0: c.x, y0: c.y, escala0: 1 };
        mudarFase('voltando');
      }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => {
      vivo = false;
      cancelAnimationFrame(quadro);
      window.removeEventListener('resize', remedir);
      sombras.limpar();
      // Saiu no meio do pôr do sol (trocou de página): a praia volta ao dia.
      if (mergulho) praiaDaVirada()?.entardecer(null);
    };
  }, [S, casa, aoTerminar, quieto]);

  // A dica: um pouco depois de puxar, diz como carregar e como sair; some sozinha.
  useEffect(() => {
    const a = window.setTimeout(() => setDica(true), DICA_DEPOIS_MS);
    const b = window.setTimeout(() => setDica(false), DICA_DEPOIS_MS + DICA_DURA_MS);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, []);

  // Esc: acaba a brincadeira (só enquanto brinca; no pôr do sol e na volta já está indo embora).
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && faseAtual.current === 'brincando') sair.current = true;
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  // O mouse, pela janela: o arrasto que começou no sol preso também passa por aqui.
  useEffect(() => {
    const mover = (ev: PointerEvent) => {
      const a = arrasto.current;
      if (!a) return;
      a.px = ev.clientX; a.py = ev.clientY;
      if (Math.hypot(ev.clientX - a.ancora.x, ev.clientY - a.ancora.y) > FOLGA_PARADO_PX) {
        a.ancora = { x: ev.clientX, y: ev.clientY };
        a.paradoDesde = performance.now();
      }
      const dx = ev.clientX - a.ultimo.x, dy = ev.clientY - a.ultimo.y;
      if (Math.hypot(dx, dy) >= PASSO_DO_RUMO) {
        const r = Math.atan2(dy, dx);
        if (a.rumo !== null) a.virou += desvioAngular(a.rumo, r);
        a.rumo = r;
        a.ultimo = { x: ev.clientX, y: ev.clientY };
      }
      const agora = performance.now();
      a.amostras.push({ x: ev.clientX, y: ev.clientY, t: agora });
      while (a.amostras.length > 2 && agora - a.amostras[0].t > 200) a.amostras.shift();
    };
    const soltar = () => {
      const a = arrasto.current;
      if (!a) return;
      arrasto.current = null;
      const v = velocidadeDoArremesso(a.amostras, performance.now(), VELOCIDADE_MAX);
      corpo.current.vx = v.vx;
      corpo.current.vy = v.vy;
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    return () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
  }, []);

  /** Pegar de novo o sol que está flutuando. */
  const aoApertar = (ev: PE) => {
    if (faseAtual.current !== 'brincando') return;
    ev.preventDefault();
    const c = corpo.current;
    arrasto.current = novoArrasto({ dx: ev.clientX - c.x, dy: ev.clientY - c.y, px: ev.clientX, py: ev.clientY });
  };

  const clareia = fase !== 'brincando';
  const t0 = `translate(${de.x}px, ${de.y}px) translate(-50%, -50%)`;
  return createPortal(
    <>
      <div ref={noite} className={cn('sl-noite', clareia && 'clareando', choque && 'estourou')} aria-hidden="true"
        style={{ width: 2 * S, height: 2 * S, transform: `translate(${de.x - S}px, ${de.y - S}px)` }} />
      <div ref={luz} className={cn('sl-luz', clareia && 'apagando', quieto && 'quieto')} aria-hidden="true" style={{ transform: `${t0} scale(.4)` }}>
        <div className="sl-luz-gira"><LuzDoSol /></div>
        <i className="sl-luz-branca" />
        <i className="sl-onda" /><i className="sl-onda b" />
      </div>
      {choque && (
        <>
          <div className="sl-clarao" aria-hidden="true" />
          <div className={cn('sl-choque', quieto && 'quieto')} aria-hidden="true"
            style={{ left: choque.x, top: choque.y, '--fim': ((2 * S) / 200).toFixed(2) } as CSSProperties}>
            <i /><i className="b" />
          </div>
        </>
      )}
      <div ref={sol} className={cn('sl-solto', fase === 'voltando' && 'voltando', pondo && 'pondo', quieto && 'quieto')} aria-hidden="true"
        style={{ width: LADO_SOLTO, height: LADO_SOLTO, transform: `${t0} scale(${ESCALA_PRESO})` }} onPointerDown={aoApertar}>
        <span className="sl-carga" />
        <Brilho solto />
        <canvas ref={tela} style={{ width: LADO_SOLTO, height: LADO_SOLTO }} />
        <Faiscas />
        {dica && fase === 'brincando' && (
          <span className="sl-dica">Segura parado pra soltar a energia ⚡<small>Esc sai da brincadeira</small></span>
        )}
      </div>
    </>,
    document.body,
  );
}

export function SolDaSaudacao() {
  const leve = useModoLeve();
  const [reduzido] = useState(movimentoReduzido);
  const parado = leve || reduzido;
  /** Quantas rajadas já saíram (a chave remonta a animação de cada uma). */
  const [rajada, setRajada] = useState(0);
  const janela = useRef<HTMLSpanElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const giro = useRef<Animation | null>(null);
  const giroPreso = useRef(0.3);
  const [solto, setSolto] = useState<{ de: Ponto; pega: Pegada } | null>(null);
  /** O aperto no sol preso, até virar puxão (ou clique). */
  const aperto = useRef<{ x0: number; y0: number; acabou: boolean } | null>(null);
  const [zoeira, setZoeira] = useState<{ texto: string; x: number; y: number; id: number } | null>(null);
  const zoeiraVez = useRef(-1);

  const soltarRajada = useCallback(() => setRajada(n => n + 1), []);

  // O pulinho do sol junto com cada rajada (sem remontar a tira).
  useEffect(() => {
    const el = janela.current;
    if (!rajada || !el || typeof el.animate !== 'function') return;
    el.animate(
      [{ transform: 'scale(1)' }, { transform: 'translateY(-2px) scale(1.14)', offset: 0.35 }, { transform: 'scale(1)' }],
      { duration: 600, easing: 'cubic-bezier(.3, 1.6, .5, 1)' },
    );
  }, [rajada]);

  useEffect(() => {
    if (!zoeira) return;
    const id = window.setTimeout(() => setZoeira(null), 3600);
    return () => window.clearTimeout(id);
  }, [zoeira]);

  // A rajada sorteada.
  useEffect(() => {
    if (parado || solto) return;
    let t = 0;
    const agendar = () => {
      t = window.setTimeout(() => {
        // Ninguém olhando: não gasta a rajada, só agenda a próxima.
        if (!ninguemOlhando()) soltarRajada();
        agendar();
      }, sortear());
    };
    agendar();
    return () => window.clearTimeout(t);
  }, [parado, solto, soltarRajada]);

  // O giro: a tira de quadros correndo atrás da janela (como a bola).
  useEffect(() => {
    const cv = tela.current;
    if (!cv) return;
    pintarTira(cv, Math.min(2, window.devicePixelRatio || 1), LADO, RAIO);
    const quadroDoGiro = (g: number) => Math.floor((tempoDoGiro(g) / CICLO_MS) * QUADROS_DO_CICLO);
    if (parado || typeof cv.animate !== 'function') {
      cv.style.transform = `translateX(${-quadroDoGiro(giroPreso.current) * LADO}px)`;
      return;
    }
    const a = cv.animate(
      [{ transform: 'translateX(0)' }, { transform: `translateX(${-LADO * QUADROS_DO_CICLO}px)` }],
      { duration: CICLO_MS, iterations: Infinity, easing: `steps(${QUADROS_DO_CICLO}, end)` },
    );
    a.currentTime = tempoDoGiro(giroPreso.current);
    giro.current = a;
    // Ninguém olhando, ou o sol fora da tela: a tira para onde está.
    let visivel = true;
    const conferir = () => { if (visivel && !ninguemOlhando()) a.play(); else a.pause(); };
    const pararDeOuvir = ouvirAtencao(conferir);
    const obs = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; conferir(); });
    obs.observe(cv.parentElement ?? cv);
    return () => { pararDeOuvir(); obs.disconnect(); a.cancel(); giro.current = null; };
  }, [parado]);

  const centro = useCallback((): Ponto => {
    const r = janela.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: 120 };
  }, []);

  const voltou = useCallback((g: number) => {
    giroPreso.current = g;
    const a = giro.current;
    if (a) a.currentTime = tempoDoGiro(g);
    setSolto(null);
  }, []);

  /** Descansando: ele faz que não (balança de lado) e solta uma zoeira. */
  const recusar = useCallback(() => {
    const el = janela.current;
    if (el && typeof el.animate === 'function') {
      el.animate(
        [{ transform: 'none' }, { transform: 'translateX(-4px) rotate(-8deg)' }, { transform: 'translateX(4px) rotate(8deg)' },
          { transform: 'translateX(-3px) rotate(-5deg)' }, { transform: 'translateX(2px) rotate(3deg)' }, { transform: 'none' }],
        { duration: 650, easing: 'ease-out' },
      );
    }
    const c = centro();
    const i = sortearZoeira(zoeiraVez.current, Math.random());
    zoeiraVez.current = i;
    setZoeira({ texto: ZOEIRAS_DO_SOL[i], x: c.x + 24, y: c.y - 46, id: Date.now() });
  }, [centro]);

  // O aperto no sol preso: puxou, ele sai na mão (ou recusa, descansando); só clicou, rajada.
  useEffect(() => {
    const mover = (ev: PointerEvent) => {
      const p = aperto.current;
      if (!p || p.acabou || Math.hypot(ev.clientX - p.x0, ev.clientY - p.y0) < CLIQUE_PX) return;
      if (descansando(Date.now(), brincouEm())) {
        p.acabou = true;
        recusar();
        return;
      }
      aperto.current = null;
      marcarBrincou();
      const c = centro();
      setSolto({ de: c, pega: { dx: p.x0 - c.x, dy: p.y0 - c.y, px: ev.clientX, py: ev.clientY } });
    };
    const soltar = () => {
      const p = aperto.current;
      if (!p) return;
      aperto.current = null;
      if (!p.acabou && !parado) soltarRajada();
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    return () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
  }, [centro, parado, soltarRajada, recusar]);

  const aoApertar = (ev: PE) => {
    if (solto) return;
    ev.preventDefault();
    aperto.current = { x0: ev.clientX, y0: ev.clientY, acabou: false };
  };

  return (
    <span
      className={cn('sl-sol', parado && 'parado', solto && 'fora')}
      style={{ width: LADO, height: LADO, marginTop: -SOBRA, marginBottom: -SOBRA }}
      aria-hidden="true"
    >
      {rajada > 0 && !parado && !solto && <span key={`r${rajada}`} className="sl-rajada"><Rajada /></span>}
      <Brilho />
      <span ref={janela} className="sl-janela" onPointerDown={aoApertar}>
        <canvas ref={tela} style={{ width: LADO * QUADROS_DO_CICLO, height: LADO }} />
      </span>
      <span className="sl-reflexo"><Reflexo /></span>
      {solto && <SolSolto de={solto.de} pega={solto.pega} casa={centro} aoTerminar={voltou} quieto={parado} />}
      {zoeira && createPortal(
        <div key={zoeira.id} className="nt-bola-zoeira" style={{ left: zoeira.x, top: zoeira.y }} role="status">
          <span className="nt-bola-zoeira-estrela" aria-hidden="true">✦</span>
          <span className="nt-bola-zoeira-estrela outra" aria-hidden="true">✦</span>
          {zoeira.texto}
        </div>,
        document.body,
      )}
    </span>
  );
}
