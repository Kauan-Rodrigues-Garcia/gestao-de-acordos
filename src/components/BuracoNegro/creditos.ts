/**
 * Do outro lado do buraco: os créditos finais do ano, como num filme.
 *
 * Fundo preto, um céu de estrelas quase parado, a música do Interestelar
 * seguindo, e um buraco pequeno lá no alto (o mesmo `disco.ts` + a lente da
 * `lente.ts`, desenhados pela cena) que entorta o que sobe e engole cada
 * linha. O roteiro é o mesmo para todo mundo, função só do tempo desde o
 * 0:00 — quem recarregar cai no mesmo ponto do rolo.
 *
 *  −15 s    o céu aparece atrás do sistema que está sendo sugado
 *   −9 s    a viagem: estrelas riscando para fora do buraco (o clímax da música)
 *    0      o corte seco: tudo para
 *    1,6 s  o título («gestão de acordos · 2026»)
 *    8 s    o rolo começa: no ar desde…, desenvolvimento, números do ano,
 *           diretoria, gerência, administração, cada setor com o rosto e o
 *           nome de cada pessoa, agradecimento, a trilha
 *  127 s    o rolo acaba
 *  128,5 s  «Boas férias», no 3º clímax da música; depois do corte (144 s) o
 *           cartão fica, com os raios do buraco e um brilho que passa nas
 *           letras, até o super_admin desligar
 *
 * Detalhes: estrelas cadentes (sempre nos mesmos pontos), um véu de bokeh
 * mais perto que o céu (profundidade) e os traços de luz anamórficos.
 *
 * Desempenho (o alvo são os PCs mais fracos da operação):
 *   - os 354 rostos vêm de UM atlas (942 KB, 112 px cada): um pedido, uma
 *     decodificação (~18 MB), e não 354 imagens de 400 px (~220 MB);
 *   - cada bloco do rolo (um título, uma linha de rostos) é desenhado UMA vez
 *     num canvas próprio quando chega perto da tela e jogado fora quando sai;
 *     por quadro é só copiar ~8 bitmaps — nada de texto ou recorte redondo
 *     sendo refeito a cada quadro;
 *   - o céu, o título e o cartão final também são bitmaps prontos;
 *   - no máximo 2 blocos novos por quadro (o rolo prepara uma tela adiante).
 */
import { ATLAS, NUMEROS, PESSOAS, ROSTOS } from './creditosDados';
import { suave, Y_BURACO } from './tempo';
// Com hash no nome (/assets/): cache longo, e regravar o vídeo troca o endereço sozinho.
import videoDosCreditos from './creditos.mp4?url';

export const ATLAS_URL = '/buraco-negro/rostos.webp';
/**
 * Os créditos já gravados em vídeo (H.264, 1920×1080, 60 q/s, ~35 MB; o rolo anda em pixel inteiro): o mesmo desenho
 * deste arquivo, quadro a quadro, de `VIDEO_D0` a `VIDEO_D1`. Vídeo a placa de
 * vídeo decodifica sozinha, então roda liso até no PC mais fraco; o desenho
 * ao vivo fica de reserva (vídeo ainda carregando, ou recarregou no meio).
 */
export const VIDEO_URL = videoDosCreditos;
export const VIDEO_D0 = -15.4;
export const VIDEO_D1 = 150;

const TITULO_ENTRA = 1.6;
const TITULO_SAI = 8.2;
const ROLO_INICIO = 8;
const ROLO_FIM = 127;
const CARTAO_ENTRA = 128.5;
const PANCADA = 137.7;
const CORTE = 144;
/** A viagem pelo buraco: do engolir (−9 s) ao corte seco da música (0). */
const WARP_INICIO = -9.4;
const WARP_N = 230;
/** Estrelas que cintilam e grãos de luz subindo, no fundo do rolo. */
const CINTILAM_N = 40;
const GRAOS_N = 36;

/** Largura do desenho (unidades) e altura de referência. */
const LARG = 1600;
const ALT = 1080;
const FONTE = "Inter, 'Segoe UI', system-ui, sans-serif";
const INICIO_DO_GESTAO = Date.UTC(2026, 2, 24);
/** O último dia do ano de trabalho (18/12/2026). */
const ULTIMO_DIA = Date.UTC(2026, 11, 18, 19, 48);

/** Uma pessoa nos créditos. */
export interface Gente {
  nome: string;
  empresa: string;
  setor: string | null;
  perfil: string;
  /** Célula no atlas (−1 = não está nele). */
  celula: number;
  /** Foto para baixar direto (trocada depois do retrato), ou null. */
  url: string | null;
  /** Setores onde a pessoa é clone (Treinamento, Marília Digital…). */
  clones: readonly string[];
}

/** De onde vêm os rostos na hora de pintar. */
interface Fotos {
  atlas: HTMLImageElement | null;
  foto(url: string): HTMLImageElement | null;
}

interface Bloco {
  y: number;
  h: number;
  /** Fotos que este bloco usa fora do atlas (para repintar quando chegarem). */
  urls: readonly string[];
  pintar(c: CanvasRenderingContext2D, f: Fotos): void;
}

export interface Creditos {
  desenhar(desde: number): void;
  /** Troca a lista (a do banco chegou): o rolo é montado de novo. */
  definirGente(g: readonly Gente[]): void;
  destruir(): void;
}

// ── quem entra ────────────────────────────────────────────────────────────

