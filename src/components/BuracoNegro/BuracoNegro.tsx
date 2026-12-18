/**
 * A cena do encerramento do ano (ver `tempo.ts` para as fases).
 *
 * Um único laço por quadro, sem estado do React no meio: lê a hora, calcula a
 * geometria e escreve direto nos elementos. O React só monta a casca, o botão
 * de desligar do super_admin e o painel do ensaio.
 *
 * Camadas, de baixo para cima:
 *   o céu dos créditos (`creditos.ts`): atrás do sistema enquanto ele é
 *     sugado, e por cima de tudo depois que ele some
 *   o sistema (vivo; na sucção, gira e encolhe para dentro do buraco)
 *   a vinheta
 *   o campo: a gravidade entortando a tela em volta (puxão + redemoinho)
 *   a onda gravitacional (quando o buraco nasce, no drop e na pancada)
 *   a lente de Einstein junto da sombra
 *   o canvas WebGL: o buraco em ray tracing + a poeira
 *   o anel de luz da onda e o clarão da pancada
 *   o acender da luz (ao desligar depois do escuro)
 *   a trava, o botão de desligar e o painel do ensaio
 *
 * Desempenho, pensando nos PCs mais fracos (8 GB, processador mais simples):
 *   - parado (pode durar minutos) e o cartão final: o laço desenha a ~25 q/s;
 *   - a sucção é um `transform` por filho do body (composição na GPU, sem
 *     layout), medido uma vez;
 *   - depois de engolido, o sistema fica `visibility: hidden` (não pinta);
 *   - créditos em bitmaps prontos (`creditos.ts`);
 *   - qualidade desce sozinha se o quadro passar de ~26 ms: menos pixels no
 *     buraco, campo menor, menos poeira.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { criarCreditos, doBanco, VIDEO_D0, VIDEO_URL } from './creditos';
import { criarDisco, FLOATS_PONTO, type Disco } from './disco';
import { avisarVideoPronto, comandar, definirEnsaio, lerCreditos, relogio } from './estado';
import {
  ID_CAMPO, ID_FILTRO, ID_ONDA, LENTE_K, lenteSuportada, montarFiltros, type Filtros,
} from './lente';
import { criarParticulas, MAX_PARTICULAS } from './particulas';
import { criarSom, PASSO_VOLUME } from './som';
import {
  CREDITOS_S, CREDITOS_T, ENGOLE_T, SUGA_T, formatar, geometria, limitar, momento, noEscuro, posPancada, sucao, suave,
  tempestade, trava,
  Y_BURACO, type Estado, type Fase,
} from './tempo';
import './buraco.css';

interface Props { estado: Estado; ensaio: boolean; controla: boolean }

/** Custo médio do quadro (ms de JavaScript) e quadros por segundo, para o painel do ensaio. */
const medida = { ms: 0, fps: 60, nivel: 0 };

/** A fila do vídeo dos créditos: ~200 PCs em 10 lotes, um a cada 20 s (~3,5 min no total). */
const LOTES = 10;
const VEZ_MS = 20_000;
const ORCAMENTO = [700_000, 560_000, 450_000, 360_000];

interface PecaDaPagina {
  el: HTMLElement;
  /** Centro do buraco nas coordenadas da peça. */
  ox: number;
  oy: number;
  l: number; t: number; w: number; h: number;
  antes: { transform: string; transformOrigin: string; visibility: string; opacity: string; willChange: string };
}

