/* eslint-disable react-refresh/only-export-components -- os desenhos da foto e a escolha deles (frases, fundos, rodízio) andam juntos: as fotos já tiradas dependem da ordem exata destas listas, e separar arrisca mudar o desenho delas. */
import type { ReactElement, ReactNode } from 'react';
import { useFotosResolvidas } from '../../trem/passageiros';
import { setorDaDupla } from '../setorDaDupla';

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
 *              balançando, um apavorado e o outro tranquilo, com os balões
 *              de fala (os óculos escuros saíram em 02/12/2026: «está bem ruim»).
 *   festa    — a polaroid da virada: fogos, confete, varal de luzes, os dois
 *              de chapéu de festa fazendo selfie, e o «2027» dourado.
 *
 * Cada modelo tem VARIAÇÕES (02/12/2026, Cleber: «3 fotos iguais, duplas
 * diferentes mas o fundo igual»): cores, céu, cabine e poses novas. O Cleber
 * escolhe quais valem na vitrine do lab (`/lab-virada.html?aba=variacoes`) e
 * elas vão para `VARIACOES_ATIVAS`.
 *
 * A VARIEDADE (02/12/2026, tarde: «está baixa e acaba se repetindo»): três
 * modelos novos — tirinha (a cabine de fotos com três poses), jornal (a capa
 * do «Diário da Virada») e postal (o cartão-postal com selo e carimbo) — e,
 * nas fotos tiradas a partir de `VARIEDADE_DESDE`, a semente sorteia SEPARADO
 * o modelo, o fundo, o par de poses e a frase (`escolhaVariada`): milhares de
 * combinações em vez de 16.
 *
 * A semente da foto (`combinado.ts`) escolhe a variação, a frase e quem fica
 * de cada lado: cada foto sai diferente, e igual nas duas telas. Tudo é desenho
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
  /**
   * A ordem da foto na roda (1ª, 2ª…), que vem do banco (migration
   * 20261202170000). Nas fotos novas o desenho sai dela, em rodízio, para não
   * repetir; sem ela (o banco ainda sem a coluna), sai só da semente.
   */
  numero?: number | null;
}

/** Os quatro originais (01/12), nesta ordem: as fotos antigas saem da semente por ela. */
export const MODELOS = ['fofo', 'estreia', 'gibi', 'festa'] as const;
/** Os novos (02/12, tarde): só nas fotos tiradas a partir de `VARIEDADE_DESDE`. */
export const MODELOS_NOVOS = ['tirinha', 'jornal', 'postal'] as const;
export const MODELOS_TODOS = [...MODELOS, ...MODELOS_NOVOS] as const;
export type Modelo = (typeof MODELOS_TODOS)[number];
export const NOME_DO_MODELO: Record<Modelo, string> = {
  fofo: 'Fofinha', estreia: 'Estreia', gibi: 'Gibi', festa: 'Festa da virada', tirinha: 'Cabine de fotos', jornal: 'Jornal', postal: 'Cartão-postal',
};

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

/*
 * As frases novas (02/12/2026, tarde) vão DEPOIS das antigas: as fotos de antes
 * de `VARIEDADE_DESDE` sorteiam só entre as primeiras (`FRASES`), e saem iguais.
 */
const FOFAS_TODAS: readonly string[] = [...FRASES_FOFAS,
  'Dupla que gira junto fica junto',
  'Lá no alto, só sorriso',
  'Uma volta inteira de parceria',
  'Fofura nível roda-gigante',
  'O coração da cabine bateu forte',
  'Pertinho do céu e um do outro',
  'Gira o ano que a gente gira junto',
  'Dupla que não sai do topo',
  'Cada volta, mais parceria',
  'A cabine favorita de 2026',
  'Sorriso de quem já venceu o ano',
  'Rumo a 2027, de mãos dadas',
];
const SERIAS_TODAS: readonly string[] = [...FRASES_SERIAS,
  'Subiram como colegas, desceram como lenda.',
  'No topo da roda, o melhor ângulo do ano.',
  'Uma dupla, uma cabine e uma meta: 2027.',
  'Registro histórico do alto da roda-gigante.',
  'Onde a vista alcança, a parceria também.',
  'Duas trajetórias, uma cabine, um ano novo.',
  'Do alto, 2026 fez sentido; 2027 espera.',
  'A parceria que atravessa o ano inteiro.',
  'Quem sobe junto, comemora junto.',
  'Último giro de 2026, primeiro brinde a 2027.',
];
const GIBI_TODAS: readonly (readonly [string, string])[] = [...FALAS_DO_GIBI,
  ['A CABINE TÁ BALANÇANDO!', 'É o vento. Ou o meu sucesso.'],
  ['EU QUERO DESCER!', 'Desce quando bater a meta.'],
  ['QUE ALTURA É ESSA?!', 'A mesma da nossa produção.'],
  ['ACHO QUE VI UM PÁSSARO!', 'Era o boleto voando. Deixa ir.'],
  ['NINGUÉM ME AVISOU!', 'Tava no e-mail. Ninguém lê e-mail.'],
  ['TÁ RODANDO RÁPIDO DEMAIS!', 'É o fim do ano chegando.'],
  ['CADÊ O CHÃO?!', 'Ficou lá embaixo, com as pendências.'],
  ['E ESSE VENTO TODO?!', 'É só a meta soprando a favor.'],
  ['SEGURA MINHA MÃO!', 'Segurei. Agora segura a meta.'],
  ['NÃO OLHA PRA BAIXO!', 'Eu tô olhando é pra 2027.'],
];
const FESTA_TODAS: readonly string[] = [...FRASES_DA_FESTA,
  'Saideira de 2026 lá em cima',
  '3, 2, 1… FELIZ 2027!',
  'Fechando o ano no alto',
  'Confete, roda-gigante e muita meta',
  'Que 2027 venha de cabine cheia',
  'Brinde ao ano que vem!',
  'Confete não acaba, meta também não',
  'A dupla que fecha 2026 no alto',
  'Já é 2027 na nossa cabine',
  'De mãos pro alto rumo ao ano novo',
];
/** A cabine de fotos: uma linha só, até 40 letras. */
export const FRASES_DA_TIRINHA: readonly string[] = [
  'Três poses, uma dupla só',
  'Sorria! Agora careta! Agora sério!',
  'Cabine de fotos aprovada pela dupla',
  'Ensaiamos? Não. Ficou bom? Muito.',
  'Uma foto só é pouco pra essa dupla',
  'Foto 1: fofos. Foto 2: ok. Foto 3: caos.',
  'Direto da roda-gigante para o álbum',
  'Pose séria? A gente até tentou.',
  'A dupla que não leva nada a sério',
  'Três fotos, zero vergonha',
  'A cabine mais animada do dia',
  'Clica logo que a roda já vai girar',
];
/** As manchetes do jornal: em caixa-alta, cabem em duas linhas de 26 letras. */
export const MANCHETES: readonly string[] = [
  'DUPLA É FLAGRADA NO TOPO DA RODA-GIGANTE',
  'CABINE CHEGA A 2027 ANTES DE TODO MUNDO',
  'DUPLA VÊ A META LÁ DE CIMA E GARANTE: DÁ!',
  'RODA PARA NO ALTO E DUPLA CURTE A VISTA',
  'ESPECIALISTAS CONFIRMAM: É A DUPLA DO ANO',
  'FLAGRA! DUPLA SORRI A 40 METROS DE ALTURA',
  'DUPLA DESCE DA RODA COM 2027 GARANTIDO',
  'PARCERIA DO SETOR BATE RECORDE DE ALTURA',
  'DUPLA PROMETE REPETIR A DOSE EM 2027',
  'RODA-GIGANTE REGISTRA A FOTO DO ANO',
  'SETOR INTEIRO INVEJA ESSA CABINE DAQUI',
];
export const FALAS_DO_JORNAL: readonly string[] = [
  'a vista de 2027 é linda',
  'deu frio na barriga, mas valeu',
  'subimos colegas, descemos dupla',
  'lá de cima a meta parece pequena',
  'recomendo a cabine e a companhia',
  'foi a volta mais rápida do ano',
  'já quero logo a foto de 2027',
  'a companhia fez a altura valer',
  'desço, mas já quero subir de novo',
];
/** O verso do postal: até duas linhas de 30 letras. */
export const FRASES_DO_POSTAL: readonly string[] = [
  'Queria que você estivesse aqui (mas a cabine só cabe dois)',
  'Lá de cima, 2027 parece ótimo!',
  'Mandando um abraço do alto da roda-gigante',
  'Tempo bom, vista linda e meta batida',
  'Voltamos em 2027 com mais histórias',
  'A vista daqui de cima já é de outro ano',
  'De cabine cheia, 2027 parece bem perto',
  'Um abraço do topo de 2026 para você',
  'A vista daqui pede um feliz ano novo',
  'Guardo esse giro para contar em 2027',
];

/** Quantas frases as fotos de ANTES da variedade sorteiam (não mudar). */
const FRASES: Record<Modelo, number> = {
  fofo: FRASES_FOFAS.length, estreia: FRASES_SERIAS.length, gibi: FALAS_DO_GIBI.length, festa: FRASES_DA_FESTA.length,
  tirinha: FRASES_DA_TIRINHA.length, jornal: MANCHETES.length, postal: FRASES_DO_POSTAL.length,
};
/** Quantas frases as fotos da variedade sorteiam (todas). */
const FRASES_TODAS: Record<Modelo, number> = {
  fofo: FOFAS_TODAS.length, estreia: SERIAS_TODAS.length, gibi: GIBI_TODAS.length, festa: FESTA_TODAS.length,
  tirinha: FRASES_DA_TIRINHA.length, jornal: MANCHETES.length, postal: FRASES_DO_POSTAL.length,
};

export interface Escolha { modelo: Modelo; variacao: Variacao; frase: number; trocar: boolean }

/**
 * O que a semente escolhe: a variação (entre as ativas), a frase e se os dois
 * trocam de lado. Com as 4 originais ativas, na ordem de `MODELOS`, sai
 * exatamente o que saía antes das variações (as fotos do livro não mudam).
 */
