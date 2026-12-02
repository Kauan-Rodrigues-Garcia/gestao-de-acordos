import type { ReactElement, ReactNode } from 'react';
import { useFotosResolvidas } from '../../trem/passageiros';

/*
 * Os modelos da foto da cabine (Cleber, 01/12/2026: «uma imagem muito bem
 * feita, como uma tela de carregamento, um wallpaper com a foto do pessoal;
 * os dois como bonequinhos numa roda-gigante fazendo um gesto; uma mais fofa,
 * uma mais séria, poses engraçadas, frases engraçadas»).
 *
 * Quatro modelos, num SVG de 1600 × 900 (o formato de papel de parede):
 *
 *   fofo     — a cabine rosa no céu do entardecer, os dois sentadinhos lá
 *              dentro (um faz coração, o outro acena), corações e estrelas.
 *   estreia  — o cartaz de estreia: azul-marinho e dourado, art déco, os dois
 *              retratos com aro de ouro, «&» no meio e os nomes em caixa-alta.
 *   gibi     — o quadrinho: fundo de raios amarelos e retícula, a cabine
 *              balançando, um apavorado e o outro de óculos escuros, com os
 *              balões de fala.
 *   festa    — a polaroid da virada: fogos, confete, varal de luzes, os dois
 *              de chapéu de festa fazendo selfie, e o «2027» dourado.
 *
 * A semente da foto (`combinado.ts`) escolhe o modelo, a frase e quem fica de
 * cada lado: cada foto sai diferente, e igual nas duas telas. Tudo é desenho
 * (nada de imagem de fora), com as fontes do sistema — para o SVG virar PNG no
 * download (`imagem.ts`) do mesmo jeito que aparece na tela.
 */

export const LARGURA_FOTO = 1600;
export const ALTURA_FOTO = 900;

export interface PessoaDaFoto { id: string; nome: string; foto: string | null; setor: string | null }

export interface DadosDaFoto {
  semente: number;
  /** A cabine (0 a 7) e a chave da volta em que a foto foi tirada. */
  cabine: number;
  chave: number;
  /** Quando (ms). */
  quando: number;
  /** Os dois da cabine (em qualquer ordem: a semente decide o lado). */
  pessoas: readonly [PessoaDaFoto, PessoaDaFoto];
}

export const MODELOS = ['fofo', 'estreia', 'gibi', 'festa'] as const;
export type Modelo = (typeof MODELOS)[number];
export const NOME_DO_MODELO: Record<Modelo, string> = { fofo: 'Fofinha', estreia: 'Estreia', gibi: 'Gibi', festa: 'Festa da virada' };

export const FRASES_FOFAS = [
  'Dupla mais fofa da roda-gigante',
  'Juntinhos até lá em cima',
  'Parceria que nem a roda-gigante para',
  'A cabine mais querida do setor',
  'Melhor dupla de 2026, rumo a 2027',
] as const;
export const FRASES_SERIAS = [
  'Dois nomes, uma cabine e um ano inteiro pela frente.',
  'Do alto da roda, a vista de 2027 é melhor.',
  'Uma volta completa. Um ano completo. Rumo a 2027.',
  'Registro oficial da dupla que fechou 2026 lá em cima.',
  'Parceria de quem bate meta e ainda tem tempo para a foto.',
] as const;
/** As falas do gibi: a do apavorado e a do tranquilo. */
export const FALAS_DO_GIBI: readonly (readonly [string, string])[] = [
  ['SOCORRO, É MUITO ALTO!', 'Relaxa. Alto mesmo é a meta de dezembro.'],
  ['TÔ VENDO MINHA CASA DAQUI!', 'Eu tô vendo o relatório de amanhã.'],
  ['QUEM BOTOU A GENTE AQUI?!', 'O sorteio. Aceita que dói menos.'],
  ['E SE A RODA PARAR?!', 'Aí a gente liga pro cliente daqui mesmo.'],
  ['ME SEGURA QUE EU VOU CAIR!', 'Calma, é só mais uma volta. Igual dezembro.'],
] as const;
export const FRASES_DA_FESTA = [
  'Primeira foto de 2027 (adiantada!)',
  'Bora que 2027 é nosso!',
  'A contagem regressiva começou aqui',
  'Prometemos: em 2027 a gente volta pra roda!',
  'Brindando 2027 lá do alto',
] as const;

const FRASES: Record<Modelo, number> = {
  fofo: FRASES_FOFAS.length, estreia: FRASES_SERIAS.length, gibi: FALAS_DO_GIBI.length, festa: FRASES_DA_FESTA.length,
};

export interface Escolha { modelo: Modelo; frase: number; trocar: boolean }

/** O que a semente escolhe: o modelo, a frase e se os dois trocam de lado. */
export function escolhaDaFoto(semente: number): Escolha {
  const modelo = MODELOS[semente % MODELOS.length];
  return { modelo, frase: Math.floor(semente / 7) % FRASES[modelo], trocar: Math.floor(semente / 131) % 2 === 1 };
}

// ── Ajudantes ────────────────────────────────────────────────────────────────

const F_REDONDA = "'Segoe UI', 'Trebuchet MS', system-ui, sans-serif";
const F_SERIFA = "Georgia, 'Times New Roman', serif";
const F_GIBI = "'Comic Sans MS', 'Segoe Print', 'Trebuchet MS', cursive";
const F_MAO = "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive";
const F_PESADA = "'Arial Black', 'Segoe UI Black', Impact, sans-serif";
const TINTA = '#2A2530';

