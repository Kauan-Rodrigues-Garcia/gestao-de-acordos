/**
 * Os fogos do clique (ideia de um operador, Cleber 03/12/2026): no Dashboard
 * da virada, clicar no FUNDO solta um fogo que sobe até onde se clicou e
 * estoura numa forma — coração, estrela, carinha rindo, Saturno, «2027». Cada
 * clique da rodada é uma forma diferente; o sexto é o fiasco: o rojão sobe até
 * a metade, engasga com um peido e cai. Depois, cinco minutos de descanso,
 * como o sol (`solBrincadeira.ts`): o primeiro clique do descanso arranca uma
 * zoeira; os outros, nada.
 *
 * Aqui só as contas, puras para os testes. Quem desenha é `FogosNoClique.tsx`.
 */

// ── A rodada e o descanso ────────────────────────────────────────────────────

export type Forma = 'coracao' | 'estrela' | 'carinha' | 'saturno' | 'ano';
export const FORMAS: readonly Forma[] = ['coracao', 'estrela', 'carinha', 'saturno', 'ano'];

/** Cinco formas e o fiasco: seis cliques por rodada. */
export const CLIQUES_POR_RODADA = FORMAS.length + 1;

/** Depois do fiasco, os fogos descansam esse tanto (como o sol). */
export const PAUSA_MS = 5 * 60_000;

export const CHAVE_BRINCOU = 'virada:fogos:brincou-em';
/** Qual descanso já mostrou a frase: só o primeiro clique dele ganha uma. */
export const CHAVE_AVISOU = 'virada:fogos:avisou-em';

export const descansando = (agora: number, brincouEm: number | null) =>
  brincouEm !== null && agora - brincouEm < PAUSA_MS;

/** As formas da rodada, embaralhadas (`sorte` devolve [0, 1)). O fiasco é sempre o último. */
export function ordemDaRodada(sorte: () => number = Math.random): Forma[] {
  const lista = [...FORMAS];
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

/** O que o clique de número `n` (0, 1, 2…) da rodada solta. */
export function oQueSai(n: number, ordem: readonly Forma[]): Forma | 'fiasco' {
  return n < ordem.length ? ordem[n] : 'fiasco';
}

export const ZOEIRAS_DOS_FOGOS = [
  'Acabou a pólvora! Volta daqui a pouco. 🧨',
  'O fogueteiro foi tomar um café. ☕',
  'Calma! Os fogos estão recarregando… ⏳',
  'Guarda um pouco pra meia-noite! 🎆',
  'Sem fogos agora: bora bater a meta primeiro! 📈',
  'Esse último deu ruim, né? Espera o próximo lote. 💨',
  'O estoque de rojão acabou. Fornecedor chega em 5 min! 🚚',
] as const;

/** Uma zoeira sorteada, sem repetir a anterior. */
export function sortearZoeira(anterior: number, sorte: number): number {
  let i = Math.floor(sorte * ZOEIRAS_DOS_FOGOS.length);
  if (i === anterior) i = (i + 1) % ZOEIRAS_DOS_FOGOS.length;
  return i;
}

// ── O fundo ──────────────────────────────────────────────────────────────────

const INTERATIVO = 'a, button, input, select, textarea, label, summary, img, video, canvas, svg, table, '
  + '[role], [contenteditable], [tabindex], [data-sem-fogos]';

function temSuperficie(cs: CSSStyleDeclaration): boolean {
  if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
  const cor = cs.backgroundColor || '';
  if (!cor || cor === 'transparent') return false;
  const m = cor.match(/rgba?\(([^)]+)\)/);
  if (!m) return true;
  const partes = m[1].split(/[\s,/]+/).filter(Boolean);
  const alfa = partes.length >= 4 ? Number(partes[3]) : 1;
  return alfa > 0.05;
}

/**
 * O clique caiu no FUNDO? Dentro do `<main>`, fora de qualquer card,
 * botão, campo, imagem ou texto. Sobe do alvo até o `<main>`: se no caminho
 * houver algo interativo ou com fundo próprio (um card), não é fundo.
 */
export function ehFundo(alvo: Element | null, main: Element | null): boolean {
  if (!alvo || !main || !main.contains(alvo)) return false;
  // Texto solto também não: clicar numa frase é ler, não brincar.
  for (const n of Array.from(alvo.childNodes)) {
    if (n.nodeType === 3 && (n.textContent ?? '').trim()) return false;
  }
  for (let el: Element | null = alvo; el; el = el.parentElement) {
    if (el === main) return true;
    if (el.matches(INTERATIVO)) return false;
    if (temSuperficie(getComputedStyle(el))) return false;
  }
  return false;
}

// ── As formas ────────────────────────────────────────────────────────────────

