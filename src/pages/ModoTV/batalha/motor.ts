/**
 * motor.ts — as quatro camadas de desenho da batalha e o relógio delas.
 *
 *   fundo  céu, cidade, mar        desenha uma vez por tamanho de tela
 *   ceu    os fogos da virada      só enquanto há fogo no ar
 *   mesa   tabuleiro e marcas      só quando uma casa muda
 *   vivo   foguete, impacto   a cada quadro quando há ação; parado, uns 20
 *                             quadros por segundo só para a fumaça e as luzes
 *
 * É para PC fraco (vídeo integrado, 8 GB): nada redesenha a tela inteira à
 * toa, e com ninguém olhando o laço quase para. Quem não acompanha cai sozinho
 * para 30 quadros e uma camada viva menor. Toda animação é conta do relógio,
 * então pular quadro não atrasa nem embola.
 */
import { ninguemOlhando } from '@/lib/atencao';
import { ALTURA, desenharCenario, LARGURA } from './arte/cenario';
import { desenharFogo, novoFogo, type Fogo } from './arte/fogos';
import { desenharMarcas, desenharTabuleiro, lampadasDaMoldura } from './arte/mesa';
import { desenharBarco, desenharMina } from './arte/navios';
import { bola, brilho, caixa, entre, estrela, mistura, mola, pinta, poligono, sai, suave, TAU, trecho, type G } from './arte/pincel';
import { centro, lugarDoBarco, type Geometria } from './regras';
import type { Afundado, ResultadoTiro, Tiro } from './tipos';

/** O céu só ocupa esta faixa; a camada dele é deste tamanho, não da tela toda. */
export const ALTURA_DO_CEU = 330;
const PARADO_MS = 50;
const LENTO_MS = 33;
const DESCANSO_MS = 30_000;

export interface Camadas { fundo: HTMLCanvasElement; ceu: HTMLCanvasElement; mesa: HTMLCanvasElement; vivo: HTMLCanvasElement }

interface Efeito { ini: number; dur: number; desenhar: (g: G, u: number, p: number) => void }
interface Estilhaco { ini: number; dur: number; x: number; y: number; vx: number; vy: number; g: number; r: number; cor: string; forma: 'gota' | 'tabua' | 'papel' | 'fagulha'; giro: number }

const agora = () => performance.now() / 1000;
const CONFETE = ['#ff5a6a', '#ffd23e', '#4dc3ff', '#4fd18b', '#c77dff', '#fff6e6'];

export class Motor {
  private g: { [K in keyof Camadas]: G };
  private escala = 1;
  /** O tabuleiro vazio, pronto: cada tiro redesenha só as marcas. */
  private tabuleiro = document.createElement('canvas');
  private geo: Geometria;
  private tiros: readonly Tiro[] = [];
  private afundados: readonly Afundado[] = [];
  private efeitos: Efeito[] = [];
  private estilhacos: Estilhaco[] = [];
  private fogos: Fogo[] = [];
  private alvo: number | null = null;
  private forca = 0;
  private quadro = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ultimo = 0;
  /**
   * PC que não acompanha: 30 quadros por segundo e a camada viva menor. Um engasgo
   * passageiro (a TV ligando, outra aba pesada) não condena a tela: tenta de novo
   * depois, e só na terceira vez fica assim até recarregar.
   */
  private leve = false;
  private quedas = 0;
  private leveDesde = 0;
  private intervalo = 16;
  private anterior = 0;
  private sujo = false;
  private vivo = true;
  private emFesta = false;
  private proximoShow: ReturnType<typeof setTimeout> | null = null;

  constructor(private camadas: Camadas, geo: Geometria, private aoTremer: (x: number, y: number) => void) {
    this.geo = geo;
    const ctx = (c: HTMLCanvasElement) => c.getContext('2d')!;
    this.g = { fundo: ctx(camadas.fundo), ceu: ctx(camadas.ceu), mesa: ctx(camadas.mesa), vivo: ctx(camadas.vivo) };
    this.marcarShow();
  }