/** Um sorteio fixo pela semente (as estrelas e o confete não mudam de lugar). */
function sorteio(semente: number) {
  let s = (semente % 233280) || 7;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;
const iniciais = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const dataCurta = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** Quebra o texto em linhas de até `max` letras (sem cortar palavra). */
export function quebrar(texto: string, max: number): string[] {
  const linhas: string[] = [];
  let linha = '';
  for (const p of texto.split(/\s+/)) {
    if (linha && (linha + ' ' + p).length > max) { linhas.push(linha); linha = p; }
    else linha = linha ? `${linha} ${p}` : p;
  }
  if (linha) linhas.push(linha);
  return linhas;
}

/** Uma estrelinha de quatro pontas. */
const brilho = (x: number, y: number, r: number) =>
  `M${x} ${y - r} Q${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y} Q${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r} Q${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y} Q${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r} Z`;

/** Um coração com a ponta em (`x`, `y` + r). */
const coracao = (x: number, y: number, r: number) =>
  `M${x} ${y + r} C${x - r * 1.6} ${y - r * 0.1} ${x - r * 0.9} ${y - r * 1.3} ${x} ${y - r * 0.45} C${x + r * 0.9} ${y - r * 1.3} ${x + r * 1.6} ${y - r * 0.1} ${x} ${y + r} Z`;

// ── Os bonequinhos ───────────────────────────────────────────────────────────

type Pose = 'tchau' | 'vitoria' | 'coracao' | 'joinha' | 'susto' | 'relax' | 'selfie';
type Braco = [cotovelo: [number, number], mao: [number, number]];

/** Os braços de cada pose (cotovelo e mão), em raios da cabeça a partir do centro dela: [esquerdo da tela, direito]. */
const POSES: Record<Pose, [Braco, Braco]> = {
  tchau: [[[-1.05, 1.85], [-0.7, 2.45]], [[1.4, 0.95], [1.5, -0.25]]],
  vitoria: [[[-1.35, 0.75], [-1.6, -0.35]], [[1.35, 0.75], [1.6, -0.35]]],
  coracao: [[[-1.3, 0.25], [-0.34, -1.12]], [[1.3, 0.25], [0.34, -1.12]]],
  joinha: [[[-1.15, 1.8], [-0.55, 2.1]], [[1.35, 1.65], [1.6, 0.95]]],
  susto: [[[-1.5, 0.55], [-1.85, -0.55]], [[1.5, 0.55], [1.85, -0.55]]],
  relax: [[[-1.3, -0.25], [-0.55, -0.4]], [[1.3, -0.25], [0.55, -0.4]]],
  selfie: [[[-1.1, 1.85], [-0.5, 2.05]], [[1.55, 0.45], [2.15, -0.45]]],
};

function Boneco({ p, x, y, r, pessoa, href, pose, camisa, chapeu, oculos, suor, anel = '#FFFFFF' }: {
  p: string; x: number; y: number; r: number; pessoa: PessoaDaFoto; href: string | null; pose: Pose; camisa: string;
  chapeu?: string; oculos?: boolean; suor?: boolean; anel?: string;
}) {
  const ombro = (lado: -1 | 1): [number, number] => [x + lado * r * 0.72, y + r * 1.22];
  const braco = (lado: -1 | 1, [[cx, cy], [mx, my]]: Braco) => {
    const [sx, sy] = ombro(lado);
    return `M${sx} ${sy} L${x + cx * r} ${y + cy * r} L${x + mx * r} ${y + my * r}`;
  };
  const [be, bd] = POSES[pose];
  const id = `${p}-cab-${pessoa.id.replace(/[^a-z0-9]/gi, '')}`;
  const bracos = (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={braco(-1, be)} stroke={TINTA} strokeWidth={r * 0.42} />
      <path d={braco(1, bd)} stroke={TINTA} strokeWidth={r * 0.42} />
      <path d={braco(-1, be)} stroke={camisa} strokeWidth={r * 0.3} />
      <path d={braco(1, bd)} stroke={camisa} strokeWidth={r * 0.3} />
    </g>
  );
  const mao = ([mx, my]: [number, number], lado: -1 | 1, k: number) => {
    const hx = x + mx * r, hy = y + my * r;
    return (
      <g key={k}>
        <circle cx={hx} cy={hy} r={r * 0.25} fill="#FFFFFF" stroke={TINTA} strokeWidth={r * 0.06} />
        {pose === 'joinha' && lado === 1 && <ellipse cx={hx + r * 0.02} cy={hy - r * 0.3} rx={r * 0.09} ry={r * 0.17} fill="#FFFFFF" stroke={TINTA} strokeWidth={r * 0.05} />}
        {pose === 'susto' && [-0.5, 0, 0.5].map(a => (
          <path key={a} d={`M${hx + Math.sin(a) * r * 0.25} ${hy - Math.cos(a) * r * 0.25} l${Math.sin(a) * r * 0.16} ${-Math.cos(a) * r * 0.16}`} stroke={TINTA} strokeWidth={r * 0.06} strokeLinecap="round" />
        ))}
      </g>
    );
  };
  const tronco = (
    <g>
      <path d={`M${x - r * 0.8} ${y + r * 1.05} Q${x} ${y + r * 0.78} ${x + r * 0.8} ${y + r * 1.05} L${x + r * 0.98} ${y + r * 2.6} Q${x} ${y + r * 2.8} ${x - r * 0.98} ${y + r * 2.6} Z`}
        fill={camisa} stroke={TINTA} strokeWidth={r * 0.07} strokeLinejoin="round" />
      {/* a gola e um botão */}
      <path d={`M${x - r * 0.28} ${y + r * 0.92} L${x} ${y + r * 1.28} L${x + r * 0.28} ${y + r * 0.92}`} fill="#FFFFFF" stroke={TINTA} strokeWidth={r * 0.05} strokeLinejoin="round" />
      <circle cx={x} cy={y + r * 1.65} r={r * 0.06} fill={TINTA} opacity={0.5} />
    </g>
  );
  return (
    <g>
      <defs><clipPath id={id}><circle cx={x} cy={y} r={r} /></clipPath></defs>
      {pose === 'relax' ? <>{bracos}{tronco}</> : <>{tronco}{bracos}</>}
      {/* a cabeça: a foto de perfil num aro */}
      <circle cx={x} cy={y} r={r + r * 0.1} fill={TINTA} />
      <circle cx={x} cy={y} r={r + r * 0.05} fill={anel} />
      <circle cx={x} cy={y} r={r} fill="#E9DDF7" />
      {href
        ? <image href={href} x={x - r} y={y - r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
        : <text x={x} y={y + r * 0.22} textAnchor="middle" fontSize={r * 0.66} fontWeight={800} fill="#6A5A86" fontFamily={F_REDONDA}>{iniciais(pessoa.nome)}</text>}
      {pose !== 'relax' && <>{mao(be[1], -1, 0)}{mao(bd[1], 1, 1)}</>}
      {pose === 'coracao' && <path d={coracao(x, y - r * 1.25, r * 0.22)} fill="#FF5C8A" stroke={TINTA} strokeWidth={r * 0.04} />}
      {pose === 'selfie' && (
        <g transform={`rotate(-20 ${x + 2.15 * r} ${y - 0.45 * r})`}>
          <rect x={x + 2.15 * r - r * 0.2} y={y - 0.45 * r - r * 0.62} width={r * 0.4} height={r * 0.7} rx={r * 0.08} fill="#1C2236" stroke={TINTA} strokeWidth={r * 0.05} />
          <circle cx={x + 2.15 * r} cy={y - 0.45 * r - r * 0.5} r={r * 0.05} fill="#7FD0FF" />
        </g>
      )}
      {chapeu && (
        <g transform={`rotate(-14 ${x} ${y - r})`}>
          <path d={`M${x - r * 0.42} ${y - r * 0.82} L${x} ${y - r * 1.85} L${x + r * 0.42} ${y - r * 0.82} Z`} fill={chapeu} stroke={TINTA} strokeWidth={r * 0.05} strokeLinejoin="round" />
          <path d={`M${x - r * 0.28} ${y - r * 1.1} L${x + r * 0.3} ${y - r * 1.04} M${x - r * 0.16} ${y - r * 1.4} L${x + r * 0.18} ${y - r * 1.36}`} stroke="#FFFFFF" strokeWidth={r * 0.08} strokeLinecap="round" />
          <circle cx={x} cy={y - r * 1.88} r={r * 0.13} fill="#FFD23F" stroke={TINTA} strokeWidth={r * 0.04} />
        </g>
      )}
      {oculos && (
        <g>
          <path d={`M${x - r * 0.78} ${y - r * 0.22} H${x + r * 0.78}`} stroke={TINTA} strokeWidth={r * 0.08} />
          <rect x={x - r * 0.72} y={y - r * 0.3} width={r * 0.6} height={r * 0.36} rx={r * 0.14} fill="#141026" stroke={TINTA} strokeWidth={r * 0.05} />
          <rect x={x + r * 0.12} y={y - r * 0.3} width={r * 0.6} height={r * 0.36} rx={r * 0.14} fill="#141026" stroke={TINTA} strokeWidth={r * 0.05} />
          <path d={`M${x - r * 0.62} ${y - r * 0.2} l${r * 0.18} 0 M${x + r * 0.22} ${y - r * 0.2} l${r * 0.18} 0`} stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={r * 0.06} strokeLinecap="round" />
        </g>
      )}
      {suor && [[1.1, -0.6, 0.16], [1.3, -0.2, 0.12], [-1.15, -0.5, 0.13]].map(([dx, dy, s], k) => (
        <path key={k} d={`M${x + dx * r} ${y + dy * r - s * r * 1.6} Q${x + dx * r + s * r} ${y + dy * r} ${x + dx * r} ${y + dy * r + s * r * 0.4} Q${x + dx * r - s * r} ${y + dy * r} ${x + dx * r} ${y + dy * r - s * r * 1.6} Z`}
          fill="#8FD8FF" stroke={TINTA} strokeWidth={r * 0.035} />
      ))}
    </g>
  );
}

/** Texto com contorno (o traço por baixo do preenchimento). */
function Texto({ x, y, children, tam, cor = '#FFFFFF', contorno, peso = 900, fonte = F_REDONDA, ancora = 'middle', espaco = 0, italico }: {
  x: number; y: number; children: ReactNode; tam: number; cor?: string; contorno?: string; peso?: number; fonte?: string;
  ancora?: 'start' | 'middle' | 'end'; espaco?: number; italico?: boolean;
}) {
  return (
    <text x={x} y={y} textAnchor={ancora} fontSize={tam} fontWeight={peso} fill={cor} fontFamily={fonte} letterSpacing={espaco}
      fontStyle={italico ? 'italic' : undefined}
      stroke={contorno} strokeWidth={contorno ? tam * 0.16 : undefined} strokeLinejoin="round" paintOrder="stroke">
      {children}
    </text>
  );
}

/** A roda-gigante de fundo: aro, raios e luzinhas (só traço). */
function RodaDeFundo({ cx, cy, r, cor, opacidade, luzes }: { cx: number; cy: number; r: number; cor: string; opacidade: number; luzes?: readonly string[] }) {
  return (
    <g opacity={opacidade}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={cor} strokeWidth={r * 0.025} />
      <circle cx={cx} cy={cy} r={r * 0.88} fill="none" stroke={cor} strokeWidth={r * 0.012} />
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return <path key={i} d={`M${cx} ${cy} L${cx + Math.sin(a) * r} ${cy - Math.cos(a) * r}`} stroke={cor} strokeWidth={r * 0.008} />;
      })}
      <circle cx={cx} cy={cy} r={r * 0.08} fill={cor} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <rect key={i} x={cx + Math.sin(a) * r - r * 0.05} y={cy - Math.cos(a) * r} width={r * 0.1} height={r * 0.08} rx={r * 0.02} fill={cor} />;
      })}
      {luzes && Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        return <circle key={i} cx={cx + Math.sin(a) * r * 0.94} cy={cy - Math.cos(a) * r * 0.94} r={r * 0.012} fill={luzes[i % luzes.length]} />;
      })}
    </g>
  );
}

