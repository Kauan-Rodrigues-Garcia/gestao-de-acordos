/**
 * A trilha: o tema principal de «Interestelar» (Hans Zimmer), arquivo trazido
 * pelo Cleber (18/12/2026), versão estendida.
 *
 * A faixa vem em ondas de ~2:24: órgão baixinho, cresce, explode num clímax
 * frenético que corta seco para o silêncio. O `public/buraco-negro/musica.mp3`
 * é o trecho de 5:36 a 8:56 dela (200 s, 3,2 MB), medido com o ebur128 do
 * ffmpeg (loudness a cada 0,1 s). No arquivo:
 *
 *    1,0   uma frase nova do órgão: a música entra aqui, no «Iniciar»
 *   30,0   o drop (a euforia): o sistema começa a ser sugado
 *   36,4   a pancada mais forte até ali: o sistema termina de ser engolido
 *   45,4   o corte seco para o silêncio: os créditos começam
 *  183,1   a pancada do 3º clímax: «Boas férias»
 *  189,4   o corte seco: os créditos acabaram; a faixa some e o cartão fica
 *
 * Volume: entra baixo e sobe até o cheio no drop; nos créditos fica um pouco
 * abaixo e volta ao cheio no clímax final.
 *
 * Todo mundo ouve o mesmo trecho: a posição vem da hora (a mesma do resto da
 * cena), e se a faixa escorregar mais de 0,35 s ela é reposicionada.
 *
 * Cada pessoa ajusta o volume dela (setas ↑ e ↓ ou os botões do canto, ver
 * `BuracoNegro.tsx`): uma preferência de 0 a 100% que multiplica o roteiro e
 * fica guardada neste navegador.
 *
 * O navegador só deixa tocar som depois de um clique na página. Quem já
 * mexeu no sistema hoje está liberado; quem recarregou começa a ouvir no
 * primeiro clique ou tecla, já no ponto certo.
 */
import { CREDITOS_S, CREDITOS_T, SUGA_T, suave, type Momento } from './tempo';

export const MUSICA_URL = '/buraco-negro/musica.mp3';
/** O segundo do arquivo que toca no «Iniciar». */
export const POS_INICIO = 1.0;
const VOLUME_INICIO = 0.22;
const VOLUME_CREDITOS = 0.82;
const SOME_S = 4.5;

/** Onde a faixa deve estar (s) e o volume (0 a 1). Puro, para o teste. */
export function roteiroDoSom(m: Momento): { pos: number; volume: number } | null {
  if (m.t < 0) return null;
  if (m.fase !== 'musica' && m.fase !== 'suga' && m.fase !== 'escuro' && m.fase !== 'creditos' && m.fase !== 'cartao') return null;
  const pos = POS_INICIO + m.t;
  if (m.t < CREDITOS_T) {
    const entra = suave(0, 2.5, m.t);
    const sobe = Math.pow(suave(0, SUGA_T, m.t), 1.4);
    return { pos, volume: entra * (VOLUME_INICIO + (1 - VOLUME_INICIO) * sobe) };
  }
  const d = m.d;
  if (d >= CREDITOS_S + SOME_S) return null;
  const volume = (1 + (VOLUME_CREDITOS - 1) * suave(2, 8, d) * (1 - suave(110, 130, d)))
    * (1 - suave(CREDITOS_S, CREDITOS_S + SOME_S, d));
  return { pos, volume };
}

const CHAVE_VOLUME = 'buracoNegro:volume';
/** De quanto em quanto cada toque nas setas mexe. */
export const PASSO_VOLUME = 0.1;

function lerPreferencia(): number {
  try {
    const v = Number(localStorage.getItem(CHAVE_VOLUME));
    return localStorage.getItem(CHAVE_VOLUME) !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
  } catch { return 1; }
}

export interface Som {
  /** Começa a baixar o arquivo agora (o «Iniciar» chegou). */
  carregarJa(): void;
  /** O volume da pessoa (0 a 1), e mudar (devolve o novo). */
  preferencia(): number;
  ajustar(delta: number): number;
  atualizar(m: Momento): void;
  parar(): void;
}

/**
 * `esperaMaxMs`: o buraco aparece minutos antes do «Iniciar»; cada PC baixa a
 * música num instante sorteado desse intervalo, e não os 460 no mesmo segundo.
 */
export function criarSom(esperaMaxMs = 20_000): Som {
  const audio = new Audio();
  audio.preload = 'none';
  let carregou = false;
  const carregar = () => {
    if (carregou) return;
    carregou = true;
    audio.preload = 'auto';
    audio.src = MUSICA_URL;
  };
  const espera = window.setTimeout(carregar, Math.random() * esperaMaxMs);
  let existe = true;
  let travado = false;
  let tocando = false;
  let ultimoAjuste = 0;
  let pref = lerPreferencia();
  let ultimoRoteiro = 0;
  audio.addEventListener('error', () => { existe = false; });

  const destravar = () => {
    window.removeEventListener('pointerdown', destravar, true);
    window.removeEventListener('keydown', destravar, true);
    if (!travado) return;
    travado = false;
    // Dentro do próprio clique: é aqui que o navegador libera o som.
    tocando = true;
    audio.play().catch(() => { tocando = false; });
  };

  const tocar = () => {
    if (tocando || travado) return;
    tocando = true;
    audio.play().catch(() => {
      // Sem clique ainda nesta página: espera o primeiro.
      tocando = false;
      travado = true;
      window.addEventListener('pointerdown', destravar, true);
      window.addEventListener('keydown', destravar, true);
    });
  };

  const pausar = () => { if (tocando) { audio.pause(); tocando = false; } };

  return {
    carregarJa: carregar,
    preferencia: () => pref,
    ajustar(delta) {
      pref = Math.round(Math.min(1, Math.max(0, pref + delta)) * 10) / 10;
      try { localStorage.setItem(CHAVE_VOLUME, String(pref)); } catch { /* fica só nesta aba */ }
      audio.volume = Math.min(1, Math.max(0, ultimoRoteiro * pref));
      return pref;
    },
    atualizar(m) {
      if (!existe) return;
      const r = roteiroDoSom(m);
      if (!r) { pausar(); return; }
      carregar();
      if (Number.isFinite(audio.duration) && r.pos >= audio.duration) { pausar(); return; }
      ultimoRoteiro = r.volume;
      audio.volume = Math.min(1, Math.max(0, r.volume * pref));
      const agora = performance.now();
      if (audio.readyState >= 1 && Math.abs(audio.currentTime - r.pos) > 0.35 && agora - ultimoAjuste > 1500) {
        ultimoAjuste = agora;
        try { audio.currentTime = r.pos; } catch { /* ainda carregando */ }
      }
      tocar();
    },
    parar() {
      window.clearTimeout(espera);
      travado = false;
      destravar();
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    },
  };
}