/** FNV-1a 32 (o mesmo do gerador do `ROSTOS`). */
export function hashFoto(t: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

/** «lilian_cavalcanti» ⇒ «Lilian Cavalcanti»; nome normal fica como está. */
export function nomeBonito(n: string): string {
  const t = n.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  if (t !== t.toLowerCase()) return t;
  return t.replace(/(^|\s)(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
}

/** O retrato fixo (sem foto nova e sem clones): vale enquanto o banco não responde. */
export function doRetrato(): Gente[] {
  return PESSOAS.map(([nome, empresa, setor, perfil, celula, clones]) => ({ nome, empresa, setor, perfil, celula, url: null, clones }));
}

/** A lista do banco (`fn_buraco_negro_creditos`). Foto igual à do retrato = atlas. */
export function doBanco(lista: unknown): Gente[] | null {
  if (!Array.isArray(lista)) return null;
  const g: Gente[] = [];
  for (const o of lista) {
    if (typeof o !== 'object' || o === null) continue;
    const j = o as Record<string, unknown>;
    if (typeof j.nome !== 'string' || typeof j.empresa !== 'string' || typeof j.perfil !== 'string') continue;
    const foto = typeof j.foto === 'string' && j.foto ? j.foto : null;
    const celula = foto ? (ROSTOS[hashFoto(foto)] ?? -1) : -1;
    g.push({
      nome: j.nome, empresa: j.empresa, setor: typeof j.setor === 'string' ? j.setor : null, perfil: j.perfil,
      celula, url: foto && celula < 0 ? foto : null,
      clones: Array.isArray(j.clones) ? j.clones.filter((x): x is string => typeof x === 'string') : [],
    });
  }
  return g.length ? g : null;
}

// ── desenho ───────────────────────────────────────────────────────────────

function letras(c: CanvasRenderingContext2D, esp: string) {
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = esp;
}

function texto(c: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, peso: number, cor: string, esp = '0px') {
  c.font = `${peso} ${tam}px ${FONTE}`;
  letras(c, esp);
  c.fillStyle = cor;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillText(t, x, y);
}

/** Até duas linhas, quebrando nas palavras, sem cortar com «…». */
function emDuasLinhas(c: CanvasRenderingContext2D, p: string[], larg: number): string[] | null {
  if (c.measureText(p.join(' ')).width <= larg) return [p.join(' ')];
  for (let k = p.length - 1; k > 0; k--) {
    const a = p.slice(0, k).join(' ');
    const b = p.slice(k).join(' ');
    if (c.measureText(a).width <= larg && c.measureText(b).width <= larg) return [a, b];
  }
  return null;
}

const LIGA = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'ap']);

/**
 * Nome comprido vira nome de crédito: tira os do meio (de trás para a frente)
 * até caber em duas linhas, como «Ana Karolina Dos Santos Correia» ⇒
 * «Ana Karolina Correia». Só corta com «…» se nem nome + sobrenome cabem.
 */
function nomeEmLinhas(c: CanvasRenderingContext2D, nome: string, larg: number): string[] {
  let p = nome.split(/\s+/).filter(Boolean);
  for (;;) {
    const l = emDuasLinhas(c, p, larg);
    if (l) return l;
    if (p.length <= 2) break;
    p = p.filter((_, i) => i !== p.length - 2);
    while (p.length > 2 && LIGA.has(p[p.length - 2].toLowerCase())) p = p.filter((_, i) => i !== p.length - 2);
  }
  const l = [p[0], p.slice(1).join(' ')];
  return l.map((t) => {
    let u = t;
    while (u.length > 3 && c.measureText(u).width > larg) u = `${u.slice(0, -2)}…`;
    return u;
  });
}

function corDoNome(nome: string): string {
  let h = 0;
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0;
  return `hsl(${h % 360} 32% 34%)`;
}

function rosto(c: CanvasRenderingContext2D, f: Fotos, p: Gente, cx: number, cy: number, r: number, ouro: boolean) {
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.closePath();
  const nova = p.url ? f.foto(p.url) : null;
  if (nova && nova.naturalWidth > 0) {
    // Foto trocada depois do retrato: recorte quadrado do meio, um pouco acima
    // (o rosto costuma ficar no terço de cima).
    c.clip();
    const lado = Math.min(nova.naturalWidth, nova.naturalHeight);
    const sx = (nova.naturalWidth - lado) / 2;
    const sy = Math.max(0, (nova.naturalHeight - lado) * 0.35);
    c.drawImage(nova, sx, sy, lado, lado, cx - r, cy - r, r * 2, r * 2);
  } else if (f.atlas && p.celula >= 0) {
    c.clip();
    const L = ATLAS.lado;
    const sx = (p.celula % ATLAS.colunas) * L, sy = Math.floor(p.celula / ATLAS.colunas) * L;
    c.drawImage(f.atlas, sx, sy, L, L, cx - r, cy - r, r * 2, r * 2);
  } else {
    c.fillStyle = corDoNome(p.nome);
    c.fill();
    const ini = p.nome.split(/\s+/).filter(Boolean);
    const sigla = ((ini[0]?.[0] ?? '') + (ini.length > 1 ? ini[ini.length - 1][0] : '')).toUpperCase();
    texto(c, sigla, cx, cy + r * 0.32, r * 0.86, 300, 'rgba(255,255,255,0.88)');
  }
  c.restore();
  c.beginPath();
  c.arc(cx, cy, r + 1, 0, Math.PI * 2);
  if (ouro) {
    const g = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, '#f6d58e');
    g.addColorStop(0.5, '#b9883e');
    g.addColorStop(1, '#f2cf86');
    c.strokeStyle = g;
    c.lineWidth = 2.6;
  } else {
    c.strokeStyle = 'rgba(255,255,255,0.16)';
    c.lineWidth = 1.4;
  }
  c.stroke();
}

// ── o roteiro do rolo ─────────────────────────────────────────────────────