interface Montagem { p: string; d: DadosDaFoto; hrefs: readonly [string | null, string | null]; frase: number; esq: PessoaDaFoto; dir: PessoaDaFoto; hEsq: string | null; hDir: string | null }

const rodape = (d: DadosDaFoto, setor: string | null) => [`Cabine ${d.cabine + 1}`, setor, dataCurta(d.quando)].filter(Boolean).join('  ·  ');

// ── 1. Fofo ──────────────────────────────────────────────────────────────────

function Fofo({ p, d, frase, esq, dir, hEsq, hDir }: Montagem) {
  const sorte = sorteio(d.semente);
  const estrelas = Array.from({ length: 46 }, () => ({ x: sorte() * 1600, y: sorte() * 420, r: 1.5 + sorte() * 3 }));
  const linhas = quebrar(FRASES_FOFAS[frase], 14);
  const setor = esq.setor ?? dir.setor;
  return (
    <>
      <defs>
        <linearGradient id={`${p}-ceu`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2E2A63" /><stop offset=".42" stopColor="#7A5BA8" /><stop offset=".74" stopColor="#F29CB7" /><stop offset="1" stopColor="#FFD3A1" />
        </linearGradient>
        <linearGradient id={`${p}-casco`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFC2D3" /><stop offset="1" stopColor="#F27BA0" />
        </linearGradient>
        <radialGradient id={`${p}-janela`} cx=".5" cy=".55" r=".7">
          <stop offset="0" stopColor="#FFFBEF" /><stop offset="1" stopColor="#FFDFA6" />
        </radialGradient>
        <clipPath id={`${p}-dentro`}><rect x={530} y={340} width={460} height={268} rx={40} /></clipPath>
        <mask id={`${p}-lua`}>
          <rect width={1600} height={900} fill="#FFFFFF" />
          <circle cx={222} cy={128} r={58} fill="#000000" />
        </mask>
      </defs>
      <rect width={1600} height={900} fill={`url(#${p}-ceu)`} />
      {estrelas.map((e, i) => (i % 6 === 0
        ? <path key={i} d={brilho(e.x, e.y, e.r * 3.2)} fill="#FFF6D6" opacity={0.9} />
        : <circle key={i} cx={e.x} cy={e.y} r={e.r} fill="#FFFFFF" opacity={0.75} />))}
      <circle cx={190} cy={150} r={64} fill="#FFF1BE" mask={`url(#${p}-lua)`} />
      <RodaDeFundo cx={1310} cy={600} r={390} cor="#FFFFFF" opacidade={0.2} luzes={['#FFE58A', '#FF9AD0', '#9BE8FF']} />
      {/* as nuvens do pé */}
      {[[120, 860, 190], [380, 900, 220], [700, 880, 200], [1010, 905, 230], [1330, 870, 210], [1560, 900, 180]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.42} fill="#FFFFFF" opacity={0.5} />
      ))}
      {/* a cabine: o braço, o telhado com as lâmpadas, o casco e a janela com os dois */}
      <path d="M760 -10 V168" stroke={TINTA} strokeWidth={30} strokeLinecap="round" />
      <path d="M760 -10 V168" stroke="#F2C14E" strokeWidth={18} strokeLinecap="round" />
      <path d="M470 304 Q760 120 1050 304 Z" fill="#FF8FB1" stroke={TINTA} strokeWidth={8} strokeLinejoin="round" />
      <path d="M560 262 Q760 160 960 262" fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={10} strokeLinecap="round" />
      <circle cx={760} cy={170} r={22} fill="#F2C14E" stroke={TINTA} strokeWidth={6} />
      <rect x={480} y={288} width={560} height={30} rx={15} fill="#F2C14E" stroke={TINTA} strokeWidth={6} />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={510 + i * 45.5} cy={303} r={7} fill={i % 2 ? '#FFFFFF' : '#FF5C8A'} stroke={TINTA} strokeWidth={2.5} />)}
      <rect x={490} y={316} width={540} height={400} rx={60} fill={`url(#${p}-casco)`} stroke={TINTA} strokeWidth={8} />
      <rect x={530} y={340} width={460} height={268} rx={40} fill={`url(#${p}-janela)`} />
      <g clipPath={`url(#${p}-dentro)`}>
        <Boneco p={p} x={665} y={455} r={76} pessoa={esq} href={hEsq} pose="coracao" camisa="#8E5BD6" />
        <Boneco p={p} x={865} y={455} r={76} pessoa={dir} href={hDir} pose="tchau" camisa="#3F9FE0" />
      </g>
      <rect x={530} y={340} width={460} height={268} rx={40} fill="none" stroke="#FFFFFF" strokeWidth={10} />
      <rect x={530} y={340} width={460} height={268} rx={40} fill="none" stroke={TINTA} strokeWidth={5} />
      <path d="M560 370 L640 370 L572 470 Z" fill="#FFFFFF" opacity={0.28} />
      {/* o emblema da cabine */}
      <circle cx={760} cy={664} r={34} fill="#F2C14E" stroke={TINTA} strokeWidth={6} />
      <Texto x={760} y={679} tam={40} cor={TINTA}>{d.cabine + 1}</Texto>
      {[600, 920].map(x => <path key={x} d={coracao(x, 660, 18)} fill="#FF5C8A" stroke={TINTA} strokeWidth={4} />)}
      {/* corações e brilhos no ar */}
      {[[400, 470, 26], [1110, 420, 22], [1180, 560, 16], [350, 640, 18], [1090, 700, 14]].map(([x, y, r], i) => (
        <path key={i} d={coracao(x, y, r)} fill={i % 2 ? '#FFB3C7' : '#FF5C8A'} stroke={TINTA} strokeWidth={4} transform={`rotate(${i % 2 ? 12 : -10} ${x} ${y})`} />
      ))}
      {/* a faixa com os nomes */}
      <path d="M440 770 L1080 770 L1050 812 L1080 854 L440 854 L470 812 Z" fill="#FF5C8A" stroke={TINTA} strokeWidth={7} strokeLinejoin="round" />
      <Texto x={760} y={829} tam={50} contorno={TINTA}>{primeiroNome(esq.nome)} & {primeiroNome(dir.nome)}</Texto>
      {/* a frase, à direita, e o selo */}
      <rect x={1150} y={120} width={340} height={52} rx={26} fill="#FFFFFF" opacity={0.92} stroke={TINTA} strokeWidth={4} />
      <Texto x={1320} y={156} tam={26} cor="#C2416B" peso={800} espaco={2}>RODA-GIGANTE 2027</Texto>
      {linhas.map((l, i) => <Texto key={i} x={1320} y={262 + i * 70} tam={58} contorno={TINTA}>{l}</Texto>)}
      <Texto x={1320} y={262 + linhas.length * 70 + 4} tam={28} peso={700} cor="#FFF1BE">{rodape(d, setor)}</Texto>
    </>
  );
}