/** Um ponto da forma, em [-1, 1] (y para baixo), e a cor dele (índice de `CORES_DA_FORMA`). */
export interface PontoDaForma { x: number; y: number; cor: number }

export const CORES_DA_FORMA: Record<Forma, string[]> = {
  coracao: ['#FF4D8D', '#FF9EC2'],
  estrela: ['#FFD54F', '#FFF3B0'],
  carinha: ['#FFD93B', '#5EC8FF', '#FF8A3D'],
  saturno: ['#C59BFF', '#6BD3FF'],
  ano: ['#FFD54F', '#FFFFFF'],
};

const TAU = Math.PI * 2;

function aoLongo(vertices: [number, number][], n: number, cor = 0): PontoDaForma[] {
  const lados = vertices.map((v, i) => [v, vertices[(i + 1) % vertices.length]] as const);
  const comp = lados.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  const total = comp.reduce((s, c) => s + c, 0);
  const pts: PontoDaForma[] = [];
  for (let k = 0; k < n; k++) {
    let d = (k / n) * total, i = 0;
    while (d > comp[i]) { d -= comp[i]; i++; }
    const [a, b] = lados[i], t = d / comp[i];
    pts.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, cor });
  }
  return pts;
}

function arco(cx: number, cy: number, r: number, de: number, ate: number, n: number, cor: number, ry = r): PontoDaForma[] {
  return Array.from({ length: n }, (_, k) => {
    const a = de + ((ate - de) * k) / Math.max(1, n - 1);
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * ry, cor };
  });
}

export function coracao(n = 64): PontoDaForma[] {
  return Array.from({ length: n }, (_, k) => {
    const t = (k / n) * TAU;
    const x = 16 * Math.sin(t) ** 3;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    return { x: x / 17, y: (y - 2.5) / 17, cor: k % 6 === 0 ? 1 : 0 };
  });
}

export function estrela(n = 70): PontoDaForma[] {
  const v: [number, number][] = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 1 : 0.42, a = -Math.PI / 2 + (i * Math.PI) / 5;
    return [Math.cos(a) * r, Math.sin(a) * r + 0.08];
  });
  return aoLongo(v, n).map((p, k) => ({ ...p, cor: k % 7 === 0 ? 1 : 0 }));
}

/** A carinha chorando de rir: rosto, olhos fechados em «^ ^», boca aberta e duas lágrimas. */
export function carinha(): PontoDaForma[] {
  return [
    ...arco(0, 0, 1, 0, TAU * (43 / 44), 44, 0),
    ...arco(-0.38, -0.12, 0.17, Math.PI, TAU, 7, 0),
    ...arco(0.38, -0.12, 0.17, Math.PI, TAU, 7, 0),
    ...arco(0, 0.2, 0.52, 0, Math.PI, 16, 0, 0.45),
    ...aoLongo([[-0.52, 0.2], [0.52, 0.2]], 9, 2),
    { x: -0.66, y: 0.02, cor: 1 }, { x: -0.7, y: 0.14, cor: 1 }, { x: -0.72, y: 0.26, cor: 1 },
    { x: 0.66, y: 0.02, cor: 1 }, { x: 0.7, y: 0.14, cor: 1 }, { x: 0.72, y: 0.26, cor: 1 },
  ];
}

/** Saturno: o planeta e o anel inclinado; o pedaço do anel atrás do planeta não aparece. */
export function saturno(): PontoDaForma[] {
  const planeta = arco(0, 0, 0.48, 0, TAU * (33 / 34), 34, 0);
  const inclina = -0.28, anel: PontoDaForma[] = [];
  for (let k = 0; k < 56; k++) {
    const a = (k / 56) * TAU, ex = Math.cos(a) * 0.98, ey = Math.sin(a) * 0.26;
    const x = ex * Math.cos(inclina) - ey * Math.sin(inclina);
    const y = ex * Math.sin(inclina) + ey * Math.cos(inclina);
    const atras = Math.sin(a) < 0 && Math.hypot(x, y) < 0.52;
    if (!atras) anel.push({ x, y, cor: 1 });
  }
  return [...planeta, ...anel];
}

/** Pontos ao longo de uma linha aberta (sem voltar ao começo). */
function aoLongoAberto(vertices: [number, number][], n: number, cor = 0): PontoDaForma[] {
  const comp = vertices.slice(1).map((v, i) => Math.hypot(v[0] - vertices[i][0], v[1] - vertices[i][1]));
  const total = comp.reduce((s, c) => s + c, 0);
  return Array.from({ length: n }, (_, k) => {
    let d = (k / Math.max(1, n - 1)) * total, i = 0;
    while (i < comp.length - 1 && d > comp[i]) { d -= comp[i]; i++; }
    const a = vertices[i], b = vertices[i + 1], s = comp[i] ? d / comp[i] : 0;
    return { x: a[0] + (b[0] - a[0]) * s, y: a[1] + (b[1] - a[1]) * s, cor };
  });
}