export default function BuracoNegro({ estado, ensaio, controla }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLDivElement>(null);
  const ondaEl = useRef<HTMLDivElement>(null);
  const lente = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const anel = useRef<HTMLDivElement>(null);
  const clarao = useRef<HTMLDivElement>(null);
  const vinheta = useRef<HTMLDivElement>(null);
  const acende = useRef<HTMLDivElement>(null);
  const fundo = useRef<HTMLCanvasElement>(null);
  const videoEl = useRef<HTMLVideoElement>(null);
  const travaEl = useRef<HTMLDivElement>(null);
  const volumeEl = useRef<HTMLDivElement>(null);
  const barraEl = useRef<HTMLElement>(null);
  const pctEl = useRef<HTMLSpanElement>(null);
  const acaoVolume = useRef<((d: number) => void) | null>(null);
  const [fase, setFase] = useState<Fase>('nada');
  // O estado muda (ativar → iniciar → desligar) sem desmontar a cena: a música
  // e o buraco continuam de onde estavam.
  const estadoRef = useRef(estado);
  useEffect(() => { estadoRef.current = estado; }, [estado]);

  useEffect(() => {
    const agora = relogio(ensaio);
    const el = {
      raiz: raiz.current!, campo: campo.current!, onda: ondaEl.current!, lente: lente.current!,
      canvas: canvas.current!, anel: anel.current!, clarao: clarao.current!, vinheta: vinheta.current!,
      acende: acende.current!, fundo: fundo.current!, trava: travaEl.current!,
      volume: volumeEl.current!, barra: barraEl.current!, pct: pctEl.current!, video: videoEl.current!,
    };

    // ── o vídeo dos créditos ───────────────────────────────────────────────
    // Baixado em FILA depois do «Ativar»: cada navegador sorteia um de
    // `LOTES` lotes e espera a vez dele (um lote a cada `VEZ_MS`), para a rede
    // da empresa não receber ~200 downloads de uma vez. Baixa o arquivo
    // inteiro (fica no cache: F5 não baixa de novo) e avisa o banco, que conta
    // para o placar do super_admin. No «Iniciar», quem não baixou ainda corre.
    // Toca mudo, preso na hora de todo mundo: se escorrega, acerta a
    // velocidade um pouco; se escorrega muito, pula para o ponto.
    const video = el.video;
    let videoPedido = false;
    let videoUrl: string | null = null;
    let ultimoSalto = -1e9;
    const cancelaVideo = new AbortController();
    const pedirVideo = () => {
      if (videoPedido) return;
      videoPedido = true;
      const tentar = async (n: number): Promise<void> => {
        try {
          const r = await fetch(VIDEO_URL, { signal: cancelaVideo.signal });
          if (!r.ok) throw new Error(String(r.status));
          videoUrl = URL.createObjectURL(await r.blob());
          video.src = videoUrl;
          video.load();
          void avisarVideoPronto();
        } catch {
          if (cancelaVideo.signal.aborted || n >= 4) {
            // Sem o arquivo inteiro: tenta tocar direto do servidor (e o desenho cobre).
            if (!cancelaVideo.signal.aborted && !video.src) { video.preload = 'auto'; video.src = VIDEO_URL; }
            return;
          }
          await new Promise((ok) => setTimeout(ok, 5000 + Math.random() * 10_000));
          return tentar(n + 1);
        }
      };
      void tentar(0);
    };
    const minhaVez = (() => {
      const ativou = estadoRef.current.ativadoEm ?? agora();
      return Math.max(0, ativou + Math.floor(Math.random() * LOTES) * VEZ_MS + Math.random() * 2000 - agora());
    })();
    const esperaVideo = window.setTimeout(pedirVideo, minhaVez);
    // Aquecer o decodificador: o primeiro play de um vídeo 1080p60 trava a
    // placa de vídeo uns 300 ms (D3D11VideoDecoder::Initialize). Feito 3 s
    // antes do drop, atrás da página, e parado no primeiro quadro: no drop
    // ele só continua.
    let aquecido = false;
    const aquecerVideo = () => {
      if (aquecido || !videoPedido || video.readyState < 2) return;
      aquecido = true;
      video.style.display = 'block';
      video.currentTime = 0;
      void video.play().then(() => { video.pause(); video.currentTime = 0; }).catch(() => { /* fica para o drop */ });
    };
    /** Mostra o vídeo no ponto `d` dos créditos; false = ainda não dá (usa o desenho). */
    const noVideo = (d: number, agoraMs: number): boolean => {
      if (!videoPedido || video.error || video.readyState < 2 || !Number.isFinite(video.duration)) return false;
      const pos = d - VIDEO_D0;
      const fim = video.duration - 0.06;
      if (pos >= fim) {
        if (!video.paused) video.pause();
        if (video.currentTime < fim - 0.5 && agoraMs - ultimoSalto > 1200) { ultimoSalto = agoraMs; video.currentTime = fim; }
        return true;
      }
      // Velocidade 1 sempre que dá: mexer nela a toda hora desencontra os
      // quadros da tela (o rolo dava trancos). Só corrige se escorregou.
      const dif = pos - video.currentTime;
      if (Math.abs(dif) > 0.6) {
        if (agoraMs - ultimoSalto > 1200) { ultimoSalto = agoraMs; video.currentTime = Math.max(0, pos); }
        video.playbackRate = 1;
      } else if (Math.abs(dif) > 0.15) video.playbackRate = dif > 0 ? 1.04 : 0.96;
      else if (Math.abs(dif) < 0.04) video.playbackRate = 1;
      if (video.paused) void video.play().catch(() => { /* mudo: o navegador deixa */ });
      return !video.seeking;
    };
    const som = criarSom();

    // O volume de cada um: setas ↑ ↓ (ou os botões do canto). O aviso aparece
    // sozinho em alguns momentos, como tutorial, e sempre que a pessoa mexe.
    let ultimoToque = -1e9;
    let mostrando = false;
    const pintarVolume = (v: number) => {
      el.barra.style.transform = `scaleX(${v.toFixed(2)})`;
      el.pct.textContent = v === 0 ? 'mudo' : `${Math.round(v * 100)}%`;
      el.volume.dataset.mudo = v === 0 ? '1' : '';
    };
    const ajustarVolume = (d: number) => {
      pintarVolume(som.ajustar(d));
      ultimoToque = performance.now();
      el.volume.dataset.toque = '';
      void el.volume.offsetWidth;
      el.volume.dataset.toque = d > 0 ? 'sobe' : 'desce';
    };
    acaoVolume.current = ajustarVolume;
    pintarVolume(som.preferencia());
    const creditos = criarCreditos(el.fundo);
    // A lista viva (foto atual, clones): cada PC pede num instante sorteado dos
    // primeiros 15 s (ou já, se a música já começou). Sem resposta, fica o retrato.
    let pediuLista = false;
    const pedirLista = () => {
      if (pediuLista) return;
      pediuLista = true;
      lerCreditos().then((d) => { const g = doBanco(d); if (g && vivo) creditos.definirGente(g); }).catch(() => { /* fica o retrato */ });
    };
    let vivo = true;
    const esperaLista = window.setTimeout(pedirLista, Math.random() * 15_000);
    const temLente = lenteSuportada();
    const filtros: Filtros | null = temLente ? montarFiltros('alta') : null;
    let disco: Disco | null = null;
    try { disco = criarDisco(el.canvas); } catch { disco = null; }
    if (!disco) el.raiz.dataset.semWebgl = '';
    const poeira = criarParticulas();
    const pontos = new Float32Array(MAX_PARTICULAS * FLOATS_PONTO);

    let fasePintada: Fase | null = null;
    let tDisco = 0;
    let ultimo = performance.now();
    let media = 1 / 60;
    let quadros = 0;
    let nivelLocal = 0;
    let taxaPoeira = 1;
    let id = 0;
    let ultimoDesenho = 0;
    let estourou = false;

    // ── o sistema, que vai ser sugado ──────────────────────────────────────
    let pagina: PecaDaPagina[] | null = null;
    const fundoAntes = { html: document.documentElement.style.background, body: document.body.style.background };
    const pegarPagina = (hx: number, hy: number): PecaDaPagina[] => {
      if (pagina) return pagina;
      pagina = [];
      for (const filho of Array.from(document.body.children)) {
        if (!(filho instanceof HTMLElement)) continue;
        if (/^(SCRIPT|STYLE|LINK|NOSCRIPT|TEMPLATE)$/.test(filho.tagName)) continue;
        if (filho.dataset.buracoNegro !== undefined) continue;
        const r = filho.getBoundingClientRect();
        const s = filho.style;
        pagina.push({
          el: filho, ox: hx - r.left, oy: hy - r.top, l: r.left, t: r.top, w: r.width, h: r.height,
          antes: { transform: s.transform, transformOrigin: s.transformOrigin, visibility: s.visibility, opacity: s.opacity, willChange: s.willChange },
        });
        s.transformOrigin = `${(hx - r.left).toFixed(1)}px ${(hy - r.top).toFixed(1)}px`;
        s.willChange = 'transform';
      }
      document.documentElement.style.background = '#000';
      document.body.style.background = '#000';
      // Aviso para quem mede a página (o chalé do Natal): as medidas agora
      // vêm giradas e encolhidas; não se reorganize por elas.
      document.documentElement.setAttribute('data-buraco-negro-suga', '');
      return pagina;
    };
    const devolverPagina = () => {
      if (!pagina) return;
      for (const p of pagina) Object.assign(p.el.style, p.antes);
      pagina = null;
      document.documentElement.removeAttribute('data-buraco-negro-suga');
      document.documentElement.removeAttribute('data-buraco-negro-escuro');
      document.documentElement.style.background = fundoAntes.html;
      document.body.style.background = fundoAntes.body;
    };
    /** A sucção, de 0 a 1: gira, encolhe e estica na direção do buraco. */
    const sugarPagina = (hx: number, hy: number, e: number) => {
      const pecas = pegarPagina(hx, hy);
      const estica = e * (1 - e);
      const s = Math.max(0.0001, 1 - e);
      const sx = s * (1 - 0.35 * estica), sy = s * (1 + 0.9 * estica);
      const giro = -150 * Math.pow(e, 1.3);
      const tr = `rotate(${giro.toFixed(2)}deg) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
      const op = (1 - suave(0.8, 1, e)).toFixed(3);
      for (const p of pecas) {
        p.el.style.transform = tr;
        p.el.style.opacity = op;
        // No fim da sucção a página já está transparente: some de vez antes
        // da pancada (o custo de esconder não cai junto com ela).
        p.el.style.visibility = e > 0.985 ? 'hidden' : '';
      }
    };
    const esconderPagina = () => {
      const pecas = pegarPagina(window.innerWidth / 2, window.innerHeight * Y_BURACO);
      for (const p of pecas) p.el.style.visibility = 'hidden';
    };

    const entrarNaFase = (f: Fase, off: number) => {
      fasePintada = f;
      el.raiz.dataset.fase = f;
      setFase(f);
      const escuro = noEscuro(f);
      if (!escuro && f !== 'suga') el.fundo.style.display = 'none';
      // Na sucção, céu e vídeo atrás da página (z −1); no escuro, na frente
      // de tudo (o fundo da página pintaria por cima deles).
      el.fundo.style.zIndex = escuro ? '2147483040' : '-1';
      el.video.style.zIndex = escuro ? '2147483041' : '-1';
      if (!escuro && f !== 'suga') { el.video.style.display = 'none'; if (!el.video.paused) el.video.pause(); }
      if (escuro) {
        esconderPagina();
        // A cortina preta do Portão (F5 no escuro) sai: a página já sumiu.
        document.documentElement.setAttribute('data-buraco-negro-escuro', '');
      } else document.documentElement.removeAttribute('data-buraco-negro-escuro');
      if (f !== 'suga' && !escuro) devolverPagina();
      if (f === 'acende' || f === 'nada') {
        poeira.limpar();
        el.vinheta.style.opacity = '0';
      }
      if (f === 'acende') {
        for (const filho of Array.from(el.acende.querySelectorAll<HTMLElement>('[data-anima]'))) {
          filho.style.animation = 'none';
          void filho.offsetWidth;
          filho.style.animation = '';
          filho.style.animationDelay = `-${Math.max(0, off).toFixed(2)}s`;
        }
      }
    };

    // Baixar a qualidade não pode custar nada (antes refazia os filtros da
    // lente e redesenhava o React: o tranco da troca era medido como lerdeza
    // e puxava a próxima queda). Agora: menos pixels no disco, menos poeira.
    const baixarQualidade = () => {
      if (nivelLocal >= 3) return;
      nivelLocal++;
      medida.nivel = nivelLocal;
      disco?.definirOrcamento(ORCAMENTO[nivelLocal]);
      if (nivelLocal >= 2) taxaPoeira = nivelLocal === 2 ? 0.8 : 0.55;
    };

    // A trava: do «Iniciar» até desligar, ninguém mexe no sistema por trás
    // (nem clica, nem digita, nem rola, nem troca de aba do sistema).
    // Recarregar (F5) continua valendo: a cena sobrevive a ele. O botão de
    // desligar do super_admin e o painel do ensaio passam.
    let travado = false;
    let hashTravado = '';
    const passa = (e: Event) =>
      (e.target as Element | null)?.closest?.('#buraco-negro-painel, #buraco-negro-controle, #buraco-negro-volume') != null;
    const segura = (e: Event) => {
      if (e instanceof KeyboardEvent && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        if (e.type === 'keydown') ajustarVolume(e.key === 'ArrowUp' ? PASSO_VOLUME : -PASSO_VOLUME);
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (passa(e)) return;
      if (e instanceof KeyboardEvent && (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r'))) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const voltaHash = () => { if (travado && window.location.hash !== hashTravado) window.location.hash = hashTravado; };
    const EVENTOS = ['keydown', 'keyup', 'keypress', 'wheel', 'touchmove', 'contextmenu', 'mousedown', 'pointerdown', 'click', 'dblclick', 'auxclick'] as const;
    const travar = (sim: boolean) => {
      if (sim === travado) return;
      travado = sim;
      el.trava.style.display = sim ? 'block' : 'none';
      for (const ev of EVENTOS) {
        if (sim) window.addEventListener(ev, segura, { capture: true, passive: false });
        else window.removeEventListener(ev, segura, { capture: true });
      }
      if (sim) {
        hashTravado = window.location.hash;
        window.addEventListener('hashchange', voltaHash);
        (document.activeElement as HTMLElement | null)?.blur?.();
      } else window.removeEventListener('hashchange', voltaHash);
    };

    /** Um círculo centrado no buraco. */
    const circulo = (e: HTMLElement, x: number, y: number, raio: number, visivel: boolean) => {
      e.style.display = visivel ? 'block' : 'none';
      if (!visivel) return;
      // Tudo no pixel físico da tela: com o Windows em 125% (ou zoom), meio
      // pixel de sobra faz o navegador reamostrar o fundo filtrado, e o texto
      // atrás do buraco saía borrado/pixelado.
      const dpr = window.devicePixelRatio || 1;
      const px = (v: number) => `${(Math.round(v * dpr) / dpr).toFixed(4)}px`;
      const L = Math.round(raio * 2 * dpr) / dpr;
      e.style.width = px(L);
      e.style.height = px(L);
      e.style.transform = `translate3d(${px(x - L / 2)},${px(y - L / 2)},0)`;
    };

    /**
     * Círculo que só muda de tamanho por `transform: scale` (a placa compõe,
     * ninguém repinta). O anel e o clarão têm blur e gradiente: mudar a
     * largura deles a cada quadro repintava a tela toda no drop e na pancada.
     */
    const circuloEscalado = (e: HTMLElement, x: number, y: number, raio: number, base: number) => {
      e.style.display = 'block';
      const L = `${Math.round(base * 2)}px`;
      if (e.style.width !== L) { e.style.width = L; e.style.height = L; }
      const b = Math.round(base);
      e.style.transform = `translate3d(${(x - b).toFixed(1)}px,${(y - b).toFixed(1)}px,0) scale(${(raio / b).toFixed(4)})`;
    };

    const passo = (pnow: number) => {
      const ms = agora();
      const m = momento(ms, estadoRef.current);
      // Parado (pode ficar minutos) e o cartão final sozinho: ~25 quadros por segundo bastam.
      const calmo = m.fase === 'parado' || (m.fase === 'cartao' && m.d > CREDITOS_S + 8);
      if (calmo && fasePintada === m.fase && pnow - ultimoDesenho < 38) return;
      ultimoDesenho = pnow;
      const dt = Math.min(0.1, (pnow - ultimo) / 1000);
      const dtBruto = (pnow - ultimo) / 1000;
      ultimo = pnow;
      if (dtBruto < 0.25 && !calmo) {
        media = media * 0.94 + dtBruto * 0.06;
        medida.fps = 1 / media;
        // O aquecimento do vídeo, a sucção e a pancada pesam por poucos
        // segundos e é o momento mais à vista: lá não se mede (nem se troca nada). Depois, se o PC
        // continua lento, aí sim desce.
        const passagem = m.t >= SUGA_T - 3.5 && m.t < ENGOLE_T + 5;
        if (passagem) { quadros = 0; media = 1 / 60; }
        else if (++quadros > 90 && media > 0.026) { baixarQualidade(); quadros = 0; media = 1 / 60; }
      }

      if (m.fase !== fasePintada) entrarNaFase(m.fase, m.off);
      som.atualizar(m);
      if (m.t >= 0) { som.carregarJa(); pedirLista(); pedirVideo(); }
      travar(trava(m.fase));

      // O aviso do volume: tutorial em alguns momentos e logo depois de mexer.
      const comMusica = m.t >= 0 && (m.fase !== 'cartao' || m.d < CREDITOS_S + 3) && trava(m.fase);
      const tutorial = (m.t > 4 && m.t < 12) || (m.d > 10 && m.d < 18) || (m.d > 62 && m.d < 70) || (m.d > 110 && m.d < 118);
      const mostrar = comMusica && (tutorial || pnow - ultimoToque < 2600);
      if (mostrar !== mostrando) {
        mostrando = mostrar;
        el.volume.dataset.mostra = mostrar ? '1' : '';
      }
      if (m.fase === 'acende' || m.fase === 'nada') return;

      const escuro = noEscuro(m.fase);
      // O céu (e, do outro lado, os créditos).
      if (escuro || m.fase === 'suga') {
        // O céu desenhado é só reserva: com o vídeo tocando, nem aparece
        // (um canvas de tela inteira a menos para a placa compor).
        const doVideo = noVideo(m.d, pnow);
        const mostraVideo = doVideo ? 'block' : 'none';
        const mostraFundo = doVideo ? 'none' : 'block';
        if (el.video.style.display !== mostraVideo) el.video.style.display = mostraVideo;
        if (el.fundo.style.display !== mostraFundo) el.fundo.style.display = mostraFundo;
        if (!doVideo) creditos.desenhar(m.d);
      }

      const vw = window.innerWidth, vh = window.innerHeight;
      const g = geometria(m, vw, vh);
      const { x, y, rs } = g;
      const longe = Math.max(Math.hypot(x, y), Math.hypot(vw - x, y), Math.hypot(x, vh - y), Math.hypot(vw - x, vh - y));
      const e = m.fase === 'suga' ? sucao(m.t) : 0;
      // O que resta da sucção depois da pancada (desce em ~2 s) e a tempestade
      // de poeira da viagem: a passagem não corta de um quadro para o outro.
      const resta = escuro ? posPancada(m.d) : e;
      const tormenta = escuro ? tempestade(m.d) : 0;
      if (m.fase === 'suga') sugarPagina(x, y, e);
      // 1,5 s antes do drop a página já vira camada da placa de vídeo
      // (`will-change`): o custo de preparar fica fora do momento que se vê.
      else if (m.fase === 'musica' && m.t > SUGA_T - 1.5) pegarPagina(x, y);
      if (m.fase === 'musica' && m.t > SUGA_T - 3) aquecerVideo();

      if (filtros) {
        // O campo: a luz em volta entortada; o redemoinho «respira» devagar.
        const respira = 1 + 0.12 * Math.sin((ms / 1000) * 0.9);
        // Versão leve (PCs fracos, 18/12): o campo é pequeno e some no
        // escuro (por cima do vídeo dos créditos ele custava caro).
        const rCampo = Math.min(m.fase === 'suga' ? rs * (8 + 6 * e) : rs * (nivelLocal >= 2 ? 6 : 8), longe * 1.02);
        circulo(el.campo, x, y, rCampo, !escuro && g.puxar + g.girar > 0.0005 && rs > 1);
        filtros.campo(g.puxar, g.girar * respira, rCampo);

        // O anel de luz quando o buraco nasce, no drop e na pancada (a
        // distorção da onda, um filtro na tela inteira, saiu na versão leve).
        let idade = -1;
        if (m.fase === 'surge') idade = (m.a - 0.25) / 1.5;
        else if (m.fase === 'suga' && m.t < SUGA_T + 1.4) idade = (m.t - SUGA_T) / 1.4;
        else if (m.t >= ENGOLE_T && m.t < ENGOLE_T + 1.6) idade = (m.t - ENGOLE_T) / 1.6;
        el.onda.style.display = 'none';
        if (idade >= 0 && idade < 1) {
          const anelR = rs * 1.3 + idade * (longe * 1.05 - rs * 1.3);
          circuloEscalado(el.anel, x, y, anelR, longe * 0.55);
          el.anel.style.opacity = (Math.pow(1 - idade, 2) * 0.55).toFixed(3);
        } else el.anel.style.display = 'none';

        const rLente = rs * LENTE_K;
        circulo(el.lente, x, y, rLente, rs > 1);
        filtros.lente(rLente);
      }

      // A vinheta: o mundo escurece em volta enquanto a música sobe e na sucção.
      const vin = m.fase === 'musica' ? 0.22 * Math.pow(limitar(m.t / SUGA_T), 2) : m.fase === 'suga' ? 0.22 + 0.6 * e : 0.82 * resta;
      el.vinheta.style.opacity = vin.toFixed(3);

      // O clarão da pancada: um anel de luz que se abre quando o buraco engole.
      const kc = (m.t - (ENGOLE_T - 0.2)) / 1.3;
      if (m.t >= 0 && kc > 0 && kc < 1) {
        circuloEscalado(el.clarao, x, y, rs * (1.05 + 2.4 * kc) + 30, rs * 2.4 + 30);
        el.clarao.style.opacity = (Math.sin(Math.min(1, kc * 1.15) * Math.PI) * 0.95).toFixed(3);
      } else el.clarao.style.display = 'none';

      // Poeira e o buraco.
      tDisco += dt * (1 + (m.fase === 'musica' ? 0.6 * limitar(m.t / SUGA_T) : 0) + 2.5 * resta + (escuro ? 1.2 * (1 - suave(-1.2, 1.5, m.d)) : 0));
      // A poeira: sobe com a sucção, vira tempestade na viagem (nasce longe e
      // cai em espiral, puxada com mais força) e acalma antes do título.
      const taxa = (m.fase === 'suga' ? 30 + 100 * e : m.fase === 'musica' ? 8 + 14 * limitar(m.t / SUGA_T) : escuro ? 10 + 150 * tormenta : m.fase === 'surge' ? 4 : 7) * taxaPoeira;
      const agito = Math.max(e, tormenta);
      poeira.passo(dt, x, y, rs, rs > 1 ? taxa : 0, 1 + 1.6 * agito, 7 + 24 * Math.max(e * 0.6, tormenta));
      // A pancada: um anel de poeira solto de uma vez em volta do buraco.
      if (m.t >= ENGOLE_T && m.t < ENGOLE_T + 0.25 && !estourou) {
        estourou = true;
        const n = Math.round(110 * taxaPoeira);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
          const rr = rs * (2.2 + Math.random() * 9);
          poeira.soprar(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6, 1, x, y, rs);
        }
      }
      if (m.t < ENGOLE_T) estourou = false;
      if (m.fase === 'suga' && pagina) {
        // Pedaços do sistema arrancados pela borda enquanto ele encolhe.
        const s = 1 - e;
        const n = Math.ceil((1 + 3 * e) * taxaPoeira);
        for (let i = 0; i < n; i++) {
          const px = x + (Math.random() * vw - x) * s;
          const py = y + (Math.random() * vh - y) * s;
          poeira.soprar(px, py, 1, x, y, rs);
        }
      }
      if (disco) {
        const n = poeira.escrever(pontos);
        disco.desenhar({
          x, y, rs, t: tDisco, calor: g.calor, bolsao: escuro ? 0 : 0.9 * (1 - e),
          apaga: 0, pontos, nPontos: n,
        });
      } else {
        el.canvas.style.setProperty('--bn-x', `${x}px`);
        el.canvas.style.setProperty('--bn-y', `${y}px`);
        el.canvas.style.setProperty('--bn-r', `${rs}px`);
      }
    };

    const quadro = () => {
      id = requestAnimationFrame(quadro);
      const pnow = performance.now();
      try { passo(pnow); } finally {
        medida.ms = medida.ms * 0.95 + (performance.now() - pnow) * 0.05;
      }
    };
    id = requestAnimationFrame(quadro);

    return () => {
      vivo = false;
      window.clearTimeout(esperaLista);
      window.clearTimeout(esperaVideo);
      cancelaVideo.abort();
      video.pause();
      video.removeAttribute('src');
      video.load();
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      acaoVolume.current = null;
      cancelAnimationFrame(id);
      som.parar();
      travar(false);
      devolverPagina();
      creditos.destruir();
      disco?.destruir();
      filtros?.desmontar();
    };
  }, [ensaio]);

  const ligado = fase !== 'nada' && fase !== 'acende' && fase !== 'some';
  return createPortal(
    <>
      <canvas ref={fundo} className="bn-fundo" data-buraco-negro="" data-nao-pausa="" data-anima-sempre="" aria-hidden />
      <video ref={videoEl} className="bn-video" muted playsInline preload="none" data-buraco-negro="" data-nao-pausa="" data-anima-sempre="" aria-hidden />
      <div className="bn-baixo" data-buraco-negro="" data-nao-pausa="" data-anima-sempre="">
        <div ref={vinheta} className="bn-vinheta" />
      </div>
      <div ref={raiz} className="bn-raiz" data-buraco-negro="" data-nao-pausa="" data-anima-sempre="" aria-hidden>
        <div ref={campo} className="bn-circulo" style={{ backdropFilter: `url(#${ID_CAMPO})`, WebkitBackdropFilter: `url(#${ID_CAMPO})` }} />
        <div ref={ondaEl} className="bn-circulo" style={{ backdropFilter: `url(#${ID_ONDA})`, WebkitBackdropFilter: `url(#${ID_ONDA})` }} />
        <div ref={lente} className="bn-circulo" style={{ backdropFilter: `url(#${ID_FILTRO})`, WebkitBackdropFilter: `url(#${ID_FILTRO})` }} />
        <canvas ref={canvas} className="bn-canvas" />
        <div ref={anel} className="bn-anel" />
        <div ref={clarao} className="bn-clarao" />
        <div ref={acende} className="bn-acende">
          <div className="bn-escuro" data-anima="" />
          <div className="bn-luz" data-anima="" />
          <div className="bn-cortina bn-cima" data-anima="" />
          <div className="bn-cortina bn-baixo-c" data-anima="" />
          <div className="bn-linha" data-anima="" />
        </div>
      </div>
      <div className="bn-topo" data-buraco-negro="" data-nao-pausa="" data-anima-sempre="">
        <div ref={travaEl} className="bn-trava" />
        <div ref={volumeEl} id="buraco-negro-volume" className="bn-volume" data-mostra="">
          <div className="bn-volume-teclas">
            <button type="button" aria-label="Aumentar o volume da música" onClick={() => acaoVolume.current?.(PASSO_VOLUME)}>
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden><path d="M12 6l7 9H5z" fill="currentColor" /></svg>
            </button>
            <button type="button" aria-label="Diminuir o volume da música" onClick={() => acaoVolume.current?.(-PASSO_VOLUME)}>
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden><path d="M12 18l7-9H5z" fill="currentColor" /></svg>
            </button>
          </div>
          <div className="bn-volume-corpo">
            <span className="bn-volume-titulo">volume da música</span>
            <span className="bn-volume-dica">setas <kbd>↑</kbd> <kbd>↓</kbd> do teclado</span>
            <span className="bn-volume-linha">
              <span className="bn-volume-barra"><i ref={barraEl} /></span>
              <span ref={pctEl} className="bn-volume-pct">100%</span>
            </span>
          </div>
        </div>
        {controla && ligado && <BotaoDesligar />}
      </div>
      {ensaio && <PainelEnsaio estado={estado} />}
    </>,
    document.body,
  );
}

/** O botão do super_admin, no cantinho: desliga para todo mundo (com confirmação). */
function BotaoDesligar() {
  const [confirma, setConfirma] = useState(false);
  const [indo, setIndo] = useState(false);
  useEffect(() => {
    if (!confirma) return;
    const t = window.setTimeout(() => setConfirma(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirma]);
  const clicar = () => {
    if (!confirma) { setConfirma(true); return; }
    setIndo(true);
    comandar('desligar').catch(() => { /* o painel de Configurações mostra o erro */ }).finally(() => { setIndo(false); setConfirma(false); });
  };
  return (
    <button
      id="buraco-negro-controle"
      type="button"
      className="bn-desligar"
      data-confirma={confirma ? '' : undefined}
      onClick={clicar}
      disabled={indo}
      title="Desliga o buraco negro para todo mundo"
    >
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
        <path d="M12 3v8M6.3 6.8a8 8 0 1 0 11.4 0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span>{indo ? 'desligando…' : confirma ? 'desligar para todos?' : 'desligar'}</span>
    </button>
  );
}

function PainelEnsaio({ estado }: { estado: Estado }) {
  const [, setTique] = useState(0);
  const [aberto, setAberto] = useState(true);
  useEffect(() => {
    const t = window.setInterval(() => setTique((n) => n + 1), 250);
    return () => window.clearInterval(t);
  }, []);
  const m = momento(Date.now(), estado);
  const texto = m.fase === 'nada' || m.fase === 'acende' || m.fase === 'some' ? 'desligado' : m.t >= 0 ? `iniciado há ${formatar(m.t)}` : `ativado há ${formatar(m.a)}`;
  /** Liga já iniciado, `s` segundos atrás. */
  const pular = (s: number) => {
    const agora = Date.now();
    definirEnsaio({ ativadoEm: agora - (s + 10) * 1000, iniciadoEm: agora - s * 1000, desligadoEm: null });
  };
  return (
    <div id="buraco-negro-painel" className="bn-painel" data-buraco-negro="">
      <button type="button" className="bn-painel-titulo" onClick={() => setAberto((a) => !a)}>
        Ensaio · {texto} · {m.fase} · {Math.round(medida.fps)} fps · {medida.ms.toFixed(1)} ms{medida.nivel > 0 ? ` · qualidade −${medida.nivel}` : ''}
      </button>
      {aberto && (
        <div className="bn-painel-botoes">
          <button type="button" onClick={() => void comandar('ativar')}>ativar</button>
          <button type="button" onClick={() => void comandar('iniciar')}>iniciar</button>
          <button type="button" onClick={() => void comandar('desligar')}>desligar</button>
          <button type="button" onClick={() => pular(SUGA_T - 4)}>drop −4 s</button>
          <button type="button" onClick={() => pular(CREDITOS_T - 2)}>créditos</button>
          <button type="button" onClick={() => pular(CREDITOS_T + 60)}>rolo +1:00</button>
          <button type="button" onClick={() => pular(CREDITOS_T + 125)}>cartão</button>
          <button type="button" onClick={() => definirEnsaio(null)}>sair do ensaio</button>
        </div>
      )}
    </div>
  );
}