  /** `escala` = pixels de tela por pixel do palco. Acima de 1 não compensa: o traço já está nítido. */
  redimensionar(escala: number): void {
    this.escala = entre(escala, 0.2, 1);
    for (const nome of ['fundo', 'mesa'] as const) this.medir(nome, LARGURA, ALTURA, this.escala);
    this.medir('vivo', LARGURA, ALTURA, this.escala * (this.leve ? 0.7 : 1));
    this.medir('ceu', LARGURA, ALTURA_DO_CEU, this.escala * 0.75);
    this.repintar();
    this.acordar();
  }

  private medir(nome: keyof Camadas, w: number, h: number, k: number): void {
    const c = this.camadas[nome];
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    this.g[nome].setTransform(k, 0, 0, k, 0, 0);
  }

  /** A fonte do tabuleiro acabou de baixar: escreve de novo. */
  repintar(): void { desenharCenario(this.g.fundo); this.prepararTabuleiro(); this.pintarMesa(); }

  pintar(tiros: readonly Tiro[], afundados: readonly Afundado[]): void {
    const antes = this.tiros, iguais = antes.every((t, i) => t.casa === tiros[i]?.casa && t.r === tiros[i]?.r);
    const novos = iguais ? tiros.slice(antes.length) : null;
    if (novos && !novos.length && afundados.length === this.afundados.length) return;
    const naufragio = afundados.length > this.afundados.length ? afundados[afundados.length - 1] : null;
    this.tiros = tiros; this.afundados = afundados;
    // Um tiro a mais é o caso de sempre, e na hora do impacto: pinta só o pedaço dele.
    if (novos?.length === 1) this.pintarPedaco(naufragio ? naufragio.casas : [novos[0].casa]);
    else this.pintarMesa();
    this.acordar();
  }

  private prepararTabuleiro(): void {
    const { width, height } = this.camadas.mesa, g = this.tabuleiro.getContext('2d')!;
    this.tabuleiro.width = width; this.tabuleiro.height = height;
    g.setTransform(this.escala, 0, 0, this.escala, 0, 0);
    desenharTabuleiro(g, this.geo);
  }

  private pintarMesa(): void {
    const g = this.g.mesa;
    g.clearRect(0, 0, LARGURA, ALTURA);
    g.drawImage(this.tabuleiro, 0, 0, LARGURA, ALTURA);
    desenharMarcas(g, this.geo, this.tiros, this.afundados);
  }

  private pintarPedaco(casas: readonly number[]): void {
    const g = this.g.mesa, c = this.geo.casa, ps = casas.map(k => centro(this.geo, k));
    // No pixel inteiro: borda de recorte no meio do pixel deixaria um risco.
    const px = (v: number) => Math.round(v * this.escala) / this.escala;
    const x = px(Math.min(...ps.map(p => p.x)) - c * 1.5), y = px(Math.min(...ps.map(p => p.y)) - c * 1.5);
    const w = px(Math.max(...ps.map(p => p.x)) + c * 1.5) - x, h = px(Math.max(...ps.map(p => p.y)) + c * 1.5) - y;
    const perto = (k: number) => { const p = centro(this.geo, k); return p.x > x - c && p.x < x + w + c && p.y > y - c && p.y < y + h + c; };
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.clearRect(x, y, w, h);
    g.drawImage(this.tabuleiro, 0, 0, LARGURA, ALTURA);
    desenharMarcas(g, this.geo, this.tiros.filter(t => perto(t.casa)), this.afundados.filter(a => a.casas.some(perto)));
    g.restore();
  }

  // ── A casa embaixo do mouse (a mira é do palco, em CSS) ──

  passar(casa: number | null): void {
    if (casa === this.alvo) return;
    this.alvo = casa;
    this.acordar();
  }

  // ── As cenas ──