const LIDERA = new Set(['lider', 'elite']);
/** Só a cobrança (18/12, Cleber): Comercial, RH, Cantina e afins ficam fora. */
const EMPRESAS_DA_COBRANCA = new Set(['BOOKPLAY', 'PAGUEPLAY']);
/**
 * A ordem dos setores (as duas empresas juntas): o Cob Cofen sobe para o meio.
 * Setor fora da lista entra no fim, em ordem alfabética.
 */
const ORDEM_SETORES = [
  'Play 1', 'Play 2', 'Play 3', 'Play 5', 'Cob Cofen', 'Playmix', 'Play Mix Marília', 'Play Night', 'Jornada Play',
  'Receptivo', 'Manutenção', 'Treinamento', 'Treinamento Marília', 'Marília Digital',
];
/** Setores que não aparecem: o de inteligência/administração, o padrão e o geral (o do robô). */
/** Setores feitos de clones: quem é clone num deles aparece só nele. */
const ALTERNATIVO = /^(treinamento( mar[ií]lia)?|mar[ií]lia digital)$/i;
const SETORES_FORA = new Set(['inteligência e gestão', 'setor padrão', 'padrão', 'geral']);
/** Cargos que não têm seção própria: só entram na administração quem está em `ADMINISTRACAO`. */
const CARGOS_FORA = new Set(['administrador', 'assistente_adm', 'rh', 'super_admin', 'cantina']);
/** A administração nos créditos: só estes dois (Cleber, 18/12). */
const ADMINISTRACAO = ['Marcelinho', 'Cleomar'];
/** Contas de supervisão compartilhadas (não são uma pessoa). */
const CONTA_COMPARTILHADA = /^(supervis|superv_|suporte\b|l[ií]der supervisor$)/i;
const NOME_EMPRESA: Record<string, string> = { BOOKPLAY: 'BookPlay', PAGUEPLAY: 'PaguePlay' };
const DEVS = ['Cleber Junior', 'Kauan Rodrigues'];

const porNome = (a: Gente, b: Gente) => a.nome.localeCompare(b.nome, 'pt-BR');
const ehDaAdministracao = (p: Gente) => ADMINISTRACAO.some((n) => p.nome === n || p.nome.startsWith(`${n} `));