/**
 * Os algarismos em traço, numa caixa de 0,7 × 1 (y para baixo). Texto cheio
 * amostrado em grade virava borrão no céu; traço fino se lê.
 */
const ALGARISMO: Record<string, (dx: number) => PontoDaForma[]> = {
  '0': dx => arco(dx + 0.35, 0.5, 0.33, 0, TAU * (21 / 22), 22, 0, 0.5),
  '2': dx => aoLongoAberto(
    [[0.03, 0.27], [0.12, 0.08], [0.35, 0], [0.58, 0.08], [0.67, 0.27], [0.6, 0.45], [0.03, 1], [0.7, 1]]
      .map(([x, y]) => [dx + x, y] as [number, number]), 26),
  '7': dx => aoLongoAberto([[0, 0], [0.7, 0], [0.25, 1]].map(([x, y]) => [dx + x, y] as [number, number]), 20),
};

/** «2027» em pontos: os quatro algarismos lado a lado, centrados em [-1, 1]. */
export function ano(texto = '2027'): PontoDaForma[] {
  const passo = 0.95, largura = (texto.length - 1) * passo + 0.7, meio = largura / 2;
  const pts = Array.from(texto).flatMap((ch, i) => ALGARISMO[ch]?.(i * passo) ?? []);
  return pts.map((p, k) => ({ x: (p.x - meio) / meio, y: ((p.y - 0.5) * 1.15) / meio, cor: k % 7 === 0 ? 1 : 0 }));
}

export function pontosDaForma(f: Forma): PontoDaForma[] {
  switch (f) {
    case 'coracao': return coracao();
    case 'estrela': return estrela();
    case 'carinha': return carinha();
    case 'saturno': return saturno();
    case 'ano': return ano();
  }
}

/** O tamanho da forma no ar (raio, px): o «2027» é largo, os outros cabem num círculo. */
export const RAIO_DA_FORMA: Record<Forma, number> = { coracao: 92, estrela: 96, carinha: 88, saturno: 104, ano: 150 };
/** O «2027» tem muitos pontos juntos: faísca menor, senão vira borrão. */
export const FAISCA_DA_FORMA: Record<Forma, number> = { coracao: 7, estrela: 7, carinha: 7, saturno: 7, ano: 6 };

// ── O tempo do estouro ───────────────────────────────────────────────────────

export const ABRE_MS = 650;
export const SEGURA_MS = 1150;
export const SOME_MS = 2300;

const saida = (k: number) => 1 - (1 - k) ** 3;

/**
 * Onde está e quanto aparece um ponto da forma `t` ms depois do estouro:
 * abre rápido e freia na forma, segura um pouco e vai caindo e apagando.
 */
export function pontoNoTempo(t: number): { abre: number; cai: number; luz: number } {
  const abre = saida(Math.min(1, Math.max(0, t / ABRE_MS)));
  const depois = Math.max(0, t - ABRE_MS) / 1000;
  const cai = 38 * depois * depois;
  const luz = t < SEGURA_MS ? 1 : Math.max(0, 1 - (t - SEGURA_MS) / (SOME_MS - SEGURA_MS));
  return { abre, cai, luz };
}

// ── O fiasco ─────────────────────────────────────────────────────────────────

export const FIASCO_SOBE_MS = 1250;
/** Quando o foguinho engasga (e peida), em fração da subida. */
export const FIASCO_ENGASGA = 0.62;

/**
 * O ângulo do rojão fiasco (rad, 0 = de pé): de pé na subida, tremendo no
 * engasgo e, na queda, virando de cabeça para baixo.
 */
export function anguloDoFiasco(t: number): number {
  const engasga = FIASCO_SOBE_MS * FIASCO_ENGASGA;
  if (t < engasga) return 0;
  if (t <= FIASCO_SOBE_MS) return Math.sin(t / 28) * 0.18;
  return Math.min(Math.PI, ((t - FIASCO_SOBE_MS) / 700) * Math.PI) + Math.sin(t / 60) * 0.12;
}

/**
 * A altura do rojão fiasco (0 = pé da tela, 1 = a metade do caminho até o
 * clique) `t` ms depois de sair: sobe freando até parar e depois cai,
 * acelerando, até sair da tela.
 */
export function alturaDoFiasco(t: number): { altura: number; caindo: boolean } {
  if (t <= FIASCO_SOBE_MS) return { altura: saida(t / FIASCO_SOBE_MS), caindo: false };
  const s = (t - FIASCO_SOBE_MS) / 1000;
  return { altura: 1 - 1.6 * s * s, caindo: true };
}