  /** Sai e cai na hora marcada (em `performance.now()`): quem começou tarde pega o voo no meio. */
  foguete(de: { x: number; y: number }, casa: number, sai: number, cai: number): void {
    const ate = centro(this.geo, casa), c = this.geo.casa;
    // O arco mais alto que cabe na tela: nas casas de cima o foguete não some.
    const arco = Math.min(210 + Math.abs(de.x - ate.x) * 0.12, (de.y + ate.y) / 2 - 90);
    const pos = (p: number) => ({ x: mistura(de.x, ate.x, p), y: mistura(de.y, ate.y, p) - Math.sin(p * Math.PI) * arco });
    let solta = 0;
    this.efeitos.push({
      ini: sai / 1000, dur: (cai - sai) / 1000,
      desenhar: (g, u, p) => {
        const q = Math.pow(p, 1.25), a = pos(q), b = pos(Math.max(0, q - 0.02)), k = 0.8 + Math.sin(q * Math.PI) * 0.75;
        g.fillStyle = `rgba(8,20,60,${0.35 * q})`;
        g.beginPath(); g.ellipse(ate.x, ate.y, c * 0.42 * q, c * 0.3 * q, 0, 0, TAU); g.fill();
        brilho(g, a.x, a.y, 70 * k, '255,200,90', 0.55);
        this.desenharFoguete(g, a.x, a.y, Math.atan2(a.y - b.y, a.x - b.x), k);
        if (u - solta > 0.022) {
          solta = u;
          for (let i = 0; i < 3; i++) this.soltar('fagulha', a.x, a.y, 1, 90, ['#ffe68f', '#ff9a4a', '#fff6e6'][i], 160, 0.5);
        }
      },
    });
    this.acordar();
  }

  private desenharFoguete(g: G, x: number, y: number, giro: number, k: number): void {
    g.save(); g.translate(x, y); g.rotate(giro); g.scale(k, k);
    const chama = 16 + Math.random() * 14;
    g.beginPath(); g.moveTo(-26, -8); g.quadraticCurveTo(-34 - chama, 0, -26, 8); g.closePath(); pinta(g, '#ff9a4a', 3);
    g.beginPath(); g.moveTo(-26, -4); g.quadraticCurveTo(-30 - chama * 0.5, 0, -26, 4); g.closePath(); pinta(g, '#ffe68f', 0);
    for (const s of [-1, 1]) { poligono(g, [[-26, s * 9], [-34, s * 19], [-12, s * 10]]); pinta(g, '#2f9be0', 3); }
    caixa(g, -28, -11, 44, 22, 5); pinta(g, '#e8414f', 3.5);
    g.save(); caixa(g, -28, -11, 44, 22, 5); g.clip(); g.fillStyle = '#fff6e6';
    for (let i = -2; i < 3; i++) { poligono(g, [[i * 16, -12], [i * 16 + 7, -12], [i * 16 - 3, 12], [i * 16 - 10, 12]]); g.fill(); }
    g.restore();
    caixa(g, -28, -11, 44, 22, 5); pinta(g, null, 3.5);
    g.beginPath(); g.moveTo(15, -13); g.quadraticCurveTo(34, -6, 37, 0); g.quadraticCurveTo(34, 6, 15, 13); g.closePath(); pinta(g, '#ffd23e', 3.5);
    g.restore();
  }

  impacto(casa: number, r: ResultadoTiro, afundado?: Afundado): void {
    const { x, y } = centro(this.geo, casa), c = this.geo.casa;
    if (r === 'agua') this.splash(x, y, c);
    else if (r === 'bomba') this.explodirMina(x, y, c);
    else {
      this.tremer(r === 'afundou' ? 0.75 : 0.5);
      this.balao(x, y, c * (r === 'afundou' ? 1.9 : 1.5), ['#ff5a3c', '#ffb03a', '#fff3c4']);
      for (let i = 0; i < 12; i++) this.soltar('tabua', x, y, 1, 420, ['#c98750', '#e0a566', '#8d5730'][i % 3], 900, 1.1, c * 0.13);
      for (let i = 0; i < 12; i++) this.soltar('fagulha', x, y, 1, 520, '#ffe68f', 500, 0.8);
      this.fumaca(x, y, c, 5, '#6f6a8e');
      if (r === 'afundou' && afundado) this.naufragio(afundado);
      if (afundado?.especial) for (let i = 0; i < 34; i++) this.soltar('fagulha', x, y, 1, 760, i % 3 ? '#ffd23e' : '#fff6c9', 620, 1.7, 7 + Math.random() * 6);
      this.show(afundado?.especial ? 16 : r === 'afundou' ? 10 : 3);
    }
    this.acordar();
  }