/** Monta os blocos (posições em unidades do desenho). Puro: só depende dos dados. */
export function montarRolo(lista: readonly Gente[] = doRetrato()): { blocos: Bloco[]; altura: number; pessoas: number } {
  const blocos: Bloco[] = [];
  let y = 0;
  const add = (h: number, pintar: Bloco['pintar'], urls: readonly string[] = []) => { blocos.push({ y, h, urls, pintar }); y += h; };
  const vao = (h: number) => { y += h; };

  const kicker = (t: string) => add(64, (c) => texto(c, t.toUpperCase(), LARG / 2, 40, 17, 500, 'rgba(190,206,255,0.62)', '7px'));
  const titulo = (t: string, tam = 44) => add(tam + 34, (c) => texto(c, t, LARG / 2, tam + 6, tam, 200, '#f4f1ea', `${Math.round(tam * 0.12)}px`));

  /** Grade de rostos, uma linha por bloco. */
  const grade = (gente: readonly Gente[], r: number, porLinha: number, tamNome: number) => {
    const cel = Math.min(LARG / porLinha, r * 2 + 64);
    for (let i = 0; i < gente.length; i += porLinha) {
      const linha = gente.slice(i, i + porLinha);
      const h = r * 2 + tamNome * 2 + 46;
      add(h, (c, f) => {
        const x0 = LARG / 2 - (linha.length * cel) / 2 + cel / 2;
        linha.forEach((p, k) => {
          const cx = x0 + k * cel;
          rosto(c, f, p, cx, r + 4, r, LIDERA.has(p.perfil));
          c.font = `300 ${tamNome}px ${FONTE}`;
          letras(c, '0px');
          nomeEmLinhas(c, p.nome, cel - 14).forEach((t, j) =>
            texto(c, t, cx, r * 2 + 4 + 14 + tamNome * (j + 1) + j * 3, tamNome, 300, 'rgba(240,238,232,0.92)'));
        });
      }, linha.flatMap((p) => (p.url ? [p.url] : [])));
    }
  };

  // Quem entra: só a cobrança, sem conta compartilhada, nomes arrumados.
  const limpa = lista
    .filter((p) => !CONTA_COMPARTILHADA.test(p.nome.trim()))
    .map((p) => ({ ...p, nome: nomeBonito(p.nome) }));
  const devs = DEVS.map((n) => limpa.find((p) => p.nome === n)).filter((p): p is Gente => !!p);
  const todos = limpa.filter((p) => !DEVS.includes(p.nome) && EMPRESAS_DA_COBRANCA.has(p.empresa));
  const aparece = new Set<string>(devs.map((p) => p.nome));
  const pega = (f: (p: Gente) => boolean) => {
    const r = todos.filter(f).sort(porNome);
    r.forEach((p) => aparece.add(`${p.empresa}|${p.nome}`));
    return r;
  };

  // No ar desde…
  vao(ALT * 0.2);
  kicker('no ar desde');
  titulo('24 de março de 2026', 52);
  const dias = Math.round((ULTIMO_DIA - INICIO_DO_GESTAO) / 86_400_000);
  add(60, (c) => texto(c, `${dias} dias depois, aqui estamos`, LARG / 2, 36, 22, 300, 'rgba(240,238,232,0.7)'));
  vao(150);

  // Desenvolvimento.
  kicker('desenvolvimento');
  add(250, (c, f) => {
    devs.forEach((p, k) => {
      const cx = LARG / 2 + (k - (devs.length - 1) / 2) * 360;
      rosto(c, f, p, cx, 92, 82, true);
      texto(c, p.nome, cx, 222, 30, 300, '#f4f1ea', '2px');
    });
  }, devs.flatMap((p) => (p.url ? [p.url] : [])));
  vao(40);
  add(46, (c) => texto(c, 'COM UMA AJUDINHA DE', LARG / 2, 30, 14, 500, 'rgba(190,206,255,0.5)', '6px'));
  add(50, (c) => texto(c, 'Claude · GitHub Copilot · Trae · Manus · Skywork', LARG / 2, 32, 22, 300, 'rgba(240,238,232,0.6)', '1px'));
  vao(170);

  // Números do ano (a contagem de pessoas sai do próprio rolo, no fim).
  const contagem = { n: NUMEROS.pessoas as number };
  kicker('2026 em números');
  add(200, (c) => {
    const itens: [string, string][] = [
      [NUMEROS.acordos2026.toLocaleString('pt-BR'), 'acordos cadastrados'],
      [contagem.n.toLocaleString('pt-BR'), 'pessoas na cobrança'],
      ['2.000+', 'alterações no código'],
    ];
    itens.forEach(([n, rot], k) => {
      const cx = LARG / 2 + (k - 1) * 420;
      texto(c, n, cx, 108, 78, 200, '#f6e2bd', '2px');
      texto(c, rot.toUpperCase(), cx, 156, 15, 500, 'rgba(190,206,255,0.6)', '5px');
    });
  });
  vao(190);

  // Liderança.
  const diretoria = pega((p) => p.perfil === 'diretoria');
  if (diretoria.length) { kicker('diretoria'); vao(8); grade(diretoria, 64, 6, 22); vao(120); }
  const gerencia = pega((p) => p.perfil === 'gerencia');
  if (gerencia.length) { kicker('gerência'); vao(8); grade(gerencia, 56, 7, 21); vao(120); }
  const adm = pega(ehDaAdministracao);
  if (adm.length) { kicker('administração'); vao(8); grade(adm, 56, 7, 21); vao(120); }
  const naLideranca = new Set([...diretoria, ...gerencia, ...adm]);

  // Cada setor: quem é do setor + quem é clone nele (Treinamento, Marília Digital…).
  const setores = new Map<string, { empresa: string; gente: Gente[] }>();
  const entra = (setor: string | null, empresa: string, p: Gente) => {
    if (!setor || SETORES_FORA.has(setor.trim().toLowerCase())) return;
    const s0 = setores.get(setor) ?? { empresa, gente: [] };
    if (!s0.gente.some((q) => q.nome === p.nome)) s0.gente.push(p);
    setores.set(setor, s0);
    aparece.add(`${p.empresa}|${p.nome}`);
  };
  for (const p of todos) {
    if (naLideranca.has(p) || CARGOS_FORA.has(p.perfil)) continue;
    // Clone num setor alternativo (Treinamento, Marília Digital…): nos
    // créditos a pessoa é de lá, e sai do setor do cadastro (o pessoal do
    // Marília Digital deixa de aparecer no Play 5). Pedido do Cleber, 18/12.
    const alternativos = p.clones.filter((c) => ALTERNATIVO.test(c.trim()));
    if (alternativos.length) { for (const c of alternativos) entra(c, p.empresa, p); continue; }
    entra(p.setor, p.empresa, p);
    for (const c of p.clones) entra(c, p.empresa, p);
  }
  const posSet = (s0: string) => { const i = ORDEM_SETORES.indexOf(s0); return i < 0 ? 99 : i; };
  const chaves = [...setores.keys()].sort((a, b) => posSet(a) - posSet(b) || a.localeCompare(b, 'pt-BR'));
  for (const setor of chaves) {
    const { empresa, gente } = setores.get(setor)!;
    gente.sort((a, b) => Number(LIDERA.has(b.perfil)) - Number(LIDERA.has(a.perfil)) || porNome(a, b));
    add(44, (c) => texto(c, (NOME_EMPRESA[empresa] ?? empresa).toUpperCase(), LARG / 2, 30, 14, 500, 'rgba(190,206,255,0.5)', '6px'));
    titulo(setor, 40);
    vao(14);
    grade(gente, 44, 10, 18);
    vao(110);
  }
  contagem.n = aparece.size;

  // Fecho.
  vao(80);
  kicker('agradecimento especial');
  const obrigado = [
    'a cada pessoa que abriu o gestão, cadastrou um acordo,',
    'reclamou de um bug, pediu uma melhoria e testou de novo.',
    'este sistema é de vocês.',
  ];
  add(obrigado.length * 46 + 20, (c) => obrigado.forEach((t, i) => texto(c, t, LARG / 2, 38 + i * 46, 27, 300, 'rgba(244,241,234,0.88)')));
  vao(200);
  kicker('trilha sonora');
  add(54, (c) => texto(c, 'Interstellar · Main Theme — Hans Zimmer', LARG / 2, 34, 24, 300, 'rgba(244,241,234,0.75)', '1px'));
  vao(200);
  add(50, (c) => texto(c, 'Nenhum acordo foi quebrado durante a produção destes créditos.', LARG / 2, 32, 19, 300, 'rgba(244,241,234,0.5)', '0.5px'));
  vao(ALT * 0.1);
  return { blocos, altura: y, pessoas: contagem.n };
}

// ── a cena ────────────────────────────────────────────────────────────────