export function escolhaDaFoto(semente: number, ativas: readonly Variacao[] = VARIACOES_ATIVAS): Escolha {
  const lista = ativas.length ? ativas : VARIACOES_ATIVAS;
  const variacao = lista[semente % lista.length];
  const modelo = variacao.modelo;
  return { modelo, variacao, frase: Math.floor(semente / 7) % FRASES[modelo], trocar: Math.floor(semente / 131) % 2 === 1 };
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

export type Pose = 'tchau' | 'vitoria' | 'coracao' | 'susto' | 'relax' | 'selfie'
  | 'abracoE' | 'abracoD' | 'cruzado' | 'pensando' | 'danca' | 'brinde' | 'faisca'
  // as duas mãos ou segurando algo (02/12/2026: nada de braço único levantado, que parecia um gesto feio)
  | 'aceno2' | 'confete' | 'tacaDupla' | 'estrelas' | 'balao' | 'megafone' | 'fogos2';
type Braco = [cotovelo: [number, number], mao: [number, number]];

/** Os braços de cada pose (cotovelo e mão), em raios da cabeça a partir do centro dela: [esquerdo da tela, direito]. */
const POSES: Record<Pose, [Braco, Braco]> = {
  tchau: [[[-1.05, 1.85], [-0.7, 2.45]], [[1.4, 0.95], [1.5, -0.25]]],
  vitoria: [[[-1.35, 0.75], [-1.6, -0.35]], [[1.35, 0.75], [1.6, -0.35]]],
  coracao: [[[-1.3, 0.25], [-0.34, -1.12]], [[1.3, 0.25], [0.34, -1.12]]],
  susto: [[[-1.5, 0.55], [-1.85, -0.55]], [[1.5, 0.55], [1.85, -0.55]]],
  relax: [[[-1.3, -0.25], [-0.55, -0.4]], [[1.3, -0.25], [0.55, -0.4]]],
  selfie: [[[-1.1, 1.85], [-0.5, 2.05]], [[1.55, 0.45], [2.15, -0.45]]],
  abracoE: [[[-1.05, 1.85], [-0.7, 2.45]], [[1.6, 0.95], [2.65, 1.05]]],
  abracoD: [[[-1.6, 0.95], [-2.65, 1.05]], [[1.05, 1.85], [0.7, 2.45]]],
  cruzado: [[[-1.15, 1.75], [0.5, 1.55]], [[1.15, 1.75], [-0.5, 1.4]]],
  pensando: [[[-1.15, 1.8], [-0.55, 2.1]], [[1.1, 1.95], [0.4, 0.88]]],
  danca: [[[-1.4, 0.5], [-1.75, -0.65]], [[1.35, 1.55], [2.0, 1.95]]],
  brinde: [[[-1.15, 1.8], [-0.55, 2.1]], [[1.4, 1.25], [1.3, 0.05]]],
  faisca: [[[-1.05, 1.85], [-0.7, 2.45]], [[1.4, 0.35], [2.3, -0.5]]],
  // 02/12/2026: poses com as DUAS mãos ou segurando um objeto (sem braço único levantado).
  aceno2: [[[-1.4, 0.55], [-1.95, -0.55]], [[1.4, 0.55], [1.95, -0.55]]],
  confete: [[[-1.35, 0.5], [-1.8, -0.72]], [[1.35, 0.5], [1.8, -0.72]]],
  tacaDupla: [[[-1.25, 0.95], [-0.8, 0.12]], [[1.25, 0.95], [0.8, 0.12]]],
  estrelas: [[[-1.3, 0.5], [-1.82, -0.5]], [[1.3, 0.5], [1.82, -0.5]]],
  balao: [[[-1.2, 1.0], [-0.72, 1.68]], [[1.3, 0.6], [1.55, -0.05]]],
  megafone: [[[-1.05, 0.95], [-0.42, 0.42]], [[1.05, 0.95], [0.42, 0.42]]],
  fogos2: [[[-1.3, 0.42], [-1.82, -0.42]], [[1.3, 0.42], [1.82, -0.42]]],
};

function Boneco({ p, x, y, r, pessoa, href, pose, camisa, chapeu, suor, anel = '#FFFFFF' }: {
  p: string; x: number; y: number; r: number; pessoa: PessoaDaFoto; href: string | null; pose: Pose; camisa: string;
  chapeu?: string; suor?: boolean; anel?: string;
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
        {pose === 'estrelas' && <path d={brilho(hx + lado * r * 0.05, hy - r * 0.5, r * 0.3)} fill="#FFE08A" stroke={TINTA} strokeWidth={r * 0.04} />}
        {pose === 'confete' && [[-0.12, -0.5, '#FF5C8A'], [0.14, -0.72, '#FFD23F'], [-0.02, -0.95, '#7FD0FF'], [0.2, -0.4, '#8FE36B'], [-0.22, -0.78, '#C59BFF']].map(([dx, dy, cor], j) => (
          <rect key={j} x={hx + (dx as number) * r} y={hy + (dy as number) * r} width={r * 0.12} height={r * 0.12} rx={r * 0.02} fill={cor as string} transform={`rotate(${j * 40} ${hx + (dx as number) * r} ${hy + (dy as number) * r})`} />
        ))}
        {pose === 'tacaDupla' && (() => {
          const dir = -lado, tx = hx + dir * r * 0.33, ty = hy - r * 0.92;
          return (
            <g stroke={TINTA} strokeWidth={r * 0.05} strokeLinejoin="round">
              <path d={`M${hx} ${hy - r * 0.15} L${tx} ${ty + r * 0.58}`} strokeWidth={r * 0.06} />
              <path d={`M${tx - r * 0.22} ${ty} L${tx + r * 0.22} ${ty} L${tx + r * 0.08} ${ty + r * 0.58} L${tx - r * 0.08} ${ty + r * 0.58} Z`} fill="#FFE08A" />
              <path d={`M${tx - r * 0.18} ${ty + r * 0.16} H${tx + r * 0.18}`} stroke="#FFFFFF" strokeWidth={r * 0.045} />
            </g>
          );
        })()}
        {pose === 'fogos2' && (() => {
          const tx = hx + lado * r * 0.12, ty = hy - r * 0.95;
          return (
            <g>
              <path d={`M${hx} ${hy} L${tx} ${ty}`} stroke="#8A8F9E" strokeWidth={r * 0.06} strokeLinecap="round" />
              {Array.from({ length: 8 }, (_, j) => {
                const a = (j / 8) * Math.PI * 2;
                return <path key={j} d={`M${tx + Math.cos(a) * r * 0.1} ${ty + Math.sin(a) * r * 0.1} L${tx + Math.cos(a) * r * 0.36} ${ty + Math.sin(a) * r * 0.36}`} stroke={j % 2 ? '#FFD23F' : '#FFF4C2'} strokeWidth={r * 0.045} strokeLinecap="round" />;
              })}
              <path d={brilho(tx, ty, r * 0.18)} fill="#FFFFFF" />
            </g>
          );
        })()}
        {pose === 'balao' && lado === 1 && (() => {
          const cores = ['#FF5C8A', '#FFD23F', '#7FD0FF'];
          return (
            <g>
              {[[-0.28, -1.35], [0.0, -1.62], [0.3, -1.33]].map(([dx, dy], j) => {
                const bx = hx + dx * r, by = hy + dy * r;
                return (
                  <g key={j}>
                    <path d={`M${hx} ${hy} Q${bx - r * 0.1} ${by + r * 0.5} ${bx} ${by + r * 0.42}`} stroke={TINTA} strokeWidth={r * 0.03} fill="none" />
                    <ellipse cx={bx} cy={by} rx={r * 0.3} ry={r * 0.37} fill={cores[j]} stroke={TINTA} strokeWidth={r * 0.045} />
                    <path d={`M${bx} ${by + r * 0.37} l${-r * 0.05} ${r * 0.08} h${r * 0.1} Z`} fill={TINTA} />
                  </g>
                );
              })}
            </g>
          );
        })()}
        {pose === 'megafone' && lado === 1 && [0.3, 0.6, 0.9].map((a, j) => (
          <path key={j} d={`M${hx + r * 0.3} ${hy - r * 0.1} q${r * 0.2 * Math.cos(a)} ${-r * 0.2 * Math.sin(a)} ${r * 0.4 * Math.cos(a)} ${-r * 0.1}`} stroke={TINTA} strokeWidth={r * 0.05} fill="none" strokeLinecap="round" opacity={0.6} />
        ))}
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
      {pose === 'brinde' && (() => {
        const [mx, my] = bd[1], hx = x + mx * r, hy = y + my * r;
        return (
          <g stroke={TINTA} strokeWidth={r * 0.045} strokeLinejoin="round">
            <path d={`M${hx} ${hy - r * 0.2} V${hy - r * 0.62}`} strokeWidth={r * 0.06} />
            <path d={`M${hx - r * 0.24} ${hy - r * 1.25} L${hx + r * 0.24} ${hy - r * 1.25} L${hx + r * 0.08} ${hy - r * 0.62} L${hx - r * 0.08} ${hy - r * 0.62} Z`} fill="#FFE08A" />
            <path d={`M${hx - r * 0.2} ${hy - r * 1.08} H${hx + r * 0.2}`} stroke="#FFFFFF" strokeWidth={r * 0.05} />
            {[[-0.06, -0.95], [0.07, -0.82], [0.02, -1.1]].map(([dx, dy], k) => <circle key={k} cx={hx + dx * r} cy={hy + dy * r} r={r * 0.035} fill="#FFFFFF" stroke="none" />)}
          </g>
        );
      })()}
      {pose === 'faisca' && (() => {
        const [mx, my] = bd[1], hx = x + mx * r, hy = y + my * r, tx = hx + r * 0.25, ty = hy - r * 1.05;
        return (
          <g>
            <path d={`M${hx} ${hy} L${tx} ${ty}`} stroke="#8A8F9E" strokeWidth={r * 0.06} strokeLinecap="round" />
            {Array.from({ length: 10 }, (_, k) => {
              const a = (k / 10) * Math.PI * 2;
              return <path key={k} d={`M${tx + Math.cos(a) * r * 0.12} ${ty + Math.sin(a) * r * 0.12} L${tx + Math.cos(a) * r * 0.42} ${ty + Math.sin(a) * r * 0.42}`} stroke={k % 2 ? '#FFD23F' : '#FFF4C2'} strokeWidth={r * 0.05} strokeLinecap="round" />;
            })}
            <path d={brilho(tx, ty, r * 0.22)} fill="#FFFFFF" />
          </g>
        );
      })()}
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

interface Montagem { p: string; d: DadosDaFoto; hrefs: readonly [string | null, string | null]; frase: number; esq: PessoaDaFoto; dir: PessoaDaFoto; hEsq: string | null; hDir: string | null; v: Variacao }

const rodape = (d: DadosDaFoto, setor: string | null) => [`Cabine ${d.cabine + 1}`, setor, dataCurta(d.quando)].filter(Boolean).join('  ·  ');

// ── 1. Fofo ──────────────────────────────────────────────────────────────────

function Fofo({ p, d, frase, esq, dir, hEsq, hDir, v }: Montagem) {
  const c = v.fofo ?? FOFO_PADRAO;
  const sorte = sorteio(d.semente);
  const estrelas = Array.from({ length: c.estrelas }, () => ({ x: sorte() * 1600, y: sorte() * 420, r: 1.5 + sorte() * 3 }));
  const linhas = quebrar(FOFAS_TODAS[frase], 14);
  const setor = setorDaDupla(esq, dir);
  return (
    <>
      <defs>
        <linearGradient id={`${p}-ceu`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.ceu[0]} /><stop offset=".42" stopColor={c.ceu[1]} /><stop offset=".74" stopColor={c.ceu[2]} /><stop offset="1" stopColor={c.ceu[3]} />
        </linearGradient>
        <linearGradient id={`${p}-casco`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.casco[0]} /><stop offset="1" stopColor={c.casco[1]} />
        </linearGradient>
        <radialGradient id={`${p}-janela`} cx=".5" cy=".55" r=".7">
          <stop offset="0" stopColor="#FFFBEF" /><stop offset="1" stopColor="#FFDFA6" />
        </radialGradient>
        <linearGradient id={`${p}-aurora`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3DFFB0" stopOpacity="0" /><stop offset=".3" stopColor="#3DFFB0" stopOpacity=".55" />
          <stop offset=".65" stopColor="#B06BFF" stopOpacity=".45" /><stop offset="1" stopColor="#B06BFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${p}-dentro`}><rect x={530} y={340} width={460} height={268} rx={40} /></clipPath>
        <mask id={`${p}-lua`}>
          <rect width={1600} height={900} fill="#FFFFFF" />
          <circle cx={222} cy={128} r={58} fill="#000000" />
        </mask>
      </defs>
      <rect width={1600} height={900} fill={`url(#${p}-ceu)`} />
      {c.aurora && [[60, 120, -6], [180, 90, 4], [300, 70, -3]].map(([y, h, g], i) => (
        <path key={i} d={`M-50 ${y + h} Q400 ${y - h * 0.6} 800 ${y + h * 0.4} T1650 ${y}`} stroke={`url(#${p}-aurora)`} strokeWidth={h} fill="none" opacity={0.7} transform={`rotate(${g} 800 ${y})`} />
      ))}
      {estrelas.map((e, i) => (i % 6 === 0
        ? <path key={i} d={brilho(e.x, e.y, e.r * 3.2)} fill="#FFF6D6" opacity={0.9} />
        : <circle key={i} cx={e.x} cy={e.y} r={e.r} fill="#FFFFFF" opacity={0.75} />))}
      {c.astro === 'sol' ? (
        <g>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <path key={i} d={`M${190 + Math.cos(a) * 86} ${150 + Math.sin(a) * 86} L${190 + Math.cos(a) * 118} ${150 + Math.sin(a) * 118}`} stroke="#FFD23F" strokeWidth={10} strokeLinecap="round" />;
          })}
          <circle cx={190} cy={150} r={70} fill="#FFE066" stroke="#F2A900" strokeWidth={6} />
        </g>
      ) : c.astro === 'lua-cheia' ? (
        <g>
          <circle cx={190} cy={150} r={90} fill="#FFF7D6" opacity={0.18} />
          <circle cx={190} cy={150} r={64} fill="#FFF4D2" />
          {[[170, 130, 12], [212, 165, 9], [180, 178, 7]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#EADFB8" />)}
        </g>
      ) : <circle cx={190} cy={150} r={64} fill="#FFF1BE" mask={`url(#${p}-lua)`} />}
      <RodaDeFundo cx={1310} cy={600} r={390} cor="#FFFFFF" opacidade={0.2} luzes={['#FFE58A', '#FF9AD0', '#9BE8FF']} />
      {/* as nuvens do pé */}
      {[[120, 860, 190], [380, 900, 220], [700, 880, 200], [1010, 905, 230], [1330, 870, 210], [1560, 900, 180]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.42} fill="#FFFFFF" opacity={c.astro === 'sol' ? 0.85 : 0.5} />
      ))}
      {/* a neve caindo (só nos fundos com neve) */}
      {c.neve && Array.from({ length: 90 }, (_, i) => (
        <circle key={`n${i}`} cx={sorte() * 1600} cy={sorte() * 900} r={2 + sorte() * 4.5} fill="#FFFFFF" opacity={0.55 + sorte() * 0.4} />
      ))}
      {/* a cabine: o braço, o telhado com as lâmpadas, o casco e a janela com os dois */}
      <path d="M760 -10 V168" stroke={TINTA} strokeWidth={30} strokeLinecap="round" />
      <path d="M760 -10 V168" stroke="#F2C14E" strokeWidth={18} strokeLinecap="round" />
      <path d="M470 304 Q760 120 1050 304 Z" fill={c.telhado} stroke={TINTA} strokeWidth={8} strokeLinejoin="round" />
      <path d="M560 262 Q760 160 960 262" fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={10} strokeLinecap="round" />
      <circle cx={760} cy={170} r={22} fill="#F2C14E" stroke={TINTA} strokeWidth={6} />
      <rect x={480} y={288} width={560} height={30} rx={15} fill="#F2C14E" stroke={TINTA} strokeWidth={6} />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={510 + i * 45.5} cy={303} r={7} fill={i % 2 ? '#FFFFFF' : c.destaque} stroke={TINTA} strokeWidth={2.5} />)}
      <rect x={490} y={316} width={540} height={400} rx={60} fill={`url(#${p}-casco)`} stroke={TINTA} strokeWidth={8} />
      <rect x={530} y={340} width={460} height={268} rx={40} fill={`url(#${p}-janela)`} />
      <g clipPath={`url(#${p}-dentro)`}>
        <Boneco p={p} x={665} y={455} r={76} pessoa={esq} href={hEsq} pose={v.poses[0]} camisa={c.camisas[0]} />
        <Boneco p={p} x={865} y={455} r={76} pessoa={dir} href={hDir} pose={v.poses[1]} camisa={c.camisas[1]} />
      </g>
      <rect x={530} y={340} width={460} height={268} rx={40} fill="none" stroke="#FFFFFF" strokeWidth={10} />
      <rect x={530} y={340} width={460} height={268} rx={40} fill="none" stroke={TINTA} strokeWidth={5} />
      <path d="M560 370 L640 370 L572 470 Z" fill="#FFFFFF" opacity={0.28} />
      {/* o emblema da cabine */}
      <circle cx={760} cy={664} r={34} fill="#F2C14E" stroke={TINTA} strokeWidth={6} />
      <Texto x={760} y={679} tam={40} cor={TINTA}>{d.cabine + 1}</Texto>
      {[600, 920].map(x => <path key={x} d={coracao(x, 660, 18)} fill={c.destaque} stroke={TINTA} strokeWidth={4} />)}
      {/* corações e brilhos no ar */}
      {[[400, 470, 26], [1110, 420, 22], [1180, 560, 16], [350, 640, 18], [1090, 700, 14]].map(([x, y, r], i) => (
        <path key={i} d={coracao(x, y, r)} fill={i % 2 ? '#FFB3C7' : c.destaque} stroke={TINTA} strokeWidth={4} transform={`rotate(${i % 2 ? 12 : -10} ${x} ${y})`} />
      ))}
      {/* a faixa com os nomes */}
      <path d="M440 770 L1080 770 L1050 812 L1080 854 L440 854 L470 812 Z" fill={c.destaque} stroke={TINTA} strokeWidth={7} strokeLinejoin="round" />
      <Texto x={760} y={829} tam={50} contorno={TINTA}>{primeiroNome(esq.nome)} & {primeiroNome(dir.nome)}</Texto>
      {/* a frase, à direita, e o selo */}
      <rect x={1150} y={120} width={340} height={52} rx={26} fill="#FFFFFF" opacity={0.92} stroke={TINTA} strokeWidth={4} />
      <Texto x={1320} y={156} tam={26} cor={c.rotulo} peso={800} espaco={2}>RODA-GIGANTE 2027</Texto>
      {linhas.map((l, i) => <Texto key={i} x={1320} y={262 + i * 70} tam={58} contorno={TINTA}>{l}</Texto>)}
      <Texto x={1320} y={262 + linhas.length * 70 + 4} tam={28} peso={700} cor={c.rodape} contorno={c.astro === 'sol' ? TINTA : undefined}>{rodape(d, setor)}</Texto>
    </>
  );
}