// ── 2. Estreia ───────────────────────────────────────────────────────────────

function Estreia({ p, d, frase, esq, dir, hEsq, hDir }: Montagem) {
  const ouro = `url(#${p}-ouro)`;
  const leque = (cx: number, cy: number, giro: number) => (
    <g transform={`rotate(${giro} ${cx} ${cy})`} stroke="#E6C36A" strokeWidth={2}>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * (Math.PI / 2);
        return <path key={i} d={`M${cx} ${cy} L${cx + Math.cos(a) * 92} ${cy + Math.sin(a) * 92}`} />;
      })}
      <path d={`M${cx + 92} ${cy} A92 92 0 0 1 ${cx} ${cy + 92}`} fill="none" />
      <path d={`M${cx + 60} ${cy} A60 60 0 0 1 ${cx} ${cy + 60}`} fill="none" />
    </g>
  );
  const fogo = (cx: number, cy: number, r: number) => (
    <g stroke="#E6C36A" strokeWidth={2.4} strokeLinecap="round" opacity={0.7}>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return <path key={i} d={`M${cx + Math.cos(a) * r * 0.35} ${cy + Math.sin(a) * r * 0.35} L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`} />;
      })}
    </g>
  );
  const retrato = (x: number, pessoa: PessoaDaFoto, href: string | null, k: string) => (
    <g>
      <defs><clipPath id={`${p}-r${k}`}><circle cx={x} cy={420} r={150} /></clipPath></defs>
      <circle cx={x} cy={420} r={176} fill="none" stroke="#E6C36A" strokeWidth={1.6} />
      <circle cx={x} cy={420} r={164} fill="#0A0F24" stroke={ouro} strokeWidth={10} />
      {href
        ? <image href={href} x={x - 150} y={270} width={300} height={300} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${p}-r${k})`} />
        : <><circle cx={x} cy={420} r={150} fill="#1B2550" /><Texto x={x} y={455} tam={100} fonte={F_SERIFA} cor="#E6C36A" peso={700}>{iniciais(pessoa.nome)}</Texto></>}
      {[-1, 1].map(l => <path key={l} d={brilho(x + l * 150, 420 - 120, 12)} fill="#FFF1BE" />)}
      <Texto x={x} y={650} tam={52} fonte={F_SERIFA} peso={700} espaco={8}>{primeiroNome(pessoa.nome).toUpperCase()}</Texto>
      <Texto x={x} y={692} tam={22} fonte={F_REDONDA} peso={700} cor="#E6C36A" espaco={6}>{(pessoa.setor ?? 'SEM SETOR').toUpperCase()}</Texto>
    </g>
  );
  return (
    <>
      <defs>
        <radialGradient id={`${p}-fundo`} cx=".5" cy=".42" r=".75">
          <stop offset="0" stopColor="#1F2A5A" /><stop offset=".55" stopColor="#0B1128" /><stop offset="1" stopColor="#04060F" />
        </radialGradient>
        <linearGradient id={`${p}-ouro`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF1BE" /><stop offset=".45" stopColor="#E6C36A" /><stop offset="1" stopColor="#A9802A" />
        </linearGradient>
        <linearGradient id={`${p}-foco`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".12" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={1600} height={900} fill={`url(#${p}-fundo)`} />
      <path d="M120 0 L260 0 L720 900 L380 900 Z" fill={`url(#${p}-foco)`} />
      <path d="M1340 0 L1480 0 L1220 900 L880 900 Z" fill={`url(#${p}-foco)`} />
      <RodaDeFundo cx={800} cy={430} r={330} cor="#E6C36A" opacidade={0.2} />
      {fogo(250, 230, 80)}{fogo(1360, 210, 70)}{fogo(1450, 380, 40)}{fogo(150, 420, 44)}
      {/* a moldura art déco */}
      <rect x={34} y={34} width={1532} height={832} fill="none" stroke={ouro} strokeWidth={4} />
      <rect x={52} y={52} width={1496} height={796} fill="none" stroke="#E6C36A" strokeWidth={1.4} />
      {leque(52, 52, 0)}{leque(1548, 52, 90)}{leque(1548, 848, 180)}{leque(52, 848, 270)}
      <Texto x={800} y={124} tam={30} cor="#E6C36A" peso={800} espaco={12}>★  RODA-GIGANTE DA VIRADA  ★</Texto>
      <Texto x={800} y={170} tam={30} fonte={F_SERIFA} peso={400} italico cor="#FFFFFF">apresenta</Texto>
      {retrato(520, esq, hEsq, 'a')}
      {retrato(1080, dir, hDir, 'b')}
      <Texto x={800} y={470} tam={150} fonte={F_SERIFA} italico peso={400} cor={ouro}>&</Texto>
      <Texto x={800} y={772} tam={40} fonte={F_SERIFA} italico peso={400}>«{FRASES_SERIAS[frase]}»</Texto>
      <path d="M560 806 H770 M830 806 H1040" stroke="#E6C36A" strokeWidth={1.6} />
      <path d="M800 794 L812 806 L800 818 L788 806 Z" fill="#E6C36A" />
      <Texto x={800} y={850} tam={22} cor="#E6C36A" peso={700} espaco={8}>
        {`CABINE ${doisDigitos(d.cabine + 1)}  ·  ${dataCurta(d.quando).replace(/\//g, '.')}  ·  RUMO A 2027`}
      </Texto>
    </>
  );
}