/** Gerador determinístico (o céu é o mesmo para todo mundo). */
function sorteio(semente: number) {
  let s = semente >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function criarCreditos(canvas: HTMLCanvasElement): Creditos {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  let rolo = montarRolo();
  const cache = new Map<Bloco, HTMLCanvasElement>();
  let atlas: HTMLImageElement | null = null;
  // Fotos trocadas depois do retrato: baixadas uma a uma (são poucas).
  const fotos = new Map<string, HTMLImageElement>();
  const fila: string[] = [];
  let baixando = false;
  const proxima = () => {
    const url = fila.shift();
    if (!url) { baixando = false; return; }
    baixando = true;
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      fotos.set(url, im);
      for (const b of rolo.blocos) if (b.urls.includes(url)) cache.delete(b);
      proxima();
    };
    im.onerror = () => proxima();
    im.src = url;
  };
  const fontes: Fotos = { get atlas() { return atlas; }, foto: (url) => fotos.get(url) ?? null };
  let w = 0, h = 0, dpr = 1, k = 1;
  let ceu: HTMLCanvasElement | null = null;
  let tituloBmp: HTMLCanvasElement | null = null;
  let cartaoBmp: HTMLCanvasElement | null = null;
  let fadeCima: CanvasGradient | null = null;
  let fadeBaixo: CanvasGradient | null = null;
  let brilho: HTMLCanvasElement | null = null;
  let bokeh: HTMLCanvasElement | null = null;
  let faisca: HTMLCanvasElement | null = null;
  // Estrelas que cintilam: [x, y, fase, ritmo, tamanho] (frações da tela).
  const cintilam = (() => {
    const r = sorteio(1812);
    const v = new Float32Array(CINTILAM_N * 5);
    for (let i = 0; i < CINTILAM_N; i++) {
      v[i * 5] = r(); v[i * 5 + 1] = r(); v[i * 5 + 2] = r() * Math.PI * 2;
      v[i * 5 + 3] = 0.35 + r() * 0.9; v[i * 5 + 4] = 0.5 + r() * r() * 1.6;
    }
    return v;
  })();
  // Grãos de luz subindo para o buraco: [x, y, velocidade, balanço, fase, tamanho, quente].
  const graos = (() => {
    const r = sorteio(2412);
    const v = new Float32Array(GRAOS_N * 7);
    for (let i = 0; i < GRAOS_N; i++) {
      v[i * 7] = r(); v[i * 7 + 1] = r(); v[i * 7 + 2] = 0.018 + r() * 0.04;
      v[i * 7 + 3] = 8 + r() * 26; v[i * 7 + 4] = r() * Math.PI * 2; v[i * 7 + 5] = 5 + r() * r() * 16;
      v[i * 7 + 6] = r() < 0.6 ? 1 : 0;
    }
    return v;
  })();
  let reflexo: HTMLCanvasElement | null = null;
  // A viagem: [ângulo, ponto de partida, velocidade, brilho] de cada risco.
  const viagem = (() => {
    const r = sorteio(4040);
    const v = new Float32Array(WARP_N * 4);
    for (let i = 0; i < WARP_N; i++) {
      v[i * 4] = r() * Math.PI * 2;
      v[i * 4 + 1] = r();
      v[i * 4 + 2] = 0.55 + 0.9 * r();
      v[i * 4 + 3] = 0.35 + 0.65 * r();
    }
    return v;
  })();

  // O atlas: cada PC baixa num instante sorteado do primeiro minuto.
  let pediu = false;
  const carregarAtlas = () => {
    if (pediu) return;
    pediu = true;
    const im = new Image();
    im.decoding = 'async';
    im.src = ATLAS_URL;
    im.decode().then(() => { atlas = im; cache.clear(); }).catch(() => { /* sem rostos: ficam as iniciais */ });
  };
  const espera = window.setTimeout(carregarAtlas, Math.random() * 60_000);

  function novoCanvas(cw: number, ch: number) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(cw));
    c.height = Math.max(1, Math.ceil(ch));
    return c;
  }

  function preparar() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const cw = Math.round(window.innerWidth * dpr), ch = Math.round(window.innerHeight * dpr);
    if (cw === w && ch === h) return;
    w = cw; h = ch;
    canvas.width = w;
    canvas.height = h;
    k = Math.min(h / ALT, w / (LARG + 80));
    cache.clear();

    // O céu: estrelas fixas num bitmap da altura da tela (repetido ao subir).
    ceu = novoCanvas(w, h);
    const cc = ceu.getContext('2d')!;
    const r = sorteio(2026);
    for (let i = 0; i < 340; i++) {
      const x = r() * w, y = r() * h, t = r();
      cc.fillStyle = `rgba(${200 + Math.round(55 * r())},${210 + Math.round(40 * r())},255,${(0.12 + 0.55 * t * t).toFixed(2)})`;
      const s = (t > 0.93 ? 1.8 : 1) * dpr;
      cc.fillRect(x, y, s, s);
    }

    fadeCima = ctx.createLinearGradient(0, 0, 0, h * 0.3);
    fadeCima.addColorStop(0, 'rgba(0,0,0,1)');
    fadeCima.addColorStop(0.35, 'rgba(0,0,0,0.85)');
    fadeCima.addColorStop(1, 'rgba(0,0,0,0)');
    fadeBaixo = ctx.createLinearGradient(0, h, 0, h * 0.8);
    fadeBaixo.addColorStop(0, 'rgba(0,0,0,1)');
    fadeBaixo.addColorStop(1, 'rgba(0,0,0,0)');

    // O traço de luz (reflexo anamórfico) que cruza a tela de vez em quando.
    // Um brilho redondo; esticado na horizontal na hora de desenhar.
    brilho = novoCanvas(256, 256);
    const bc = brilho.getContext('2d')!;
    const g = bc.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.1, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    bc.fillStyle = g;
    bc.fillRect(0, 0, 256, 256);

    // O véu de bokeh: luzes fora de foco, mais perto que as estrelas.
    bokeh = novoCanvas(w, h);
    const bk = bokeh.getContext('2d')!;
    const rb = sorteio(77);
    for (let i = 0; i < 28; i++) {
      const bx = rb() * w, by = rb() * h, br = (8 + 26 * rb() * rb()) * dpr;
      const quente = rb() < 0.55;
      const gb = bk.createRadialGradient(bx, by, 0, bx, by, br);
      const cor = quente ? '255,196,140' : '150,190,255';
      const a = 0.05 + 0.09 * rb();
      gb.addColorStop(0, `rgba(${cor},${a.toFixed(3)})`);
      gb.addColorStop(0.72, `rgba(${cor},${(a * 0.8).toFixed(3)})`);
      gb.addColorStop(1, `rgba(${cor},0)`);
      bk.fillStyle = gb;
      bk.beginPath();
      bk.arc(bx, by, br, 0, Math.PI * 2);
      bk.fill();
    }

    // A faísca: estrela de quatro pontas (as cintilantes).
    faisca = novoCanvas(64, 64);
    const fc = faisca.getContext('2d')!;
    const gf = fc.createRadialGradient(32, 32, 0, 32, 32, 10);
    gf.addColorStop(0, 'rgba(255,255,255,1)');
    gf.addColorStop(1, 'rgba(255,255,255,0)');
    fc.fillStyle = gf;
    fc.fillRect(0, 0, 64, 64);
    for (const [ax, ay, bx, by] of [[0, 32, 64, 32], [32, 0, 32, 64]]) {
      const gl = fc.createLinearGradient(ax, ay, bx, by);
      gl.addColorStop(0, 'rgba(255,255,255,0)');
      gl.addColorStop(0.5, 'rgba(255,255,255,0.95)');
      gl.addColorStop(1, 'rgba(255,255,255,0)');
      fc.fillStyle = gl;
      if (ax === 0) fc.fillRect(0, 31, 64, 2); else fc.fillRect(31, 0, 2, 64);
    }

    // Título e cartão final, prontos.
    const kk = k * dpr;
    tituloBmp = novoCanvas(LARG * kk, 360 * kk);
    const tc = tituloBmp.getContext('2d')!;
    tc.scale(kk, kk);
    texto(tc, 'BOOKPLAY · PAGUEPLAY · COMERCIAL', LARG / 2, 80, 16, 500, 'rgba(190,206,255,0.55)', '7px');
    tc.shadowColor = 'rgba(255,200,140,0.35)';
    tc.shadowBlur = 30;
    texto(tc, 'gestão de acordos', LARG / 2, 200, 96, 200, '#f6f2ea', '14px');
    tc.shadowBlur = 0;
    texto(tc, '2 0 2 6', LARG / 2, 290, 26, 300, 'rgba(246,226,189,0.85)', '18px');

    cartaoBmp = novoCanvas(LARG * kk, 420 * kk);
    const kc = cartaoBmp.getContext('2d')!;
    kc.scale(kk, kk);
    kc.shadowColor = 'rgba(255,190,120,0.55)';
    kc.shadowBlur = 46;
    texto(kc, 'Boas férias', LARG / 2, 220, 120, 200, '#fbf6ec', '10px');
    kc.shadowBlur = 0;
    texto(kc, 'NOS VEMOS EM 2027', LARG / 2, 310, 22, 500, 'rgba(246,226,189,0.85)', '12px');
    reflexo = novoCanvas(cartaoBmp.width, cartaoBmp.height);
  }

  function bitmapDo(b: Bloco): HTMLCanvasElement {
    let c = cache.get(b);
    if (c) return c;
    const kk = k * dpr;
    c = novoCanvas(LARG * kk, b.h * kk);
    const cc = c.getContext('2d')!;
    cc.scale(kk, kk);
    b.pintar(cc, fontes);
    cache.set(b, c);
    return c;
  }

  function desenharBmp(bmp: HTMLCanvasElement, cy: number, alfa: number, escala = 1) {
    if (alfa <= 0.003) return;
    ctx.globalAlpha = alfa;
    const bw = bmp.width * escala, bh = bmp.height * escala;
    ctx.drawImage(bmp, (w - bw) / 2, cy - bh / 2, bw, bh);
    ctx.globalAlpha = 1;
  }

  return {
    desenhar(desde) {
      if (desde > ROLO_INICIO - 40 && !pediu) carregarAtlas();
      preparar();
      const altTela = h / (k * dpr);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);

      // O céu sobe devagar (paralaxe: bem mais lento que o rolo).
      const nasce = suave(-15, -11, desde);
      if (ceu) {
        const off = ((desde * 9 * dpr) % h + h) % h;
        ctx.globalAlpha = 0.85 * nasce;
        ctx.drawImage(ceu, 0, -off);
        ctx.drawImage(ceu, 0, h - off);
        ctx.globalAlpha = 1;
      }

      // O fundo vivo (do título ao cartão): faíscas cintilando e grãos de luz.
      const vivo = suave(-2, 4, desde);
      if (vivo > 0.01) {
        const hx = w / 2, hy = h * Y_BURACO;
        const tt = desde;
        ctx.globalCompositeOperation = 'lighter';
        // Faíscas: estrelas de quatro pontas que acendem e apagam.
        if (faisca) {
          const sobe = (desde * 9 * dpr) % h;
          for (let i = 0; i < CINTILAM_N; i++) {
            const o = i * 5;
            const pisca = Math.max(0, Math.sin(cintilam[o + 2] + tt * cintilam[o + 3]));
            const a = pisca * pisca * pisca * vivo;
            if (a < 0.03) continue;
            const fx = cintilam[o] * w;
            let fy = cintilam[o + 1] * h - sobe;
            if (fy < 0) fy += h;
            const fs = (10 + 16 * cintilam[o + 4]) * dpr * (0.6 + 0.4 * pisca);
            ctx.globalAlpha = a * 0.85;
            ctx.drawImage(faisca, fx - fs / 2, fy - fs / 2, fs, fs);
          }
        }
        // Grãos de luz subindo, e os de cima caindo em curva para o buraco.
        if (brilho) {
          for (let i = 0; i < GRAOS_N; i++) {
            const o = i * 7;
            let gy = (graos[o + 1] - tt * graos[o + 2]) % 1;
            if (gy < 0) gy += 1;
            const yy = gy * h * 1.1 - h * 0.05;
            let xx = graos[o] * w + Math.sin(tt * 0.5 + graos[o + 4]) * graos[o + 3] * dpr;
            const perto = Math.max(0, 1 - yy / (h * 0.42));
            xx += (hx - xx) * perto * perto * 0.85;
            const some = Math.min(1, Math.hypot(xx - hx, yy - hy) / (h * 0.12));
            const gs = graos[o + 5] * dpr;
            ctx.globalAlpha = vivo * 0.38 * some * Math.min(1, gy * 6);
            ctx.drawImage(brilho, xx - gs / 2, yy - gs / 2, gs, gs);
            if (graos[o + 6] > 0.5) {
              ctx.globalAlpha *= 0.5;
              ctx.drawImage(brilho, xx - gs, yy - gs, gs * 2, gs * 2);
            }
          }
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      // O véu de bokeh, mais perto: sobe mais rápido que o céu.
      if (bokeh && desde > 0) {
        const off = ((desde * 26 * dpr) % h + h) % h;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55 * suave(2, 9, desde);
        ctx.drawImage(bokeh, 0, -off);
        ctx.drawImage(bokeh, 0, h - off);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      // A viagem: depois de engolido, as estrelas riscam para fora do buraco
      // no clímax da música e param no corte seco.
      if (desde > WARP_INICIO && desde < 0.4) {
        const v = suave(WARP_INICIO, WARP_INICIO + 1.8, desde) * (1 - suave(-1.5, 0.05, desde));
        const hx = w / 2, hy = h * Y_BURACO;
        const R = Math.hypot(w, h) * 1.05;
        const tempo = desde - WARP_INICIO;
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let i = 0; i < WARP_N; i++) {
          const a = viagem[i * 4], z0 = viagem[i * 4 + 1], vel = viagem[i * 4 + 2], luz = viagem[i * 4 + 3];
          const q = (z0 + tempo * 0.16 * vel) % 1;
          const raio = R * q * q;
          const comp = raio * 0.26 * v + 1.2 * dpr;
          const ca = Math.cos(a), sa = Math.sin(a);
          ctx.globalAlpha = Math.min(1, q * 4) * luz * (0.25 + 0.75 * v);
          ctx.strokeStyle = i % 3 === 0 ? '#ffd2a0' : i % 3 === 1 ? '#cfe0ff' : '#ffffff';
          ctx.lineWidth = (0.6 + 1.4 * q) * dpr;
          ctx.beginPath();
          ctx.moveTo(hx + ca * Math.max(0, raio - comp), hy + sa * Math.max(0, raio - comp));
          ctx.lineTo(hx + ca * raio, hy + sa * raio);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      // Estrelas cadentes no rolo: uma a cada ~7 s, sempre nos mesmos pontos.
      if (brilho && desde > 14 && desde < ROLO_FIM) {
        const ciclo = Math.floor((desde - 14) / 7.3);
        const t = ((desde - 14) % 7.3) / 1.15;
        if (t < 1) {
          const r = sorteio(ciclo * 53 + 7);
          const x0 = w * (0.15 + 0.7 * r()), y0 = h * (0.08 + 0.35 * r());
          const ang = (r() < 0.5 ? 0.35 : Math.PI - 0.35) + (r() - 0.5) * 0.3;
          const dist = w * 0.32 * t;
          const comp = w * 0.13 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5);
          const alfa = Math.sin(t * Math.PI) * 0.5;
          ctx.save();
          ctx.translate(x0 + Math.cos(ang) * dist, y0 + Math.sin(ang) * dist);
          ctx.rotate(ang);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alfa;
          const gc = ctx.createLinearGradient(-comp, 0, 0, 0);
          gc.addColorStop(0, 'rgba(200,220,255,0)');
          gc.addColorStop(1, 'rgba(235,242,255,0.9)');
          ctx.fillStyle = gc;
          ctx.fillRect(-comp, -0.7 * dpr, comp, 1.4 * dpr);
          ctx.drawImage(brilho, -7 * dpr, -7 * dpr, 14 * dpr, 14 * dpr);
          ctx.restore();
        }
      }

      // O rolo.
      const vel = (rolo.altura + altTela) / (ROLO_FIM - ROLO_INICIO);
      const sobe = (desde - ROLO_INICIO) * vel;
      let novos = 0;
      for (const b of rolo.blocos) {
        const topo = altTela + b.y - sobe; // em unidades, a partir do alto da tela
        if (topo + b.h < -altTela * 0.6 || topo > altTela * 2) { cache.delete(b); continue; }
        const perto = topo < altTela * 1.6 && topo + b.h > -altTela * 0.3;
        if (!perto) continue;
        if (!cache.has(b) && novos >= 2) continue;
        if (!cache.has(b)) novos++;
        const bmp = bitmapDo(b);
        if (topo + b.h < 0 || topo > altTela) continue;
        // Pixel inteiro: o bitmap do texto nunca é reamostrado, a letra
        // fica nítida subindo (no vídeo a 60 q/s, passos de 2 e 3 px).
        ctx.drawImage(bmp, Math.round((w - bmp.width) / 2), Math.round(topo * k * dpr));
      }

      // Bordas: o que sobe nasce do escuro e se apaga lá em cima, perto do buraco.
      if (fadeCima && fadeBaixo) {
        ctx.fillStyle = fadeCima;
        ctx.fillRect(0, 0, w, h * 0.3);
        ctx.fillStyle = fadeBaixo;
        ctx.fillRect(0, h * 0.8, w, h * 0.2);
      }

      // O título.
      if (tituloBmp && desde < TITULO_SAI + 1) {
        const a = suave(TITULO_ENTRA, TITULO_ENTRA + 2.2, desde) * (1 - suave(TITULO_SAI - 1.8, TITULO_SAI, desde));
        desenharBmp(tituloBmp, h * 0.52, a, 1 + 0.03 * suave(TITULO_ENTRA, TITULO_SAI, desde));
      }

      // Traços de luz cruzando, a cada 13 s (posições fixas: iguais para todos).
      if (brilho && desde > 10 && desde < ROLO_FIM) {
        const ciclo = Math.floor((desde - 10) / 6.5);
        const t = ((desde - 10) % 6.5) / 3.6;
        if (t < 1) {
          const r = sorteio(ciclo * 97 + 13);
          const y = h * (0.3 + 0.5 * r());
          const quente = ciclo % 2 === 0;
          const x = -w * 0.6 + t * w * 1.9;
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.sin(t * Math.PI) * 0.3;
          ctx.drawImage(brilho, x, y - 30 * dpr, w * 0.9, 60 * dpr);
          ctx.globalAlpha = Math.sin(t * Math.PI) * 0.22;
          ctx.fillStyle = quente ? 'rgba(255,170,90,1)' : 'rgba(120,180,255,1)';
          ctx.fillRect(x, y - 0.5 * dpr, w * 0.9, 1 * dpr);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
      }

      // O cartão final, no 3º clímax.
      if (cartaoBmp && desde > CARTAO_ENTRA) {
        const a = suave(CARTAO_ENTRA, CARTAO_ENTRA + 3, desde);
        const pancada = Math.exp(-Math.max(0, desde - PANCADA) * 1.4) * suave(PANCADA - 0.6, PANCADA, desde);
        const fica = suave(CORTE, CORTE + 6, desde);

        // Um brilho quente e macio atrás das letras, respirando devagar.
        {
          const cy = h * 0.53;
          const gr = Math.max(w, h) * (0.32 + 0.02 * Math.sin(desde * 0.8));
          const forca = a * (0.16 + 0.1 * pancada + 0.05 * fica * Math.sin(desde * 0.9));
          ctx.globalCompositeOperation = 'lighter';
          const gb = ctx.createRadialGradient(w / 2, cy, 0, w / 2, cy, gr);
          gb.addColorStop(0, `rgba(255,196,132,${forca.toFixed(3)})`);
          gb.addColorStop(0.45, `rgba(255,150,90,${(forca * 0.35).toFixed(3)})`);
          gb.addColorStop(1, 'rgba(255,150,90,0)');
          ctx.fillStyle = gb;
          ctx.fillRect(0, cy - gr, w, gr * 2);
          ctx.globalCompositeOperation = 'source-over';
        }

        const escala = 1 + 0.018 * suave(CARTAO_ENTRA, CORTE, desde) + 0.015 * pancada + 0.005 * fica * Math.sin(desde * 0.9);
        desenharBmp(cartaoBmp, h * 0.53, a, escala);

        // Um brilho que passa pelas letras a cada 6 s, depois que o cartão firma.
        const ciclo = (desde - (CARTAO_ENTRA + 4)) % 6;
        if (reflexo && desde > CARTAO_ENTRA + 4 && ciclo < 1.6) {
          const rc = reflexo.getContext('2d')!;
          const rw = reflexo.width, rh = reflexo.height;
          const px = -rw * 0.25 + (ciclo / 1.6) * rw * 1.5;
          rc.globalCompositeOperation = 'source-over';
          rc.clearRect(0, 0, rw, rh);
          rc.drawImage(cartaoBmp, 0, 0);
          rc.globalCompositeOperation = 'source-in';
          const gs = rc.createLinearGradient(px - rw * 0.12, 0, px + rw * 0.12, rh * 0.4);
          gs.addColorStop(0, 'rgba(255,240,215,0)');
          gs.addColorStop(0.5, 'rgba(255,246,230,0.95)');
          gs.addColorStop(1, 'rgba(255,240,215,0)');
          rc.fillStyle = gs;
          rc.fillRect(0, 0, rw, rh);
          ctx.globalCompositeOperation = 'lighter';
          desenharBmp(reflexo, h * 0.53, a * 0.55 * Math.sin((ciclo / 1.6) * Math.PI), escala);
          ctx.globalCompositeOperation = 'source-over';
        }
        if (pancada > 0.01) {
          // O clarão quente da pancada, atrás das letras.
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(w / 2, h * 0.53, 0, w / 2, h * 0.53, Math.max(w, h) * 0.55);
          g.addColorStop(0, `rgba(255,190,120,${(0.32 * pancada).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255,190,120,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    },
    definirGente(g) {
      rolo = montarRolo(g);
      cache.clear();
      fila.length = 0;
      for (const b of rolo.blocos) for (const u of b.urls) if (!fotos.has(u) && !fila.includes(u)) fila.push(u);
      if (!baixando) proxima();
    },
    destruir() {
      window.clearTimeout(espera);
      fila.length = 0;
      cache.clear();
      canvas.width = 1;
      canvas.height = 1;
    },
  };
}