// ── 2. Estreia ───────────────────────────────────────────────────────────────

function Estreia({ p, d, frase, esq, dir, hEsq, hDir, v }: Montagem) {
  const c = v.estreia ?? ESTREIA_PADRAO;
  const ouro = `url(#${p}-ouro)`;
  const leque = (cx: number, cy: number, giro: number) => (
    <g transform={`rotate(${giro} ${cx} ${cy})`} stroke={c.linha} strokeWidth={2}>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * (Math.PI / 2);
        return <path key={i} d={`M${cx} ${cy} L${cx + Math.cos(a) * 92} ${cy + Math.sin(a) * 92}`} />;
      })}
      <path d={`M${cx + 92} ${cy} A92 92 0 0 1 ${cx} ${cy + 92}`} fill="none" />
      <path d={`M${cx + 60} ${cy} A60 60 0 0 1 ${cx} ${cy + 60}`} fill="none" />
    </g>
  );
  const fogo = (cx: number, cy: number, r: number) => (
    <g stroke={c.linha} strokeWidth={2.4} strokeLinecap="round" opacity={0.7}>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return <path key={i} d={`M${cx + Math.cos(a) * r * 0.35} ${cy + Math.sin(a) * r * 0.35} L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`} />;
      })}
    </g>
  );
  const retrato = (x: number, pessoa: PessoaDaFoto, href: string | null, k: string) => (
    <g>
      <defs><clipPath id={`${p}-r${k}`}><circle cx={x} cy={420} r={150} /></clipPath></defs>
      <circle cx={x} cy={420} r={176} fill="none" stroke={c.linha} strokeWidth={1.6} />
      <circle cx={x} cy={420} r={164} fill={c.retrato} stroke={ouro} strokeWidth={10} />
      {href
        ? <image href={href} x={x - 150} y={270} width={300} height={300} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${p}-r${k})`} />
        : <><circle cx={x} cy={420} r={150} fill={c.semFoto} /><Texto x={x} y={455} tam={100} fonte={F_SERIFA} cor={c.linha} peso={700}>{iniciais(pessoa.nome)}</Texto></>}
      {[-1, 1].map(l => <path key={l} d={brilho(x + l * 150, 420 - 120, 12)} fill={c.ouro[0]} />)}
      <Texto x={x} y={650} tam={52} fonte={F_SERIFA} peso={700} espaco={8}>{primeiroNome(pessoa.nome).toUpperCase()}</Texto>
      <Texto x={x} y={692} tam={22} fonte={F_REDONDA} peso={700} cor={c.linha} espaco={6}>{(pessoa.setor ?? 'SEM SETOR').toUpperCase()}</Texto>
    </g>
  );
  return (
    <>
      <defs>
        <radialGradient id={`${p}-fundo`} cx=".5" cy=".42" r=".75">
          <stop offset="0" stopColor={c.fundo[0]} /><stop offset=".55" stopColor={c.fundo[1]} /><stop offset="1" stopColor={c.fundo[2]} />
        </radialGradient>
        <linearGradient id={`${p}-ouro`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.ouro[0]} /><stop offset=".45" stopColor={c.ouro[1]} /><stop offset="1" stopColor={c.ouro[2]} />
        </linearGradient>
        <linearGradient id={`${p}-foco`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".12" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={1600} height={900} fill={`url(#${p}-fundo)`} />
      <path d="M120 0 L260 0 L720 900 L380 900 Z" fill={`url(#${p}-foco)`} />
      <path d="M1340 0 L1480 0 L1220 900 L880 900 Z" fill={`url(#${p}-foco)`} />
      <RodaDeFundo cx={800} cy={430} r={330} cor={c.linha} opacidade={0.2} />
      {fogo(250, 230, 80)}{fogo(1360, 210, 70)}{fogo(1450, 380, 40)}{fogo(150, 420, 44)}
      {/* a moldura art déco */}
      <rect x={34} y={34} width={1532} height={832} fill="none" stroke={ouro} strokeWidth={4} />
      <rect x={52} y={52} width={1496} height={796} fill="none" stroke={c.linha} strokeWidth={1.4} />
      {leque(52, 52, 0)}{leque(1548, 52, 90)}{leque(1548, 848, 180)}{leque(52, 848, 270)}
      <Texto x={800} y={124} tam={30} cor={c.linha} peso={800} espaco={12}>★  RODA-GIGANTE DA VIRADA  ★</Texto>
      <Texto x={800} y={170} tam={30} fonte={F_SERIFA} peso={400} italico cor="#FFFFFF">apresenta</Texto>
      {retrato(520, esq, hEsq, 'a')}
      {retrato(1080, dir, hDir, 'b')}
      <Texto x={800} y={470} tam={150} fonte={F_SERIFA} italico peso={400} cor={ouro}>&</Texto>
      <Texto x={800} y={772} tam={40} fonte={F_SERIFA} italico peso={400}>«{SERIAS_TODAS[frase]}»</Texto>
      <path d="M560 806 H770 M830 806 H1040" stroke={c.linha} strokeWidth={1.6} />
      <path d="M800 794 L812 806 L800 818 L788 806 Z" fill={c.linha} />
      <Texto x={800} y={850} tam={22} cor={c.linha} peso={700} espaco={8}>
        {`CABINE ${doisDigitos(d.cabine + 1)}  ·  ${dataCurta(d.quando).replace(/\//g, '.')}  ·  RUMO A 2027`}
      </Texto>
    </>
  );
}

// ── 3. Gibi ──────────────────────────────────────────────────────────────────