// ── 3. Gibi ──────────────────────────────────────────────────────────────────

function Gibi({ p, d, frase, esq, dir, hEsq, hDir }: Montagem) {
  const [grito, resposta] = FALAS_DO_GIBI[frase];
  const raios = Array.from({ length: 28 }, (_, i) => {
    const a1 = (i / 28) * Math.PI * 2, a2 = ((i + 0.5) / 28) * Math.PI * 2;
    return `M800 430 L${800 + Math.cos(a1) * 1400} ${430 + Math.sin(a1) * 1400} L${800 + Math.cos(a2) * 1400} ${430 + Math.sin(a2) * 1400} Z`;
  }).join(' ');
  // o balão do grito: uma explosão de pontas
  const explosao = (cx: number, cy: number, rx: number, ry: number, n: number) => Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? 0.8 : 1.08;
    return `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rx * k).toFixed(1)} ${(cy + Math.sin(a) * ry * k).toFixed(1)}`;
  }).join(' ') + ' Z';
  const linhasGrito = quebrar(grito, 14), linhasResposta = quebrar(resposta, 22);
  const setor = esq.setor ?? dir.setor;
  return (
    <>
      <defs>
        <pattern id={`${p}-reticula`} width={22} height={22} patternUnits="userSpaceOnUse">
          <circle cx={11} cy={11} r={4} fill="#E39B00" />
        </pattern>
        <radialGradient id={`${p}-borda`} cx=".5" cy=".48" r=".7">
          <stop offset=".35" stopColor="#FFFFFF" stopOpacity="0" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="1" />
        </radialGradient>
        <mask id={`${p}-so-borda`}><rect width={1600} height={900} fill={`url(#${p}-borda)`} /></mask>
        <clipPath id={`${p}-dentro`}><rect x={610} y={420} width={380} height={210} rx={30} /></clipPath>
      </defs>
      <rect width={1600} height={900} fill="#FFD23F" />
      <path d={raios} fill="#FFBE0B" />
      <rect width={1600} height={900} fill={`url(#${p}-reticula)`} opacity={0.4} mask={`url(#${p}-so-borda)`} />
      {/* a cabine, balançando */}
      <g transform="translate(800 520) scale(1.3) translate(-800 -470) rotate(-7 800 300)">
        <path d="M800 -20 V300" stroke={TINTA} strokeWidth={22} strokeLinecap="round" />
        {[[-1, 0], [1, 0]].map(([l], i) => <path key={i} d={`M${800 + l * 260} 240 Q${800 + l * 300} 300 ${800 + l * 260} 360`} stroke={TINTA} strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.75} />)}
        <path d="M570 400 Q800 250 1030 400 Z" fill="#E0464B" stroke={TINTA} strokeWidth={9} strokeLinejoin="round" />
        <circle cx={800} cy={300} r={20} fill="#FFD23F" stroke={TINTA} strokeWidth={7} />
        <rect x={580} y={396} width={440} height={300} rx={46} fill="#2FB5B0" stroke={TINTA} strokeWidth={9} />
        <rect x={610} y={420} width={380} height={210} rx={30} fill="#FFF6DC" />
        <g clipPath={`url(#${p}-dentro)`}>
          <Boneco p={p} x={705} y={520} r={70} pessoa={esq} href={hEsq} pose="susto" camisa="#E06AA8" suor />
          <Boneco p={p} x={900} y={520} r={70} pessoa={dir} href={hDir} pose="relax" camisa="#3F6FE0" oculos />
        </g>
        <rect x={610} y={420} width={380} height={210} rx={30} fill="none" stroke={TINTA} strokeWidth={8} />
        <Texto x={800} y={678} tam={36} cor="#FFD23F" contorno={TINTA} fonte={F_PESADA}>{`Nº ${d.cabine + 1}`}</Texto>
      </g>
      {/* os balões */}
      <path d={explosao(330, 200, 285, 150, 13)} fill="#FFFFFF" stroke={TINTA} strokeWidth={8} strokeLinejoin="round" />
      <path d="M470 320 L620 430 L410 330 Z" fill="#FFFFFF" stroke={TINTA} strokeWidth={8} strokeLinejoin="round" />
      <path d="M455 312 L420 330" stroke="#FFFFFF" strokeWidth={12} />
      {linhasGrito.map((l, i) => <Texto key={i} x={330} y={200 - (linhasGrito.length - 1) * 26 + i * 54 + 16} tam={48} cor={TINTA} fonte={F_GIBI} peso={900}>{l}</Texto>)}
      <ellipse cx={1250} cy={190} rx={300} ry={128} fill="#FFFFFF" stroke={TINTA} strokeWidth={8} />
      <path d="M1100 290 L1000 410 L1160 300 Z" fill="#FFFFFF" stroke={TINTA} strokeWidth={8} strokeLinejoin="round" />
      <path d="M1098 284 L1166 296" stroke="#FFFFFF" strokeWidth={13} />
      {linhasResposta.map((l, i) => <Texto key={i} x={1250} y={190 - (linhasResposta.length - 1) * 22 + i * 46 + 13} tam={38} cor={TINTA} fonte={F_GIBI} peso={700}>{l}</Texto>)}
      {/* a caixa do narrador e a explosão com os nomes */}
      <g transform="rotate(-2 280 800)">
        <rect x={60} y={752} width={520} height={92} fill="#FFF6C7" stroke={TINTA} strokeWidth={7} />
        <Texto x={320} y={792} tam={28} cor={TINTA} fonte={F_GIBI} peso={700}>{`Cabine ${d.cabine + 1}${setor ? ` · ${setor}` : ''}.`}</Texto>
        <Texto x={320} y={828} tam={26} cor={TINTA} fonte={F_GIBI} peso={400} italico>Enquanto isso, lá no alto…</Texto>
      </g>
      <path d={explosao(1300, 770, 250, 92, 11)} fill="#E0464B" stroke={TINTA} strokeWidth={8} strokeLinejoin="round" transform="rotate(4 1300 770)" />
      <Texto x={1300} y={786} tam={44} cor="#FFFFFF" contorno={TINTA} fonte={F_PESADA}>{`${primeiroNome(esq.nome).toUpperCase()} & ${primeiroNome(dir.nome).toUpperCase()}`}</Texto>
      <rect x={14} y={14} width={1572} height={872} rx={8} fill="none" stroke={TINTA} strokeWidth={16} />
    </>
  );
}