  private splash(x: number, y: number, c: number): void {
    this.tremer(0.16);
    this.efeitos.push({
      ini: agora(), dur: 1.25,
      desenhar: (g, u) => {
        for (let i = 0; i < 3; i++) {
          const p = trecho(u, i * 0.14, 0.75 + i * 0.22);
          if (p <= 0 || p >= 1) continue;
          g.beginPath(); g.ellipse(x, y, c * (0.25 + sai(p) * 0.95), c * (0.18 + sai(p) * 0.66), 0, 0, TAU);
          pinta(g, null, 7 * (1 - p) + 1, `rgba(236,251,255,${0.95 * (1 - p)})`);
        }
        // A coroa de água: sobe depressa, pende e cai.
        const h = Math.sin(trecho(u, 0, 0.72) * Math.PI);
        if (h > 0.02) {
          const a = c * 1.75 * h, w = c * 0.42;
          g.beginPath(); g.moveTo(x - w, y + c * 0.1);
          g.bezierCurveTo(x - w * 1.05, y - a * 0.35, x - w * 1.9, y - a * 0.55, x - w * 1.65, y - a * 0.74);
          g.bezierCurveTo(x - w * 1.1, y - a * 0.66, x - w * 0.72, y - a * 0.5, x - w * 0.42, y - a * 0.62);
          g.bezierCurveTo(x - w * 0.4, y - a * 0.95, x - w * 0.16, y - a, x, y - a);
          g.bezierCurveTo(x + w * 0.2, y - a, x + w * 0.44, y - a * 0.9, x + w * 0.42, y - a * 0.58);
          g.bezierCurveTo(x + w * 0.8, y - a * 0.5, x + w * 1.1, y - a * 0.7, x + w * 1.6, y - a * 0.82);
          g.bezierCurveTo(x + w * 1.95, y - a * 0.55, x + w * 1.05, y - a * 0.3, x + w, y + c * 0.1);
          g.quadraticCurveTo(x, y + c * 0.32, x - w, y + c * 0.1); g.closePath();
          pinta(g, '#8fe0ff', 4.5);
          g.beginPath(); g.moveTo(x - w * 0.45, y + c * 0.08); g.bezierCurveTo(x - w * 0.4, y - a * 0.4, x - w * 0.2, y - a * 0.7, x, y - a * 0.84);
          g.bezierCurveTo(x + w * 0.12, y - a * 0.6, x + w * 0.3, y - a * 0.3, x + w * 0.4, y + c * 0.08); g.closePath();
          pinta(g, '#f2fdff', 0);
        }
      },
    });
    for (let i = 0; i < 18; i++) this.soltar('gota', x, y - c * 0.2, 1, 380, i % 3 ? '#8fe0ff' : '#f2fdff', 1100, 0.95, 4 + Math.random() * 6);
  }

  /** O estouro de gibi: estrela torta, três cores, um «pulo» e some. */
  private balao(x: number, y: number, r: number, cores: readonly string[]): void {
    const giro = Math.random() * 3;
    this.efeitos.push({
      ini: agora(), dur: 0.8,
      desenhar: (g, u) => {
        const p = trecho(u, 0, 0.2), some = trecho(u, 0.46, 0.8), k = mola(p) * (1 - some * some);
        if (k <= 0.01) return;
        cores.forEach((cor, i) => {
          const f = r * k * (1 - i * 0.28);
          estrela(g, x, y, f, f * 0.62, 11, giro + i * 0.16 + u * 0.5);
          pinta(g, cor, i ? 0 : 6);
        });
      },
    });
  }