function Gibi({ p, d, frase, esq, dir, hEsq, hDir, v }: Montagem) {
  const c = v.gibi ?? GIBI_PADRAO;
  const [grito, resposta] = GIBI_TODAS[frase];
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
  const setor = setorDaDupla(esq, dir);
  return (
    <>
      <defs>
        <pattern id={`${p}-reticula`} width={22} height={22} patternUnits="userSpaceOnUse">
          <circle cx={11} cy={11} r={4} fill={c.reticula} />
        </pattern>
        <radialGradient id={`${p}-borda`} cx=".5" cy=".48" r=".7">
          <stop offset=".35" stopColor="#FFFFFF" stopOpacity="0" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="1" />
        </radialGradient>
        <mask id={`${p}-so-borda`}><rect width={1600} height={900} fill={`url(#${p}-borda)`} /></mask>
        <clipPath id={`${p}-dentro`}><rect x={610} y={420} width={380} height={210} rx={30} /></clipPath>
      </defs>
      <rect width={1600} height={900} fill={c.fundo} />
      <path d={raios} fill={c.raios} />
      <rect width={1600} height={900} fill={`url(#${p}-reticula)`} opacity={0.4} mask={`url(#${p}-so-borda)`} />
      {/* a cabine, balançando */}
      <g transform="translate(800 520) scale(1.3) translate(-800 -470) rotate(-7 800 300)">
        <path d="M800 -20 V300" stroke={TINTA} strokeWidth={22} strokeLinecap="round" />
        {[[-1, 0], [1, 0]].map(([l], i) => <path key={i} d={`M${800 + l * 260} 240 Q${800 + l * 300} 300 ${800 + l * 260} 360`} stroke={TINTA} strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.75} />)}
        <path d="M570 400 Q800 250 1030 400 Z" fill={c.telhado} stroke={TINTA} strokeWidth={9} strokeLinejoin="round" />
        <circle cx={800} cy={300} r={20} fill="#FFD23F" stroke={TINTA} strokeWidth={7} />
        <rect x={580} y={396} width={440} height={300} rx={46} fill={c.casco} stroke={TINTA} strokeWidth={9} />
        <rect x={610} y={420} width={380} height={210} rx={30} fill="#FFF6DC" />
        <g clipPath={`url(#${p}-dentro)`}>
          <Boneco p={p} x={705} y={520} r={70} pessoa={esq} href={hEsq} pose={v.poses[0]} camisa={c.camisas[0]} suor={v.poses[0] === 'susto'} />
          <Boneco p={p} x={900} y={520} r={70} pessoa={dir} href={hDir} pose={v.poses[1]} camisa={c.camisas[1]} suor={v.poses[1] === 'susto'} />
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
      <path d={explosao(1300, 770, 250, 92, 11)} fill={c.explosao} stroke={TINTA} strokeWidth={8} strokeLinejoin="round" transform="rotate(4 1300 770)" />
      <Texto x={1300} y={786} tam={44} cor="#FFFFFF" contorno={TINTA} fonte={F_PESADA}>{`${primeiroNome(esq.nome).toUpperCase()} & ${primeiroNome(dir.nome).toUpperCase()}`}</Texto>
      <rect x={14} y={14} width={1572} height={872} rx={8} fill="none" stroke={TINTA} strokeWidth={16} />
    </>
  );
}

// ── 4. Festa ─────────────────────────────────────────────────────────────────

function Festa({ p, d, frase, esq, dir, hEsq, hDir, v }: Montagem) {
  const c = v.festa ?? FESTA_PADRAO;
  const sorte = sorteio(d.semente + 3);
  const CORES = c.confete;
  const confete = Array.from({ length: 70 }, () => ({ x: sorte() * 1600, y: sorte() * 900, g: sorte() * 180, c: CORES[Math.floor(sorte() * CORES.length)], l: 10 + sorte() * 10 }));
  const fogos: [number, number, number, string][] = [[1180, 150, 110, CORES[1]], [1480, 300, 80, CORES[0]], [140, 120, 70, CORES[2]], [1080, 380, 60, CORES[3]], [1500, 90, 50, CORES[4]]];
  const linhas = quebrar(FESTA_TODAS[frase], 24);
  const setor = setorDaDupla(esq, dir);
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
          <stop offset="0" stopColor={c.noite[0]} /><stop offset=".6" stopColor={c.noite[1]} /><stop offset="1" stopColor={c.noite[2]} />
        </linearGradient>
        <linearGradient id={`${p}-por`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.por[0]} /><stop offset=".55" stopColor={c.por[1]} /><stop offset="1" stopColor={c.por[2]} />
        </linearGradient>
        <linearGradient id={`${p}-ouro`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.ouro[0]} /><stop offset=".5" stopColor={c.ouro[1]} /><stop offset="1" stopColor={c.ouro[2]} />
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
          <Boneco p={p} x={545} y={420} r={80} pessoa={esq} href={hEsq} pose={v.poses[0]} camisa={c.camisas[0]} chapeu={c.chapeus[0]} />
          <Boneco p={p} x={760} y={430} r={80} pessoa={dir} href={hDir} pose={v.poses[1]} camisa={c.camisas[1]} chapeu={c.chapeus[1]} />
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
      <Texto x={1290} y={712} tam={44} cor={c.nomes} fonte={F_MAO} peso={700}>{`${primeiroNome(esq.nome)} & ${primeiroNome(dir.nome)}`}</Texto>
      <Texto x={1290} y={760} tam={24} peso={700} cor={c.rodape}>{rodape(d, setor)}</Texto>
    </>
  );
}

// ── 5. Tirinha (a cabine de fotos) ───────────────────────────────────────────

function Tirinha({ p, d, frase, esq, dir, hEsq, hDir, v }: Montagem) {
  const c = v.tirinha ?? TIRINHA_PADRAO;
  const pares = v.maisPoses && v.maisPoses.length >= 3 ? v.maisPoses : [v.poses, v.poses, v.poses];
  const setor = setorDaDupla(esq, dir);
  const dobras = (x0: number, lado: 1 | -1) => [45, 100, 155].map(dx => (
    <path key={dx} d={`M${x0 + lado * dx} 0 Q${x0 + lado * (dx - 28)} 450 ${x0 + lado * (dx + 12)} 900`} stroke={c.cortina[1]} strokeWidth={10} fill="none" opacity={0.6} />
  ));
  const lampadas: [number, number][] = [];
  for (let x = 540; x <= 1060; x += 40) lampadas.push([x, 88], [x, 168]);
  for (const y of [114, 142]) lampadas.push([514, y], [1086, y]);
  const bando = `M0 0 H1600 V30 ${Array.from({ length: 16 }, (_, i) => `Q${1600 - i * 100 - 50} 78 ${1600 - (i + 1) * 100} 30`).join(' ')} Z`;
  return (
    <>
      <defs>
        <linearGradient id={`${p}-parede`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.parede[0]} /><stop offset="1" stopColor={c.parede[1]} /></linearGradient>
        <linearGradient id={`${p}-cortina`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={c.cortina[1]} /><stop offset=".5" stopColor={c.cortina[0]} /><stop offset="1" stopColor={c.cortina[1]} /></linearGradient>
        <radialGradient id={`${p}-luz`} cx=".5" cy=".45" r=".6"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".18" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></radialGradient>
        {[0, 1, 2].map(i => <clipPath key={i} id={`${p}-q${i}`}><rect x={175 + i * 425} y={225} width={400} height={400} /></clipPath>)}
      </defs>
      <rect width={1600} height={900} fill={`url(#${p}-parede)`} />
      <rect width={1600} height={900} fill={`url(#${p}-luz)`} />
      {/* as cortinas e o bandô */}
      <path d="M0 0 H230 Q160 420 210 900 H0 Z" fill={`url(#${p}-cortina)`} stroke={TINTA} strokeWidth={6} />
      {dobras(0, 1)}
      <path d="M1600 0 H1370 Q1440 420 1390 900 H1600 Z" fill={`url(#${p}-cortina)`} stroke={TINTA} strokeWidth={6} />
      {dobras(1600, -1)}
      <path d={bando} fill={c.cortina[0]} stroke={TINTA} strokeWidth={6} strokeLinejoin="round" />
      {/* a placa de lâmpadas */}
      <rect x={514} y={88} width={572} height={80} rx={16} fill={c.placa} stroke={TINTA} strokeWidth={6} />
      {lampadas.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={7} fill={c.lampada} stroke={TINTA} strokeWidth={2.5} />)}
      <Texto x={800} y={145} tam={46} cor={c.placaTexto} fonte={F_PESADA} espaco={4}>CABINE DE FOTOS</Texto>
      {/* a tira com as três fotos */}
      <g transform="rotate(-2 800 435)">
        <rect x={162} y={214} width={1300} height={470} rx={8} fill="#000000" opacity={0.35} />
        <rect x={150} y={200} width={1300} height={470} rx={8} fill="#FFFDF7" stroke={TINTA} strokeWidth={5} />
        {[0, 1, 2].map(i => {
          const fx = 175 + i * 425, fy = 225;
          const [pe, pd] = pares[i];
          return (
            <g key={i}>
              <rect x={fx} y={fy} width={400} height={400} fill={c.quadros[i]} />
              <g clipPath={`url(#${p}-q${i})`}>
                <RodaDeFundo cx={fx + 200} cy={fy + 360} r={250} cor="#FFFFFF" opacidade={0.5} />
                <Boneco p={`${p}q${i}`} x={fx + 130} y={fy + 170} r={58} pessoa={esq} href={hEsq} pose={pe} camisa={c.camisas[0]} suor={pe === 'susto'} />
                <Boneco p={`${p}q${i}`} x={fx + 270} y={fy + 170} r={58} pessoa={dir} href={hDir} pose={pd} camisa={c.camisas[1]} suor={pd === 'susto'} />
              </g>
              <rect x={fx} y={fy} width={400} height={400} fill="none" stroke={TINTA} strokeWidth={3} />
              <Texto x={fx + 200} y={fy + 432} tam={20} cor="#8A7A66" peso={800} espaco={6}>{`0${i + 1}`}</Texto>
            </g>
          );
        })}
      </g>
      <Texto x={800} y={746} tam={44} cor={c.texto} fonte={F_MAO} peso={700}>{FRASES_DA_TIRINHA[frase]}</Texto>
      <Texto x={800} y={810} tam={48} fonte={F_PESADA} contorno={TINTA}>{`${primeiroNome(esq.nome)} & ${primeiroNome(dir.nome)}`}</Texto>
      <Texto x={800} y={852} tam={22} peso={700} cor={c.rodape}>{rodape(d, setor)}</Texto>
    </>
  );
}

// ── 6. Jornal (a capa do «Diário da Virada») ─────────────────────────────────