// ── 4. Festa ─────────────────────────────────────────────────────────────────

function Festa({ p, d, frase, esq, dir, hEsq, hDir }: Montagem) {
  const sorte = sorteio(d.semente + 3);
  const CORES = ['#FF6FB5', '#FFD23F', '#5BE0FF', '#9DFF7A', '#FF8A3D', '#B48BEA'];
  const confete = Array.from({ length: 70 }, () => ({ x: sorte() * 1600, y: sorte() * 900, g: sorte() * 180, c: CORES[Math.floor(sorte() * CORES.length)], l: 10 + sorte() * 10 }));
  const fogos: [number, number, number, string][] = [[1180, 150, 110, '#FFD23F'], [1480, 300, 80, '#FF6FB5'], [140, 120, 70, '#5BE0FF'], [1080, 380, 60, '#9DFF7A'], [1500, 90, 50, '#FF8A3D']];
  const linhas = quebrar(FRASES_DA_FESTA[frase], 24);
  const setor = esq.setor ?? dir.setor;
  const varal = 'M0 40 Q400 130 800 50 Q1200 -20 1600 70';
  const noVaral = (t: number) => {
    // pontos aproximados ao longo das duas curvas do varal
    const [a, c, b] = t < 0.5 ? [[0, 40], [400, 130], [800, 50]] : [[800, 50], [1200, -20], [1600, 70]];
    const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    return [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]];
  };
  return (
    <>
      <defs>
        <linearGradient id={`${p}-noite`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A0F2E" /><stop offset=".6" stopColor="#1E2B6E" /><stop offset="1" stopColor="#3B2A7C" />
        </linearGradient>
        <linearGradient id={`${p}-por`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3B4BA8" /><stop offset=".55" stopColor="#C46AB0" /><stop offset="1" stopColor="#FFB27A" />
        </linearGradient>
        <linearGradient id={`${p}-ouro`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF4C2" /><stop offset=".5" stopColor="#FFD23F" /><stop offset="1" stopColor="#E09A12" />
        </linearGradient>
        <clipPath id={`${p}-foto`}><rect x={330} y={170} width={620} height={480} /></clipPath>
      </defs>
      <rect width={1600} height={900} fill={`url(#${p}-noite)`} />
      {fogos.map(([x, y, r, c], k) => (
        <g key={k} stroke={c} strokeWidth={4} strokeLinecap="round">
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return <g key={i}><path d={`M${x + Math.cos(a) * r * 0.3} ${y + Math.sin(a) * r * 0.3} L${x + Math.cos(a) * r} ${y + Math.sin(a) * r}`} opacity={0.85} /><circle cx={x + Math.cos(a) * r * 1.12} cy={y + Math.sin(a) * r * 1.12} r={4} fill={c} stroke="none" /></g>;
          })}
        </g>
      ))}
      {confete.map((c, i) => <rect key={i} x={c.x} y={c.y} width={c.l} height={c.l * 0.45} rx={2} fill={c.c} transform={`rotate(${c.g} ${c.x} ${c.y})`} opacity={0.85} />)}
      {/* o varal de luzes */}
      <path d={varal} stroke="#141B33" strokeWidth={4} fill="none" />
      {Array.from({ length: 22 }, (_, i) => {
        const [x, y] = noVaral((i + 0.5) / 22);
        return <g key={i}><circle cx={x} cy={y + 14} r={16} fill={CORES[i % CORES.length]} opacity={0.3} /><ellipse cx={x} cy={y + 14} rx={8} ry={11} fill={CORES[i % CORES.length]} stroke="#141B33" strokeWidth={2.5} /></g>;
      })}
      {/* a polaroid, um pouco torta, com fita nos cantos */}
      <g transform="rotate(-4 640 480)">
        <rect x={306} y={152} width={668} height={672} rx={10} fill="#000000" opacity={0.3} transform="translate(10 14)" />
        <rect x={300} y={140} width={680} height={680} rx={10} fill="#FFFDF7" stroke={TINTA} strokeWidth={4} />
        <rect x={330} y={170} width={620} height={480} fill={`url(#${p}-por)`} />
        <g clipPath={`url(#${p}-foto)`}>
          <RodaDeFundo cx={830} cy={560} r={300} cor="#FFFFFF" opacidade={0.35} luzes={['#FFE58A', '#FF9AD0']} />
          <Boneco p={p} x={545} y={420} r={80} pessoa={esq} href={hEsq} pose="selfie" camisa="#FF6FB5" chapeu="#5BE0FF" />
          <Boneco p={p} x={760} y={430} r={80} pessoa={dir} href={hDir} pose="vitoria" camisa="#FFB020" chapeu="#FF6FB5" />
        </g>
        <rect x={330} y={170} width={620} height={480} fill="none" stroke={TINTA} strokeOpacity={0.25} strokeWidth={2} />
        {linhas.map((l, i) => <Texto key={i} x={640} y={712 + i * 52 - (linhas.length - 1) * 18} tam={44} cor={TINTA} fonte={F_MAO} peso={700}>{l}</Texto>)}
        <rect x={276} y={118} width={150} height={44} fill="#FFE58A" opacity={0.75} transform="rotate(-28 351 140)" />
        <rect x={858} y={118} width={150} height={44} fill="#9BE8FF" opacity={0.75} transform="rotate(26 933 140)" />
      </g>
      {/* o 2027 dourado e os nomes */}
      <Texto x={1290} y={560} tam={230} fonte={F_PESADA} cor={`url(#${p}-ouro)`} contorno="#7A4A00">2027</Texto>
      {[[1080, 400, 22], [1500, 610, 18], [1150, 640, 14]].map(([x, y, r], i) => <path key={i} d={brilho(x, y, r)} fill="#FFF4C2" />)}
      <Texto x={1290} y={636} tam={46} espaco={6} contorno="#141B33">FELIZ ANO NOVO!</Texto>
      <Texto x={1290} y={712} tam={44} cor="#FFD23F" fonte={F_MAO} peso={700}>{`${primeiroNome(esq.nome)} & ${primeiroNome(dir.nome)}`}</Texto>
      <Texto x={1290} y={760} tam={24} peso={700} cor="#C9D2FF">{rodape(d, setor)}</Texto>
    </>
  );
}