  private fumaca(x: number, y: number, c: number, n: number, cor: string): void {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + Math.random(), d = c * (0.35 + Math.random() * 0.5), r = c * (0.24 + Math.random() * 0.2), atraso = 0.16 + Math.random() * 0.2;
      this.efeitos.push({
        ini: agora() + atraso, dur: 1.2,
        desenhar: (g, _u, p) => {
          const k = sai(trecho(p, 0, 0.35)) * (1 - suave(trecho(p, 0.5, 1)));
          if (k < 0.02) return;
          const px = x + Math.cos(a) * d * sai(p), py = y + Math.sin(a) * d * 0.6 * sai(p) - p * c * 1.3;
          bola(g, px, py, r * k); pinta(g, cor, 4);
          bola(g, px - r * k * 0.25, py - r * k * 0.28, r * k * 0.45); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
        },
      });
    }
  }

  private explodirMina(x: number, y: number, c: number): void {
    const t0 = agora();
    this.efeitos.push({
      ini: t0, dur: 0.62,
      desenhar: (g, u) => {
        const k = mola(trecho(u, 0, 0.25)), treme = u > 0.25 ? 4 : 0;
        brilho(g, x, y, c * 1.8, '255,60,60', 0.5 + 0.4 * Math.sin(u * 40));
        if (k > 0.02) desenharMina(g, x + (Math.random() - 0.5) * treme, y - c * 0.1 + (Math.random() - 0.5) * treme, c * 0.5 * k * (1 + trecho(u, 0.3, 0.62) * 0.35));
      },
    });
    setTimeout(() => {
      if (!this.vivo) return;
      this.tremer(1);
      this.balao(x, y, c * 2.3, ['#2a1f48', '#ff5a3c', '#ffd23e']);
      this.fumaca(x, y, c * 1.35, 9, '#453a66');
      for (let i = 0; i < 22; i++) this.soltar('fagulha', x, y, 1, 760, i % 2 ? '#ffb03a' : '#ff5a3c', 700, 1);
      this.acordar();
    }, 600);
  }

  /** O barco salta da água, balança comemorando e volta ao lugar. */
  private naufragio(a: Afundado): void {
    const b = lugarDoBarco(this.geo, a.casas), c = this.geo.casa, t0 = agora() + 0.22;
    this.efeitos.push({
      ini: t0, dur: 2.5,
      desenhar: (g, u, p) => {
        const alto = Math.sin(trecho(u, 0, 0.9) * Math.PI) * c * 0.9, k = 1 + Math.sin(trecho(u, 0, 2.1) * Math.PI) * 0.42;
        brilho(g, b.x, b.y, c * (a.casas.length * 0.6 + 1.2), '255,236,150', 0.75 * (1 - trecho(p, 0.8, 1)));
        // Raios girando atrás do barco.
        g.save(); g.translate(b.x, b.y - alto); g.rotate(u * 0.7); g.globalAlpha = 0.5 * (1 - trecho(p, 0.75, 1));
        for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); poligono(g, [[0, 0], [c * (a.casas.length * 0.5 + 1.5), -c * 0.2], [c * (a.casas.length * 0.5 + 1.5), c * 0.2]]); g.fillStyle = '#fff3c4'; g.fill(); }
        g.restore();
        g.save(); g.translate(b.x, b.y - alto); g.rotate(Math.sin(u * 9) * 0.09 * (1 - p)); g.scale(k, k);
        desenharBarco(g, b.tamanho, 0, 0, c * (a.especial ? 1.35 : 0.9), b.emPe, agora(), a.especial);
        g.restore();
      },
    });
    for (let i = 0; i < 46; i++) this.soltar('papel', b.x, b.y - c * 0.4, 1, 620, CONFETE[i % CONFETE.length], 620, 2.2, 7 + Math.random() * 6, 0.2);
  }

  /** Cena de tela cheia por cima: só o papel picado aparece, e na frente dela. */
  festa(ligada: boolean): void { this.emFesta = ligada; this.acordar(); }

  /** Papel picado caindo na tela toda: o prêmio e o mar limpo. */
  chuvaDePapel(n = 70): void {
    for (let i = 0; i < n; i++) {
      this.estilhacos.push({
        ini: agora() + Math.random() * 1.6, dur: 3.4, x: Math.random() * LARGURA, y: -30, vx: (Math.random() - 0.5) * 120, vy: 260 + Math.random() * 180,
        g: 60, r: 8 + Math.random() * 8, cor: CONFETE[i % CONFETE.length], forma: 'papel', giro: (Math.random() - 0.5) * 12,
      });
    }
    this.show(8);
    this.acordar();
  }

  private soltar(forma: Estilhaco['forma'], x: number, y: number, n: number, forca: number, cor: string, g: number, dur: number, r = 4, atraso = 0): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, f = forca * (0.35 + Math.random() * 0.65);
      this.estilhacos.push({
        ini: agora() + atraso, dur: dur * (0.7 + Math.random() * 0.4), x, y, vx: Math.cos(a) * f, vy: Math.sin(a) * f * 0.8 - (forma === 'fagulha' ? 0 : forca * 0.55),
        g, r, cor, forma, giro: (Math.random() - 0.5) * 18,
      });
    }
  }

  show(n: number): void {
    const t = agora();
    for (let i = 0; i < n; i++) this.fogos.push(novoFogo(t + i * 0.22 + Math.random() * 0.2));
    this.acordar();
  }

  /** Um fogo ou outro de vez em quando, com a sala parada. */
  private marcarShow(): void {
    this.proximoShow = setTimeout(() => {
      if (!ninguemOlhando() && !document.hidden) this.show(2 + Math.floor(Math.random() * 3));
      this.marcarShow();
    }, 9_000 + Math.random() * 9_000);
  }

  private tremer(f: number): void { this.forca = entre(this.forca + f); }

  // ── O relógio ──

  private acordar(): void {
    if (!this.vivo) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (!this.quadro) this.quadro = requestAnimationFrame(this.passo);
  }

  /**
   * Mede o intervalo REAL entre quadros, não o custo do desenho: em vídeo
   * integrado quem atrasa é a placa, e o JavaScript parece folgado.
   */
  private vigiar(emAcao: boolean, ms: number): void {
    const d = ms - this.anterior;
    this.anterior = ms;
    if (this.leve) {
      if (emAcao || this.quedas >= 3 || ms - this.leveDesde < DESCANSO_MS) return;
      this.leve = false; this.intervalo = 16;
      this.medir('vivo', LARGURA, ALTURA, this.escala);
      return;
    }
    if (!emAcao || d > 250) return;
    this.intervalo = this.intervalo * 0.93 + d * 0.07;
    if (this.intervalo < 25) return;
    this.leve = true; this.quedas++; this.leveDesde = ms;
    this.medir('vivo', LARGURA, ALTURA, this.escala * 0.7);
  }

  private passo = (ms: number): void => {
    this.quadro = 0;
    if (!this.vivo) return;
    const emAcao = this.efeitos.length > 0 || this.estilhacos.length > 0 || this.fogos.length > 0 || this.forca > 0;
    this.vigiar(emAcao, ms);
    if (emAcao && this.leve && ms - this.ultimo < LENTO_MS - 4) { this.quadro = requestAnimationFrame(this.passo); return; }
    const ini = performance.now(), dt = Math.min(0.1, (ms - this.ultimo) / 1000), t = ini / 1000;
    this.ultimo = ms;

    if (this.fogos.length || this.sujo) {
      this.g.ceu.clearRect(0, 0, LARGURA, ALTURA_DO_CEU);
      this.fogos = this.fogos.filter(f => desenharFogo(this.g.ceu, f, t));
      this.sujo = this.fogos.length > 0;
    }
    this.desenharVivo(t);

    if (this.forca > 0) {
      this.forca = Math.max(0, this.forca - dt * 1.7);
      const f = this.forca * this.forca;
      this.aoTremer(Math.sin(t * 61) * 20 * f, Math.sin(t * 79) * 15 * f);
    }

    if (emAcao) this.quadro = requestAnimationFrame(this.passo);
    else if (!ninguemOlhando()) this.timer = setTimeout(() => { this.timer = null; if (!this.quadro) this.quadro = requestAnimationFrame(this.passo); }, PARADO_MS);
    else this.timer = setTimeout(() => { this.timer = null; this.acordar(); }, 1500);
  };

  private desenharVivo(t: number): void {
    const g = this.g.vivo;
    g.clearRect(0, 0, LARGURA, ALTURA);
    if (!this.emFesta) this.desenharTabuleiroVivo(g, t);
    this.desenharSoltos(g, t);
  }

  private desenharTabuleiroVivo(g: G, t: number): void {
    const m = this.geo, c = m.casa;
    lampadasDaMoldura(m).forEach(({ x, y, cor }, i) => {
      const a = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.9);
      brilho(g, x, y + 8, 30, cor, 0.75 * a);
      g.beginPath(); g.ellipse(x - 2, y + 5, 1.8, 3, 0, 0, TAU); g.fillStyle = `rgba(255,255,255,${0.4 + 0.5 * a})`; g.fill();
    });

    const naufragio = new Set(this.afundados.flatMap(a => a.casas));
    for (const tiro of this.tiros) {
      if (tiro.r !== 'acerto' || naufragio.has(tiro.casa)) continue;
      const { x, y } = centro(m, tiro.casa);
      this.fio(g, x + c * 0.1, y, c, t + tiro.casa * 1.3);
    }
    for (const a of this.afundados) {
      const b = lugarDoBarco(m, a.casas), k = (t * 0.45 + a.n * 0.37) % 1;
      const ox = b.emPe ? 0 : (((a.n * 7) % 5) / 5 - 0.4) * c * a.casas.length, oy = b.emPe ? (((a.n * 7) % 5) / 5 - 0.4) * c * a.casas.length : 0;
      const r = c * 0.16 * Math.sin(k * Math.PI);
      if (r > 1) { estrela(g, b.x + ox, b.y + oy - c * 0.2, r, r * 0.28, 4, t); g.fillStyle = '#fff'; g.fill(); }
    }

    if (this.alvo != null && !this.tiros.some(x => x.casa === this.alvo)) {
      const { x, y } = centro(m, this.alvo);
      caixa(g, x - c * 0.48, y - c * 0.48, c * 0.96, c * 0.96, c * 0.17);
      pinta(g, 'rgba(255,255,255,.34)', 4, 'rgba(255,255,255,.95)');
    }
  }

  private desenharSoltos(g: G, t: number): void {
    this.estilhacos = this.estilhacos.filter(e => {
      const u = t - e.ini;
      if (u < 0) return true;
      if (u > e.dur) return false;
      const p = u / e.dur, x = e.x + e.vx * u * (1 - p * 0.3), y = e.y + e.vy * u + 0.5 * e.g * u * u;
      g.globalAlpha = 1 - trecho(p, 0.7, 1);
      if (e.forma === 'gota') { bola(g, x, y, e.r * (1 - p * 0.5)); pinta(g, e.cor, 2.5); }
      else if (e.forma === 'fagulha') { bola(g, x, y, e.r * (1 - p)); g.fillStyle = e.cor; g.fill(); }
      else {
        g.save(); g.translate(x, y); g.rotate(e.giro * u);
        if (e.forma === 'tabua') { caixa(g, -e.r * 1.6, -e.r * 0.4, e.r * 3.2, e.r * 0.8, 2); pinta(g, e.cor, 3); }
        else { g.scale(1, Math.cos(u * 7 + e.giro)); g.fillStyle = e.cor; g.fillRect(-e.r * 0.5, -e.r * 0.7, e.r, e.r * 1.4); }
        g.restore();
      }
      g.globalAlpha = 1;
      return true;
    });
    this.efeitos = this.efeitos.filter(e => {
      const u = t - e.ini;
      if (u < 0) return true;
      if (u > e.dur) return false;
      e.desenhar(g, u, u / e.dur);
      return true;
    });
  }

  /** O fiozinho de fumaça do barco chamuscado. */
  private fio(g: G, x: number, y: number, c: number, t: number): void {
    for (const atraso of [0, 0.5]) {
      const p = (t * 0.32 + atraso) % 1;
      bola(g, x + Math.sin(p * 5 + atraso * 4) * c * 0.07, y - p * c * 0.5, c * (0.05 + p * 0.09));
      g.fillStyle = `rgba(70,60,84,${0.42 * Math.sin(p * Math.PI)})`; g.fill();
    }
  }

  destruir(): void {
    this.vivo = false;
    cancelAnimationFrame(this.quadro);
    if (this.timer) clearTimeout(this.timer);
    if (this.proximoShow) clearTimeout(this.proximoShow);
    // Canvas com tamanho zero devolve a memória de vídeo na hora.
    for (const c of [...Object.values(this.camadas) as HTMLCanvasElement[], this.tabuleiro]) { c.width = 0; c.height = 0; }
  }
}