function Jornal({ p, d, frase, esq, dir, hEsq, hDir, v }: Montagem) {
  const c = v.jornal ?? JORNAL_PADRAO;
  const sorte = sorteio(d.semente + 11);
  const setor = setorDaDupla(esq, dir);
  const A = primeiroNome(esq.nome), B = primeiroNome(dir.nome);
  const manchete = quebrar(MANCHETES[frase], 26).slice(0, 2);
  const subtitulo = quebrar(`${A} e ${B} contam tudo:`, 30);
  const fala = quebrar(`«${FALAS_DO_JORNAL[Math.floor(d.semente / 3) % FALAS_DO_JORNAL.length]}»`, 28);
  const data = new Date(d.quando).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  const topoTexto = 380 + subtitulo.length * 42 + fala.length * 42 + 18;
  const barras = [940, 1250].flatMap(x => Array.from({ length: 8 }, (_, i) => ({ x, y: topoTexto + i * 25, w: (i === 7 ? 0.45 : 0.8 + sorte() * 0.2) * 290 })));
  return (
    <>
      <defs>
        <clipPath id={`${p}-foto`}><rect x={60} y={350} width={840} height={440} /></clipPath>
        <clipPath id={`${p}-janela`}><rect x={262} y={486} width={436} height={270} rx={30} /></clipPath>
        <linearGradient id={`${p}-ceu`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.ceu[0]} /><stop offset="1" stopColor={c.ceu[1]} /></linearGradient>
        <pattern id={`${p}-pontos`} width={9} height={9} patternUnits="userSpaceOnUse"><circle cx={4.5} cy={4.5} r={1.6} fill={c.tinta} /></pattern>
        <radialGradient id={`${p}-velho`} cx=".5" cy=".5" r=".75"><stop offset=".6" stopColor={c.tinta} stopOpacity="0" /><stop offset="1" stopColor={c.tinta} stopOpacity=".16" /></radialGradient>
      </defs>
      <rect width={1600} height={900} fill={c.papel} />
      <rect width={1600} height={900} fill={`url(#${p}-velho)`} />
      {/* o cabeçalho */}
      <rect x={60} y={38} width={210} height={70} fill="none" stroke={c.tinta} strokeWidth={2} />
      <Texto x={165} y={68} tam={18} peso={800} cor={c.destaque} espaco={2}>EDIÇÃO EXTRA</Texto>
      <Texto x={165} y={94} tam={16} peso={600} cor={c.tinta}>só tem notícia boa</Texto>
      <rect x={1330} y={38} width={210} height={70} fill="none" stroke={c.tinta} strokeWidth={2} />
      <Texto x={1435} y={68} tam={18} peso={800} cor={c.destaque} espaco={2}>PREÇO</Texto>
      <Texto x={1435} y={94} tam={16} peso={600} cor={c.tinta}>um sorriso</Texto>
      <Texto x={800} y={98} tam={84} fonte={F_SERIFA} peso={700} cor={c.tinta}>O Diário da Virada</Texto>
      <path d="M60 122 H1540" stroke={c.tinta} strokeWidth={4} />
      <path d="M60 130 H1540" stroke={c.tinta} strokeWidth={1.5} />
      <Texto x={800} y={160} tam={19} peso={700} cor={c.tinta} espaco={3}>{`${data.toUpperCase()}  ·  CABINE ${d.cabine + 1}${setor ? `  ·  ${setor.toUpperCase()}` : ''}`}</Texto>
      <path d="M60 176 H1540" stroke={c.tinta} strokeWidth={1.5} />
      {manchete.map((l, i) => <Texto key={i} x={800} y={246 + i * 64} tam={60} fonte={F_PESADA} cor={c.tinta}>{l}</Texto>)}
      {/* a foto da capa */}
      <g clipPath={`url(#${p}-foto)`}>
        <rect x={60} y={350} width={840} height={440} fill={`url(#${p}-ceu)`} />
        <RodaDeFundo cx={480} cy={700} r={420} cor="#FFFFFF" opacidade={0.45} />
        <path d="M480 340 V420" stroke={TINTA} strokeWidth={18} strokeLinecap="round" />
        <path d="M220 478 Q480 360 740 478 Z" fill={c.destaque} stroke={TINTA} strokeWidth={7} strokeLinejoin="round" />
        <rect x={232} y={468} width={496} height={360} rx={44} fill="#FFFDF7" stroke={TINTA} strokeWidth={7} />
        <rect x={262} y={486} width={436} height={270} rx={30} fill="#FFF6DC" />
        <g clipPath={`url(#${p}-janela)`}>
          <Boneco p={p} x={400} y={600} r={70} pessoa={esq} href={hEsq} pose={v.poses[0]} camisa={c.camisas[0]} suor={v.poses[0] === 'susto'} />
          <Boneco p={p} x={560} y={600} r={70} pessoa={dir} href={hDir} pose={v.poses[1]} camisa={c.camisas[1]} suor={v.poses[1] === 'susto'} />
        </g>
        <rect x={262} y={486} width={436} height={270} rx={30} fill="none" stroke={TINTA} strokeWidth={5} />
        <rect x={60} y={350} width={840} height={440} fill={`url(#${p}-pontos)`} opacity={0.12} />
      </g>
      <rect x={60} y={350} width={840} height={440} fill="none" stroke={c.tinta} strokeWidth={3} />
      <g transform="rotate(8 790 397)">
        <rect x={690} y={370} width={200} height={54} rx={6} fill={c.papel} fillOpacity={0.85} stroke={c.selo} strokeWidth={5} />
        <Texto x={790} y={408} tam={28} cor={c.selo} fonte={F_PESADA} espaco={3}>EXCLUSIVO</Texto>
      </g>
      <Texto x={60} y={822} ancora="start" tam={22} fonte={F_SERIFA} italico peso={400} cor={c.tinta}>{`Foto: cabine ${d.cabine + 1}. ${A} e ${B}, lá no alto da roda-gigante.`}</Texto>
      {/* a matéria */}
      {subtitulo.map((l, i) => <Texto key={`s${i}`} x={940} y={380 + i * 42} ancora="start" tam={34} fonte={F_SERIFA} peso={700} cor={c.tinta}>{l}</Texto>)}
      {fala.map((l, i) => <Texto key={`f${i}`} x={940} y={380 + subtitulo.length * 42 + i * 42} ancora="start" tam={34} fonte={F_SERIFA} italico peso={400} cor={c.destaque}>{l}</Texto>)}
      {barras.map((b, i) => <rect key={i} x={b.x} y={b.y} width={b.w} height={10} rx={3} fill={c.tinta} opacity={0.22} />)}
      <path d="M60 842 H1540" stroke={c.tinta} strokeWidth={1.5} />
      <Texto x={60} y={872} ancora="start" tam={18} peso={700} cor={c.tinta}>Previsão para 2027: céu limpo e 100% de meta  ·  Pág. 1</Texto>
    </>
  );
}

// ── 7. Postal (o cartão-postal) ──────────────────────────────────────────────

function CenaDoPostal({ p, c, semente }: { p: string; c: PaletaPostal; semente: number }) {
  const sorte = sorteio(semente + 5);
  if (c.cena === 'mar') {
    return (
      <g>
        <defs><linearGradient id={`${p}-mar`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3FA7E8" /><stop offset="1" stopColor="#0B4F8A" /></linearGradient></defs>
        <rect x={0} y={640} width={1600} height={260} fill={`url(#${p}-mar)`} />
        {[662, 704, 752, 808].map((y, i) => (
          <path key={i} d={`M${-40 + i * 30} ${y} ${Array.from({ length: 18 }, () => 'q50 -10 100 0').join(' ')}`} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={4} fill="none" />
        ))}
        {c.astro === 'sol' && [0, 1, 2, 3].map(i => <rect key={i} x={905 - i * 14} y={652 + i * 22} width={110 + i * 28} height={7} rx={3} fill="#FFE58A" opacity={0.75 - i * 0.15} />)}
        <path d="M0 812 Q300 752 620 796 T1000 900 H0 Z" fill="#F2D59A" stroke="#C9A25A" strokeWidth={3} />
      </g>
    );
  }
  if (c.cena === 'cidade') {
    const predios: { x: number; w: number; h: number }[] = [];
    for (let x = 0; x < 1600;) { const w = 70 + sorte() * 90; predios.push({ x, w, h: 130 + sorte() * 230 }); x += w + 6; }
    return (
      <g>
        {predios.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={900 - b.h} width={b.w} height={b.h} fill={i % 2 ? '#1B1A3E' : '#232252'} />
            {Array.from({ length: Math.floor(b.h / 30) }, (_, l) => Array.from({ length: Math.floor((b.w - 14) / 22) }, (_, k) => (
              sorte() > 0.55 ? <rect key={`${l}-${k}`} x={b.x + 10 + k * 22} y={900 - b.h + 14 + l * 30} width={11} height={15} fill="#FFE58A" opacity={0.85} /> : null
            )))}
          </g>
        ))}
      </g>
    );
  }
  if (c.cena === 'neve') {
    const pinheiro = (x: number, y: number, s: number, k: number) => (
      <g key={k}>
        <path d={`M${x} ${y - 130 * s} L${x + 55 * s} ${y} L${x - 55 * s} ${y} Z`} fill="#1E5E3A" stroke="#123D26" strokeWidth={3} strokeLinejoin="round" />
        <path d={`M${x} ${y - 130 * s} L${x + 22 * s} ${y - 78 * s} L${x - 22 * s} ${y - 78 * s} Z`} fill="#FFFFFF" />
        <rect x={x - 8 * s} y={y} width={16 * s} height={22 * s} fill="#6B3E1F" />
      </g>
    );
    return (
      <g>
        <path d="M0 690 Q320 600 720 680 T1600 640 V900 H0 Z" fill="#DCEAF7" />
        <path d="M0 770 Q420 700 860 760 T1600 740 V900 H0 Z" fill="#F7FBFF" stroke="#C7DAEC" strokeWidth={3} />
        {[[90, 760, 1], [200, 790, 0.8], [1450, 760, 1.1], [1340, 800, 0.8], [1530, 820, 0.7]].map(([x, y, s], k) => pinheiro(x, y, s, k))}
        {Array.from({ length: 80 }, (_, i) => <circle key={i} cx={sorte() * 1600} cy={sorte() * 900} r={2 + sorte() * 4} fill="#FFFFFF" opacity={0.8} />)}
      </g>
    );
  }
  return (
    <g>
      <path d="M0 700 Q360 610 760 690 T1600 650 V900 H0 Z" fill="#8BD07E" />
      <path d="M0 780 Q420 710 880 770 T1600 750 V900 H0 Z" fill="#62B35C" stroke="#4A9445" strokeWidth={3} />
      {Array.from({ length: 70 }, (_, i) => {
        const x = sorte() * 1600, y = 730 + sorte() * 160;
        return <circle key={i} cx={x} cy={y} r={4 + sorte() * 3} fill={['#FFFFFF', '#FFD23F', '#FF7BB0', '#B48BEA'][i % 4]} stroke="#3B2614" strokeWidth={1} />;
      })}
    </g>
  );
}

function Postal({ p, d, frase, esq, dir, hEsq, hDir, v }: Montagem) {
  const c = v.postal ?? POSTAL_PADRAO;
  const setor = setorDaDupla(esq, dir);
  const linhas = quebrar(FRASES_DO_POSTAL[frase], 30).slice(0, 2);
  const A = primeiroNome(esq.nome), B = primeiroNome(dir.nome);
  return (
    <>
      <defs>
        <linearGradient id={`${p}-ceu`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.ceu[0]} /><stop offset=".6" stopColor={c.ceu[1]} /><stop offset="1" stopColor={c.ceu[2]} />
        </linearGradient>
        <linearGradient id={`${p}-casco`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.casco[0]} /><stop offset="1" stopColor={c.casco[1]} /></linearGradient>
        <clipPath id={`${p}-janela`}><rect x={372} y={414} width={376} height={226} rx={32} /></clipPath>
      </defs>
      <rect width={1600} height={900} fill={`url(#${p}-ceu)`} />
      {c.astro === 'sol'
        ? <g><circle cx={960} cy={170} r={92} fill="#FFF4C2" opacity={0.35} /><circle cx={960} cy={170} r={64} fill="#FFE066" stroke="#F2A900" strokeWidth={5} /></g>
        : <g><circle cx={960} cy={170} r={88} fill="#FFF7D6" opacity={0.16} /><circle cx={960} cy={170} r={58} fill="#FFF4D2" /></g>}
      <path d="M990 900 L1120 560 L1250 900" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={12} fill="none" />
      <RodaDeFundo cx={1120} cy={560} r={300} cor="#FFFFFF" opacidade={0.55} luzes={['#FFE58A', '#FF9AD0', '#9BE8FF']} />
      <CenaDoPostal p={p} c={c} semente={d.semente} />
      {/* o título */}
      <Texto x={90} y={150} ancora="start" tam={92} fonte={F_PESADA} cor={c.titulo} contorno={c.tituloSombra}>LEMBRANÇAS</Texto>
      <Texto x={96} y={222} ancora="start" tam={50} fonte={F_MAO} peso={700} cor="#FFFFFF" contorno={c.tituloSombra}>da Roda-Gigante · 2027</Texto>
      {/* a cabine */}
      <path d="M560 262 V350" stroke={TINTA} strokeWidth={22} strokeLinecap="round" />
      <path d="M560 262 V350" stroke="#F2C14E" strokeWidth={12} strokeLinecap="round" />
      <path d="M330 400 Q560 300 790 400 Z" fill={c.telhado} stroke={TINTA} strokeWidth={7} strokeLinejoin="round" />
      <circle cx={560} cy={344} r={16} fill="#F2C14E" stroke={TINTA} strokeWidth={5} />
      <rect x={340} y={392} width={440} height={330} rx={50} fill={`url(#${p}-casco)`} stroke={TINTA} strokeWidth={7} />
      <rect x={372} y={414} width={376} height={226} rx={32} fill="#FFFBEF" />
      <g clipPath={`url(#${p}-janela)`}>
        <Boneco p={p} x={482} y={520} r={62} pessoa={esq} href={hEsq} pose={v.poses[0]} camisa={c.camisas[0]} suor={v.poses[0] === 'susto'} />
        <Boneco p={p} x={638} y={520} r={62} pessoa={dir} href={hDir} pose={v.poses[1]} camisa={c.camisas[1]} suor={v.poses[1] === 'susto'} />
      </g>
      <rect x={372} y={414} width={376} height={226} rx={32} fill="none" stroke={TINTA} strokeWidth={5} />
      <circle cx={560} cy={684} r={26} fill="#F2C14E" stroke={TINTA} strokeWidth={5} />
      <Texto x={560} y={696} tam={32} cor={TINTA}>{d.cabine + 1}</Texto>
      {/* o selo */}
      <g transform="rotate(4 1415 170)">
        <rect x={1330} y={70} width={170} height={200} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={16} strokeDasharray="0.1 12" strokeLinecap="round" />
        <rect x={1344} y={84} width={142} height={172} fill={c.selo} />
        <RodaDeFundo cx={1415} cy={164} r={44} cor="#FFFFFF" opacidade={0.9} />
        <Texto x={1415} y={106} tam={13} peso={800} espaco={2}>CORREIO DA RODA</Texto>
        <Texto x={1415} y={244} tam={34} fonte={F_PESADA}>2027</Texto>
      </g>
      {/* o carimbo */}
      <g opacity={0.82}>
        <g stroke={c.carimbo} fill="none">
          <circle cx={1290} cy={300} r={80} strokeWidth={5} />
          <circle cx={1290} cy={300} r={66} strokeWidth={2} />
          {[272, 300, 328].map(y => <path key={y} d={`M1040 ${y} q20 -12 40 0 t40 0 t40 0 t40 0`} strokeWidth={4} />)}
        </g>
        <Texto x={1290} y={280} tam={14} peso={800} cor={c.carimbo} espaco={2}>RODA-GIGANTE</Texto>
        <Texto x={1290} y={310} tam={24} peso={900} cor={c.carimbo}>{dataCurta(d.quando)}</Texto>
        <Texto x={1290} y={336} tam={14} peso={800} cor={c.carimbo} espaco={2}>{`CABINE ${d.cabine + 1}`}</Texto>
      </g>
      {/* o recado */}
      <g transform="rotate(-2 1220 755)">
        <rect x={900} y={680} width={640} height={150} rx={14} fill={c.papel} opacity={0.95} stroke={TINTA} strokeWidth={3} />
        {linhas.map((l, i) => <Texto key={i} x={930} y={(linhas.length > 1 ? 722 : 740) + i * 44} ancora="start" tam={34} fonte={F_MAO} peso={700} cor={c.texto}>{l}</Texto>)}
        <Texto x={1510} y={810} ancora="end" tam={30} fonte={F_MAO} peso={700} cor={c.texto}>{`— ${A} & ${B}`}</Texto>
      </g>
      <Texto x={70} y={850} ancora="start" tam={22} peso={700} cor="#FFFFFF" contorno={TINTA}>{rodape(d, setor)}</Texto>
      {/* a borda do cartão */}
      <rect x={17} y={17} width={1566} height={866} rx={24} fill="none" stroke={c.papel} strokeWidth={34} />
      <rect x={34} y={34} width={1532} height={832} rx={12} fill="none" stroke={TINTA} strokeOpacity={0.35} strokeWidth={3} />
    </>
  );
}