const MONTAGENS: Record<Modelo, (m: Montagem) => ReactElement> = { fofo: Fofo, estreia: Estreia, gibi: Gibi, festa: Festa };

/**
 * A foto da dupla, pronta. `hrefs`: as fotos de perfil já resolvidas (na
 * ordem de `dados.pessoas`), de preferência em `data:` — o SVG que vira PNG no
 * download não busca nada fora. `prefixo` deixa os ids únicos quando há mais
 * de uma foto na tela (o livro).
 */
export function FotoDaDupla({ dados, hrefs, prefixo, className }: {
  dados: DadosDaFoto; hrefs: readonly [string | null, string | null]; prefixo: string; className?: string;
}) {
  const e = escolhaDaFoto(dados.semente);
  const [a, b] = dados.pessoas;
  const [esq, dir, hEsq, hDir] = e.trocar ? [b, a, hrefs[1], hrefs[0]] : [a, b, hrefs[0], hrefs[1]];
  const Montar = MONTAGENS[e.modelo];
  const p = prefixo.replace(/[^a-z0-9_-]/gi, '');
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${LARGURA_FOTO} ${ALTURA_FOTO}`} width={LARGURA_FOTO} height={ALTURA_FOTO} className={className}
      role="img" aria-label={`Foto na roda-gigante: ${a.nome} e ${b.nome}`}>
      <Montar p={p} d={dados} hrefs={hrefs} frase={e.frase} esq={esq} dir={dir} hEsq={hEsq} hDir={hDir} />
      {/* a marca, discreta, em todos os modelos */}
      <Texto x={1540} y={866} tam={18} peso={700} cor="#FFFFFF" ancora="end" contorno="#00000055">Roda-Gigante da Virada · 2026 → 2027</Texto>
    </svg>
  );
}

/** A foto da dupla com as fotos de perfil resolvidas (o caminho do storage vira URL): para o livro e a lista. */
export function FotoDaDuplaResolvida({ dados, prefixo, className }: { dados: DadosDaFoto; prefixo: string; className?: string }) {
  const [a, b] = useFotosResolvidas([dados.pessoas[0].foto, dados.pessoas[1].foto]);
  return <FotoDaDupla dados={dados} hrefs={[a, b]} prefixo={prefixo} className={className} />;
}