const MONTAGENS: Record<Modelo, (m: Montagem) => ReactElement> = { fofo: Fofo, estreia: Estreia, gibi: Gibi, festa: Festa, tirinha: Tirinha, jornal: Jornal, postal: Postal };

// ── As variações (02/12/2026) ────────────────────────────────────────────────

interface PaletaFofo {
  ceu: readonly [string, string, string, string]; astro: 'lua' | 'lua-cheia' | 'sol'; estrelas: number; aurora?: boolean; neve?: boolean;
  casco: readonly [string, string]; telhado: string; destaque: string; camisas: readonly [string, string]; rotulo: string; rodape: string;
}
interface PaletaEstreia { fundo: readonly [string, string, string]; ouro: readonly [string, string, string]; linha: string; retrato: string; semFoto: string }
interface PaletaGibi { fundo: string; raios: string; reticula: string; telhado: string; casco: string; explosao: string; camisas: readonly [string, string] }
interface PaletaFesta {
  noite: readonly [string, string, string]; por: readonly [string, string, string]; ouro: readonly [string, string, string];
  confete: readonly string[]; camisas: readonly [string, string]; chapeus: readonly [string, string]; nomes: string; rodape: string;
}
interface PaletaTirinha {
  parede: readonly [string, string]; cortina: readonly [string, string]; placa: string; placaTexto: string; lampada: string;
  quadros: readonly [string, string, string]; camisas: readonly [string, string]; texto: string; rodape: string;
}
interface PaletaJornal { papel: string; tinta: string; destaque: string; ceu: readonly [string, string]; camisas: readonly [string, string]; selo: string }
interface PaletaPostal {
  papel: string; ceu: readonly [string, string, string]; cena: 'mar' | 'cidade' | 'neve' | 'campo'; astro: 'sol' | 'lua';
  titulo: string; tituloSombra: string; casco: readonly [string, string]; telhado: string; camisas: readonly [string, string];
  selo: string; carimbo: string; texto: string;
}

export interface Variacao {
  /** Fica gravado na escolha do Cleber: não renomear. */
  id: string;
  modelo: Modelo;
  nome: string;
  poses: readonly [Pose, Pose];
  /** A tirinha: as poses de cada uma das três fotos. */
  maisPoses?: readonly (readonly [Pose, Pose])[];
  fofo?: PaletaFofo; estreia?: PaletaEstreia; gibi?: PaletaGibi; festa?: PaletaFesta;
  tirinha?: PaletaTirinha; jornal?: PaletaJornal; postal?: PaletaPostal;
}

const FOFO_PADRAO: PaletaFofo = {
  ceu: ['#2E2A63', '#7A5BA8', '#F29CB7', '#FFD3A1'], astro: 'lua', estrelas: 46,
  casco: ['#FFC2D3', '#F27BA0'], telhado: '#FF8FB1', destaque: '#FF5C8A', camisas: ['#8E5BD6', '#3F9FE0'], rotulo: '#C2416B', rodape: '#FFF1BE',
};
const ESTREIA_PADRAO: PaletaEstreia = { fundo: ['#1F2A5A', '#0B1128', '#04060F'], ouro: ['#FFF1BE', '#E6C36A', '#A9802A'], linha: '#E6C36A', retrato: '#0A0F24', semFoto: '#1B2550' };
const GIBI_PADRAO: PaletaGibi = { fundo: '#FFD23F', raios: '#FFBE0B', reticula: '#E39B00', telhado: '#E0464B', casco: '#2FB5B0', explosao: '#E0464B', camisas: ['#E06AA8', '#3F6FE0'] };
const FESTA_PADRAO: PaletaFesta = {
  noite: ['#0A0F2E', '#1E2B6E', '#3B2A7C'], por: ['#3B4BA8', '#C46AB0', '#FFB27A'], ouro: ['#FFF4C2', '#FFD23F', '#E09A12'],
  confete: ['#FF6FB5', '#FFD23F', '#5BE0FF', '#9DFF7A', '#FF8A3D', '#B48BEA'], camisas: ['#FF6FB5', '#FFB020'], chapeus: ['#5BE0FF', '#FF6FB5'], nomes: '#FFD23F', rodape: '#C9D2FF',
};
const TIRINHA_PADRAO: PaletaTirinha = {
  parede: ['#3A0D16', '#1E060C'], cortina: ['#C81D3A', '#7A0F22'], placa: '#FFD23F', placaTexto: '#7A0F22', lampada: '#FFF4C2',
  quadros: ['#FFB3C7', '#9BE8FF', '#FFE58A'], camisas: ['#8E5BD6', '#2FAE78'], texto: '#FFF1BE', rodape: '#F6C9D2',
};
const JORNAL_PADRAO: PaletaJornal = { papel: '#F3EDDC', tinta: '#1E1B18', destaque: '#B3203A', ceu: ['#9FB8D9', '#E8D9C0'], camisas: ['#B3203A', '#2F5BD8'], selo: '#B3203A' };
const POSTAL_PADRAO: PaletaPostal = {
  papel: '#FFF8EC', ceu: ['#FF9A62', '#FFC98B', '#FFE9C7'], cena: 'mar', astro: 'sol', titulo: '#FFD23F', tituloSombra: '#B3203A',
  casco: ['#9BE8FF', '#2E9BEA'], telhado: '#FF7A59', camisas: ['#FF5C8A', '#2FAE78'], selo: '#2E9BEA', carimbo: '#7A1022', texto: '#3A2A1E',
};

/** Todas as variações, na ordem da vitrine. As quatro primeiras são as originais (01/12). */
export const VARIACOES: readonly Variacao[] = [
  { id: 'fofo-entardecer', modelo: 'fofo', nome: 'Fofinha · entardecer', poses: ['coracao', 'tchau'], fofo: FOFO_PADRAO },
  { id: 'estreia-marinho', modelo: 'estreia', nome: 'Estreia · marinho e ouro', poses: ['tchau', 'tchau'], estreia: ESTREIA_PADRAO },
  { id: 'gibi-amarelo', modelo: 'gibi', nome: 'Gibi · amarelo', poses: ['susto', 'relax'], gibi: GIBI_PADRAO },
  { id: 'festa-azul', modelo: 'festa', nome: 'Festa · noite azul', poses: ['selfie', 'vitoria'], festa: FESTA_PADRAO },

  { id: 'fofo-noite', modelo: 'fofo', nome: 'Fofinha · noite de lua cheia', poses: ['abracoE', 'abracoD'], fofo: {
    ceu: ['#0B1033', '#1B2A6B', '#3A4FA0', '#6F7FD1'], astro: 'lua-cheia', estrelas: 90,
    casco: ['#E2D3FF', '#9C7BEA'], telhado: '#B79CFF', destaque: '#FF7BB0', camisas: ['#FF7BB0', '#4FD1C5'], rotulo: '#6B4FD8', rodape: '#DDE3FF' } },
  { id: 'fofo-dia', modelo: 'fofo', nome: 'Fofinha · dia de sol', poses: ['vitoria', 'aceno2'], fofo: {
    ceu: ['#4AAEF5', '#86CDFF', '#C6EBFF', '#FFF4D2'], astro: 'sol', estrelas: 0,
    casco: ['#C2F5DE', '#4FC99A'], telhado: '#7FE0B5', destaque: '#FF7A59', camisas: ['#FF7A59', '#5B6CFF'], rotulo: '#2C9C6E', rodape: '#FFFFFF' } },
  { id: 'fofo-aurora', modelo: 'fofo', nome: 'Fofinha · aurora', poses: ['faisca', 'coracao'], fofo: {
    ceu: ['#06142A', '#0F3B4A', '#2F6F6B', '#5B4A8F'], astro: 'lua', estrelas: 70, aurora: true,
    casco: ['#FFE9A0', '#F2B632'], telhado: '#FFD23F', destaque: '#FF6F91', camisas: ['#6BD6FF', '#FF8A3D'], rotulo: '#B8860B', rodape: '#CFFFE9' } },

  { id: 'estreia-vinho', modelo: 'estreia', nome: 'Estreia · vinho e ouro', poses: ['tchau', 'tchau'], estreia: {
    fundo: ['#5A1F2E', '#2B0A12', '#12040A'], ouro: ['#FFF1BE', '#E6C36A', '#A9802A'], linha: '#E6C36A', retrato: '#1E060C', semFoto: '#4A1424' } },
  { id: 'estreia-esmeralda', modelo: 'estreia', nome: 'Estreia · esmeralda e prata', poses: ['tchau', 'tchau'], estreia: {
    fundo: ['#1F5A44', '#0B281E', '#04100B'], ouro: ['#FFFFFF', '#C9D3D8', '#7E8B93'], linha: '#C9D3D8', retrato: '#06180F', semFoto: '#174A37' } },
  { id: 'estreia-noir', modelo: 'estreia', nome: 'Estreia · preto e rosé', poses: ['tchau', 'tchau'], estreia: {
    fundo: ['#2E2A2E', '#141216', '#060507'], ouro: ['#FFE6DD', '#E8A99A', '#A8665A'], linha: '#E8A99A', retrato: '#0E0C0E', semFoto: '#2A2226' } },

  { id: 'gibi-azul', modelo: 'gibi', nome: 'Gibi · azul', poses: ['pensando', 'relax'], gibi: {
    fundo: '#5BC0FF', raios: '#2E9BEA', reticula: '#1C6FB8', telhado: '#FF8A3D', casco: '#FFD23F', explosao: '#FF5C5C', camisas: ['#FF6FB5', '#2FBF71'] } },
  { id: 'gibi-rosa', modelo: 'gibi', nome: 'Gibi · rosa choque', poses: ['susto', 'danca'], gibi: {
    fundo: '#FF8CC0', raios: '#FF5AA2', reticula: '#C2185B', telhado: '#2FB5B0', casco: '#FFD23F', explosao: '#3F6FE0', camisas: ['#FFD23F', '#3F6FE0'] } },
  { id: 'gibi-verde', modelo: 'gibi', nome: 'Gibi · verde-limão', poses: ['cruzado', 'susto'], gibi: {
    fundo: '#C2F56A', raios: '#9BDB3F', reticula: '#5A9A14', telhado: '#8E5BD6', casco: '#FF8A3D', explosao: '#8E5BD6', camisas: ['#2E9BEA', '#E0464B'] } },

  { id: 'festa-neon', modelo: 'festa', nome: 'Festa · neon', poses: ['danca', 'faisca'], festa: {
    noite: ['#1A0533', '#3A0B6B', '#6A1B9A'], por: ['#5B2BB5', '#E0559F', '#FF9E6B'], ouro: ['#FFF4C2', '#FFD23F', '#E09A12'],
    confete: ['#FF3CAC', '#FFE74C', '#00F0FF', '#7CFF6B', '#B388FF', '#FF8A3D'], camisas: ['#00D1E0', '#FF3CAC'], chapeus: ['#FFE74C', '#7CFF6B'], nomes: '#FFE74C', rodape: '#E2CCFF' } },
  { id: 'festa-champanhe', modelo: 'festa', nome: 'Festa · champanhe', poses: ['brinde', 'brinde'], festa: {
    noite: ['#120D05', '#2B1F0A', '#4A3612'], por: ['#6B4E1F', '#C8963E', '#FFE0A3'], ouro: ['#FFF8DC', '#F2C14E', '#B07A10'],
    confete: ['#F2C14E', '#FFF4C2', '#E0B35A', '#FFFFFF', '#C9A24A', '#F7E7B4'], camisas: ['#1E1E24', '#7A1F3D'], chapeus: ['#F2C14E', '#FFF4C2'], nomes: '#FFE7A3', rodape: '#EEDDB8' } },
  { id: 'festa-turquesa', modelo: 'festa', nome: 'Festa · turquesa e coral', poses: ['abracoE', 'abracoD'], festa: {
    noite: ['#032B33', '#0B4F5C', '#11707A'], por: ['#2AA7A1', '#7FD8C8', '#FFC9A8'], ouro: ['#FFF4C2', '#FFD23F', '#E09A12'],
    confete: ['#FF7F6B', '#FFD23F', '#FFFFFF', '#7CFFE0', '#FF5C8A', '#B8F2E6'], camisas: ['#FF7F6B', '#2B59C3'], chapeus: ['#FFD23F', '#7CFFE0'], nomes: '#FFB4A2', rodape: '#C8F2EC' } },
];

/** As 4 originais (01/12), na ordem de `MODELOS`: a foto de cada semente antiga sai igual. */
const IDS_ORIGINAIS: readonly string[] = ['fofo-entardecer', 'estreia-marinho', 'gibi-amarelo', 'festa-azul'];
const ORIGINAIS: readonly Variacao[] = IDS_ORIGINAIS.map(id => VARIACOES.find(v => v.id === id)!).filter(Boolean);

/**
 * As que valem nas fotos de verdade: as 16 (Cleber, 02/12/2026: «pode lançar»).
 * Para tirar alguma, apague o id daqui (nunca renomeie nem troque a ordem de
 * `VARIACOES`: muda as fotos já tiradas depois de `VARIACOES_DESDE`).
 */
export const IDS_ATIVOS: readonly string[] = VARIACOES.map(v => v.id);
export const VARIACOES_ATIVAS: readonly Variacao[] = IDS_ATIVOS.map(id => VARIACOES.find(v => v.id === id)!).filter(Boolean);

/**
 * As fotos tiradas ANTES disto continuam com as 4 originais (o modelo sai da
 * semente: sem isso, as fotos que já estavam no livro mudariam de cara).
 */
export const VARIACOES_DESDE = Date.parse('2026-12-02T14:01:00Z');

/** Entre quais variações a foto (pela hora em que foi tirada) sorteia. */
export const variacoesDaFoto = (quando: number): readonly Variacao[] => (quando < VARIACOES_DESDE ? ORIGINAIS : VARIACOES_ATIVAS);

// ── A variedade (02/12/2026, tarde) ──────────────────────────────────────────
/*
 * «Nas variações de fotos, está baixa e acaba se repetindo.» Nas fotos tiradas
 * a partir de `VARIEDADE_DESDE`:
 *
 *   • com o NÚMERO da foto (o banco dá: 1ª, 2ª…; migration 20261202170000), o
 *     desenho sai do rodízio (`escolhaPelaOrdem`): os 36 fundos dos 7 modelos
 *     em fila, um modelo de cada vez — fotos seguidas nunca repetem o modelo,
 *     um fundo só volta depois de passar por todos, e quando volta vem com
 *     outras poses e outra frase;
 *   • sem o número (o banco ainda sem a migration), a semente sorteia cada
 *     parte por conta própria (`escolhaVariada`): modelo, fundo, poses, frase.
 *
 * As fotos de antes continuam como estavam (`escolhaDaFoto` com as 16).
 * ATENÇÃO: `VARIEDADE_DESDE` tem de ser a hora em que isto for publicado —
 * fotos tiradas antes dela com o código velho mudariam de cara.
 */
export const VARIEDADE_DESDE = Date.parse('2026-12-02T15:00:00Z');

/** Um fundo de um modelo (o id fica no id da variação: não renomear). */
export interface Fundo { id: string; nome: string; modelo: Modelo; paleta: NonNullable<Variacao[Modelo]> }

const doModelo = (m: Modelo): Fundo[] => VARIACOES.filter(v => v.modelo === m)
  .map(v => ({ id: v.id, nome: v.nome.split(' · ')[1] ?? v.nome, modelo: m, paleta: v[m]! }));

/** Os fundos de cada modelo: os das 16 variações e os novos. */
export const FUNDOS: Record<Modelo, readonly Fundo[]> = {
  fofo: [...doModelo('fofo'),
    { id: 'fofo-neve', nome: 'noite de neve', modelo: 'fofo', paleta: {
      ceu: ['#1B2A4A', '#3D5A80', '#98C1D9', '#E0FBFC'], astro: 'lua-cheia', estrelas: 30, neve: true,
      casco: ['#FFFFFF', '#BFD7EA'], telhado: '#E0464B', destaque: '#E0464B', camisas: ['#2FAE78', '#E0464B'], rotulo: '#B3203A', rodape: '#FFFFFF' } },
    { id: 'fofo-chiclete', nome: 'tarde de chiclete', modelo: 'fofo', paleta: {
      ceu: ['#FF9EC7', '#FFC2DD', '#FFE3EF', '#FFF6E9'], astro: 'sol', estrelas: 0,
      casco: ['#B8F2E6', '#5ED1B8'], telhado: '#5ED1B8', destaque: '#FF4F8B', camisas: ['#7B61FF', '#FF8A3D'], rotulo: '#D6336C', rodape: '#FFFFFF' } },
  ],
  estreia: [...doModelo('estreia'),
    { id: 'estreia-roxo', nome: 'roxo e ouro', modelo: 'estreia', paleta: {
      fundo: ['#3E1F5A', '#1C0B2B', '#0B0412'], ouro: ['#FFF1BE', '#E6C36A', '#A9802A'], linha: '#E6C36A', retrato: '#150820', semFoto: '#3A1A52' } },
    { id: 'estreia-gelo', nome: 'azul-gelo e prata', modelo: 'estreia', paleta: {
      fundo: ['#2B4C6F', '#122338', '#060D16'], ouro: ['#FFFFFF', '#BFE3FF', '#6FA8D6'], linha: '#BFE3FF', retrato: '#0A1622', semFoto: '#20405E' } },
  ],
  gibi: [...doModelo('gibi'),
    { id: 'gibi-laranja', nome: 'laranja', modelo: 'gibi', paleta: {
      fundo: '#FF9F45', raios: '#FF7F11', reticula: '#C2410C', telhado: '#3F6FE0', casco: '#2FBF71', explosao: '#7B2CBF', camisas: ['#FFD23F', '#E0464B'] } },
    { id: 'gibi-lilas', nome: 'lilás', modelo: 'gibi', paleta: {
      fundo: '#C7B8FF', raios: '#A28BFF', reticula: '#6B4FD8', telhado: '#FF5C8A', casco: '#FFD23F', explosao: '#2FB5B0', camisas: ['#FF8A3D', '#2E9BEA'] } },
  ],
  festa: [...doModelo('festa'),
    { id: 'festa-natal', nome: 'vermelho e verde', modelo: 'festa', paleta: {
      noite: ['#0B2A1A', '#14472D', '#7A1022'], por: ['#1E5E3A', '#B3203A', '#FFD9A0'], ouro: ['#FFF4C2', '#FFD23F', '#E09A12'],
      confete: ['#E0464B', '#2FAE78', '#FFD23F', '#FFFFFF', '#F2C14E', '#FF8FA3'], camisas: ['#E0464B', '#2FAE78'], chapeus: ['#FFD23F', '#FFFFFF'], nomes: '#FFD23F', rodape: '#E8F5EC' } },
    { id: 'festa-aurora', nome: 'aurora', modelo: 'festa', paleta: {
      noite: ['#04121F', '#0B3B4A', '#2A1B5C'], por: ['#134E5E', '#3DD9B0', '#B388FF'], ouro: ['#FFF4C2', '#FFD23F', '#E09A12'],
      confete: ['#3DFFB0', '#B06BFF', '#FFFFFF', '#7FE7FF', '#FFD23F', '#FF7BB0'], camisas: ['#3DFFB0', '#B06BFF'], chapeus: ['#FFD23F', '#7FE7FF'], nomes: '#7FFFD4', rodape: '#CFE9FF' } },
  ],
  tirinha: [
    { id: 'tirinha-vermelha', nome: 'cortina vermelha', modelo: 'tirinha', paleta: TIRINHA_PADRAO },
    { id: 'tirinha-azul', nome: 'cortina azul', modelo: 'tirinha', paleta: {
      parede: ['#0E1B3D', '#060C1E'], cortina: ['#2F5BD8', '#1A2F7A'], placa: '#FF6FB5', placaTexto: '#FFFFFF', lampada: '#FFF4C2',
      quadros: ['#FFE3A3', '#C8F7DC', '#F7C8F2'], camisas: ['#FF8A3D', '#E0464B'], texto: '#FFE58A', rodape: '#C9D6FF' } },
    { id: 'tirinha-verde', nome: 'cortina verde', modelo: 'tirinha', paleta: {
      parede: ['#0D2A1C', '#06150E'], cortina: ['#1E8A55', '#0F4D2F'], placa: '#E0464B', placaTexto: '#FFFFFF', lampada: '#FFF4C2',
      quadros: ['#FFD6D6', '#FFF1BE', '#D6ECFF'], camisas: ['#E0464B', '#3F6FE0'], texto: '#FFF1BE', rodape: '#CDEBD9' } },
    { id: 'tirinha-roxa', nome: 'cortina roxa', modelo: 'tirinha', paleta: {
      parede: ['#24103A', '#12071F'], cortina: ['#7B2CBF', '#45146E'], placa: '#3DFFB0', placaTexto: '#24103A', lampada: '#FFFFFF',
      quadros: ['#FFD0E6', '#D0F4FF', '#FFF0C2'], camisas: ['#FF5C8A', '#FFB020'], texto: '#E9D8FF', rodape: '#D6C2F2' } },
  ],
  jornal: [
    { id: 'jornal-classico', nome: 'clássico', modelo: 'jornal', paleta: JORNAL_PADRAO },
    { id: 'jornal-sepia', nome: 'sépia', modelo: 'jornal', paleta: { papel: '#EAD9B8', tinta: '#3B2614', destaque: '#8A4B12', ceu: ['#C9A97A', '#F0E0C0'], camisas: ['#8A4B12', '#5A7A3A'], selo: '#8A4B12' } },
    { id: 'jornal-azul', nome: 'azul', modelo: 'jornal', paleta: { papel: '#EEF2F7', tinta: '#14213D', destaque: '#2F5BD8', ceu: ['#7FB2F0', '#E3EEFF'], camisas: ['#2F5BD8', '#FCA311'], selo: '#2F5BD8' } },
    { id: 'jornal-natal', nome: 'de Natal', modelo: 'jornal', paleta: { papel: '#F6EFE2', tinta: '#1E2A22', destaque: '#1E8A55', ceu: ['#1E3A5F', '#6A8FB8'], camisas: ['#B3203A', '#1E8A55'], selo: '#B3203A' } },
  ],
  postal: [
    { id: 'postal-praia', nome: 'praia', modelo: 'postal', paleta: POSTAL_PADRAO },
    { id: 'postal-cidade', nome: 'cidade à noite', modelo: 'postal', paleta: {
      papel: '#F4F1FF', ceu: ['#0B1033', '#2B2A6B', '#6A4FA0'], cena: 'cidade', astro: 'lua', titulo: '#FF6FB5', tituloSombra: '#1B1240',
      casco: ['#FFE58A', '#F2B632'], telhado: '#FF6FB5', camisas: ['#5BE0FF', '#FF8A3D'], selo: '#8E5BD6', carimbo: '#3A2A6B', texto: '#2A2540' } },
    { id: 'postal-neve', nome: 'montanha de neve', modelo: 'postal', paleta: {
      papel: '#F7FBFF', ceu: ['#2B4C7E', '#6F96C7', '#D6E6F7'], cena: 'neve', astro: 'lua', titulo: '#FFFFFF', tituloSombra: '#B3203A',
      casco: ['#FFFFFF', '#D4E3F2'], telhado: '#B3203A', camisas: ['#B3203A', '#1E8A55'], selo: '#B3203A', carimbo: '#1E3A5F', texto: '#1E2A3A' } },
    { id: 'postal-campo', nome: 'campo florido', modelo: 'postal', paleta: {
      papel: '#FFFBEA', ceu: ['#5FB8F5', '#A8DCFF', '#E8F7FF'], cena: 'campo', astro: 'sol', titulo: '#FF8A3D', tituloSombra: '#3B2614',
      casco: ['#FFD0E6', '#FF7BB0'], telhado: '#8E5BD6', camisas: ['#3F6FE0', '#FFB020'], selo: '#2FAE78', carimbo: '#5A3A1E', texto: '#3B2614' } },
  ],
};

type Par = readonly [Pose, Pose];
/** Os pares de poses que combinam com cada modelo (o gibi: um apavorado à esquerda, do lado do grito). */
export const POSES_DO_MODELO: Record<Modelo, readonly Par[]> = {
  fofo: [['coracao', 'tchau'], ['abracoE', 'abracoD'], ['vitoria', 'aceno2'], ['faisca', 'coracao'], ['tchau', 'vitoria'], ['estrelas', 'coracao'],
    ['selfie', 'tchau'], ['brinde', 'brinde'], ['danca', 'vitoria'], ['coracao', 'coracao'], ['tchau', 'tchau'], ['confete', 'confete'],
    ['balao', 'tchau'], ['tacaDupla', 'tacaDupla'], ['aceno2', 'aceno2'], ['megafone', 'vitoria']],
  estreia: [['tchau', 'tchau']],
  gibi: [['susto', 'relax'], ['susto', 'cruzado'], ['susto', 'tchau'], ['susto', 'pensando'], ['susto', 'brinde'], ['susto', 'danca'],
    ['susto', 'vitoria'], ['pensando', 'relax'], ['susto', 'selfie'], ['susto', 'susto'], ['susto', 'tacaDupla'], ['susto', 'aceno2']],
  festa: [['selfie', 'vitoria'], ['danca', 'faisca'], ['brinde', 'brinde'], ['abracoE', 'abracoD'], ['vitoria', 'brinde'], ['faisca', 'danca'],
    ['selfie', 'coracao'], ['tchau', 'brinde'], ['danca', 'danca'], ['vitoria', 'vitoria'], ['confete', 'confete'], ['tacaDupla', 'tacaDupla'],
    ['fogos2', 'fogos2'], ['estrelas', 'estrelas'], ['aceno2', 'confete'], ['balao', 'brinde'], ['megafone', 'danca']],
  // a tirinha usa três pares seguidos de 3 em 3 (os três sempre diferentes)
  tirinha: [['tchau', 'tchau'], ['coracao', 'coracao'], ['susto', 'susto'], ['vitoria', 'vitoria'], ['abracoE', 'abracoD'],
    ['selfie', 'aceno2'], ['confete', 'confete'], ['danca', 'danca'], ['brinde', 'brinde'], ['estrelas', 'estrelas'],
    ['tacaDupla', 'tacaDupla'], ['aceno2', 'aceno2']],
  jornal: [['tchau', 'vitoria'], ['aceno2', 'aceno2'], ['abracoE', 'abracoD'], ['confete', 'susto'], ['vitoria', 'vitoria'],
    ['coracao', 'tchau'], ['cruzado', 'pensando'], ['brinde', 'brinde'], ['estrelas', 'estrelas'], ['megafone', 'vitoria']],
  postal: [['tchau', 'tchau'], ['coracao', 'tchau'], ['abracoE', 'abracoD'], ['vitoria', 'aceno2'], ['selfie', 'vitoria'],
    ['tchau', 'coracao'], ['faisca', 'danca'], ['balao', 'tchau'], ['tacaDupla', 'tacaDupla'], ['confete', 'confete']],
};

/** Um número de 32 bits embaralhado (o finalizador do murmur3): um «canal» por parte da foto. */
function misturar(semente: number, canal: number): number {
  let h = (semente ^ Math.imul(canal + 1, 0x9E3779B9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** A variação montada de um fundo e de um par de poses (a vitrine do lab usa também). */
export function variacaoDoFundo(fundo: Fundo, poses: Par, maisPoses?: readonly Par[]): Variacao {
  return {
    id: `${fundo.id}~${poses.join('-')}`, modelo: fundo.modelo, nome: `${NOME_DO_MODELO[fundo.modelo]} · ${fundo.nome}`,
    poses, maisPoses, [fundo.modelo]: fundo.paleta,
  } as Variacao;
}

/** A escolha das fotos da variedade: cada parte da semente por um canal. */
export function escolhaVariada(semente: number): Escolha {
  const m = (k: number) => misturar(semente, k);
  const modelo = MODELOS_TODOS[m(1) % MODELOS_TODOS.length];
  const fundos = FUNDOS[modelo];
  const pares = POSES_DO_MODELO[modelo];
  const i = m(3) % pares.length;
  const maisPoses = modelo === 'tirinha' ? [0, 1, 2].map(k => pares[(i + k * 3) % pares.length]) : undefined;
  const variacao = variacaoDoFundo(fundos[m(2) % fundos.length], pares[i], maisPoses);
  return { modelo, variacao, frase: m(4) % FRASES_TODAS[modelo], trocar: (m(5) & 1) === 1 };
}

/**
 * O rodízio dos fundos: uma volta por todos os fundos, um modelo de cada vez
 * (fofo 1, estreia 1, gibi 1, festa 1, tirinha 1, jornal 1, postal 1, fofo 2…).
 * Duas fotos seguidas nunca têm o mesmo modelo, e um fundo só volta depois de
 * passar pelos outros.
 */
export const RODIZIO: readonly Fundo[] = (() => {
  const r: Fundo[] = [];
  const maior = Math.max(...MODELOS_TODOS.map(m => FUNDOS[m].length));
  for (let k = 0; k < maior; k++) for (const m of MODELOS_TODOS) if (FUNDOS[m][k]) r.push(FUNDOS[m][k]);
  return r;
})();

/**
 * A escolha pela ORDEM da foto (02/12/2026: «a lógica de variação, para não
 * repetir»). A foto nº `numero` pega o fundo da vez no rodízio; cada volta do
 * rodízio anda uma casa nas poses e nas frases daquele fundo — o mesmo fundo
 * volta com outras poses e outra frase. A semente só decide o lado de cada um
 * e o ponto de partida das poses/frases de cada fundo.
 */
export function escolhaPelaOrdem(numero: number, semente: number): Escolha {
  const n = Math.max(0, Math.floor(numero) - 1);
  const fundo = RODIZIO[n % RODIZIO.length];
  const volta = Math.floor(n / RODIZIO.length);
  const modelo = fundo.modelo;
  const pares = POSES_DO_MODELO[modelo];
  // o ponto de partida de cada fundo (fixo: não depende da foto)
  const base = misturar(RODIZIO.indexOf(fundo) + 1, 9);
  const i = (base + volta) % pares.length;
  const maisPoses = modelo === 'tirinha' ? [0, 1, 2].map(k => pares[(i + k * 3) % pares.length]) : undefined;
  return {
    modelo,
    variacao: variacaoDoFundo(fundo, pares[i], maisPoses),
    frase: (misturar(base, 4) + volta) % FRASES_TODAS[modelo],
    trocar: (misturar(semente, 5) & 1) === 1,
  };
}

/** A escolha de uma foto tirada: pela hora, as 4 originais, as 16 variações ou a variedade. */
export function escolhaDaFotoTirada(dados: Pick<DadosDaFoto, 'semente' | 'quando' | 'numero'>, variacao?: Variacao): Escolha {
  if (variacao) return escolhaDaFoto(dados.semente, [variacao]);
  if (dados.quando >= VARIEDADE_DESDE) return dados.numero ? escolhaPelaOrdem(dados.numero, dados.semente) : escolhaVariada(dados.semente);
  return escolhaDaFoto(dados.semente, variacoesDaFoto(dados.quando));
}

/**
 * A foto da dupla, pronta. `hrefs`: as fotos de perfil já resolvidas (na
 * ordem de `dados.pessoas`), de preferência em `data:` — o SVG que vira PNG no
 * download não busca nada fora. `prefixo` deixa os ids únicos quando há mais
 * de uma foto na tela (o livro).
 */
export function FotoDaDupla({ dados, hrefs, prefixo, className, variacao }: {
  dados: DadosDaFoto; hrefs: readonly [string | null, string | null]; prefixo: string; className?: string;
  /** Só a vitrine: força uma variação (sem ela, a semente escolhe entre as ativas). */
  variacao?: Variacao;
}) {
  const e = escolhaDaFotoTirada(dados, variacao);
  const [a, b] = dados.pessoas;
  const [esq, dir, hEsq, hDir] = e.trocar ? [b, a, hrefs[1], hrefs[0]] : [a, b, hrefs[0], hrefs[1]];
  const Montar = MONTAGENS[e.modelo];
  const p = prefixo.replace(/[^a-z0-9_-]/gi, '');
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${LARGURA_FOTO} ${ALTURA_FOTO}`} width={LARGURA_FOTO} height={ALTURA_FOTO} className={className}
      role="img" aria-label={`Foto na roda-gigante: ${a.nome} e ${b.nome}`}>
      <Montar p={p} d={dados} hrefs={hrefs} frase={e.frase} esq={esq} dir={dir} hEsq={hEsq} hDir={hDir} v={e.variacao} />
      {/* a marca, discreta, em todos os modelos */}
      {e.modelo === 'jornal'
        ? <Texto x={1540} y={872} tam={18} peso={700} cor={e.variacao.jornal?.tinta ?? TINTA} ancora="end">Roda-Gigante da Virada · 2026 → 2027</Texto>
        : <Texto x={1540} y={e.modelo === 'postal' ? 852 : 866} tam={18} peso={700} cor="#FFFFFF" ancora="end" contorno="#00000055">Roda-Gigante da Virada · 2026 → 2027</Texto>}
    </svg>
  );
}

/** A foto da dupla com as fotos de perfil resolvidas (o caminho do storage vira URL): para o livro e a lista. */
export function FotoDaDuplaResolvida({ dados, prefixo, className }: { dados: DadosDaFoto; prefixo: string; className?: string }) {
  const [a, b] = useFotosResolvidas([dados.pessoas[0].foto, dados.pessoas[1].foto]);
  return <FotoDaDupla dados={dados} hrefs={[a, b]} prefixo={prefixo} className={className} />;
}
