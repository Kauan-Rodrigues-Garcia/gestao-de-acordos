/**
 * AvisoRetrospectiva — a Retrospectiva 2026 chegando na tela de todo mundo
 * (15/12/2026; carregar antes e minimizar, 18/12/2026). Montado no `Layout`.
 *
 * Dois tempos, comandados em Configurações › Eventos e gincanas:
 *   1. CARREGAR: o vídeo desce aos poucos para este computador
 *      (`cargaDoVideo.ts`), sem nada na tela. O painel acompanha.
 *   2. LANÇADO (agora ou na hora marcada): para quem ainda não viu, abre na CAPA
 *      assim que o vídeo estiver guardado. Não fecha antes do fim, só minimiza;
 *      depois de um F5 volta minimizado, de onde parou. Visto até o fim, fica a
 *      PÍLULA no pé da tela até a pessoa escrever o que quer em 2027.
 *
 * Na hora do lançamento ninguém baixa nada: o computador já sabe o horário
 * (veio na última leitura) e abre pelo próprio relógio, acertado com o do banco.
 *
 * Com o banco: uma leitura ao entrar e depois a cada 2 min (5 com a aba
 * escondida ou depois de responder), com folga sorteada. Sem a migration: nada
 * aparece. Durante «Entrar como» não aparece nem grava nada.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { ehCelular } from '@/lib/mobile/preferencia';
import { comNovaTentativa } from '@/lib/sobDemanda';
import { getImpersonacaoAtiva } from '@/services/impersonacao.service';
import {
  faltaMigration, informarCarga, lerMinha, marcarVista, mensagemDoErro, primeiroNome, responder,
  type ErroDaCarga, type MinhaRetro, type RetroParaMim,
} from './banco';
import { carregarAosPoucos, FalhaDaCarga, intervaloMs, limparVideos, montarVideo } from './cargaDoVideo';
import { VIDEO_DO_DRIVE } from './drive';
import type { EstadoDoPlayer } from './PlayerRetrospectiva';

const baixarPlayer = comNovaTentativa(() => import('./PlayerRetrospectiva'));
const PlayerRetrospectiva = lazy(() => baixarPlayer().then(m => ({ default: m.PlayerRetrospectiva })));

const PlayerDrive = lazy(() => comNovaTentativa(() => import('./PlayerDrive'))().then(m => ({ default: m.PlayerDrive })));

const NO_AR_MS = 2 * 60_000;
const PARADO_MS = 5 * 60_000;
const FOLGA_MS = 30_000;
const RECENTE_MS = 60_000;
const ESPERA_JANELA_MS = 3_000;
/** A rede caiu no meio: o carregamento volta depois disso. */
const VOLTAR_A_CARREGAR_MS = 5 * 60_000;

const temJanelaAberta = () => !!document.querySelector('[role="dialog"][aria-modal="true"], [role="alertdialog"]');

const lerLocal = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const gravarLocal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
const chaveEstado = (eu: string, versao: string) => `retro2026:estado:${eu}:${versao}`;
/** Player do Drive: quando abriu pela primeira vez neste navegador (ms). */
const chaveDrive = (eu: string, versao: string) => `retro2026:drive:${eu}:${versao}`;
const chavePronto = (eu: string, versao: string) => `retro2026:pronto:${eu}:${versao}`;

function lerEstado(eu: string, versao: string): EstadoDoPlayer | null {
  try {
    const e = JSON.parse(lerLocal(chaveEstado(eu, versao)) ?? 'null') as EstadoDoPlayer | null;
    return e && typeof e.t === 'number' ? e : null;
  } catch { return null; }
}

interface Carga { prontas: number; erro: ErroDaCarga | null }

/**
 * Baixa o vídeo para este computador enquanto `minha` mandar, e conta ao painel
 * a cada quarto. O celular fica de fora (é o plano de dados da pessoa).
 */
function useCargaDoVideo(eu: string | null, minha: RetroParaMim | null, lancado: boolean, diferenca: { current: number }): Carga {
  const [carga, setCarga] = useState<Carga>({ prontas: 0, erro: null });
  const versao = minha?.video.versao ?? null;
  const assistiu = !!minha?.vista?.ate_o_fim;
  const atual = useRef({ minha, lancado });
  useEffect(() => { atual.current = { minha, lancado }; }, [minha, lancado]);

  useEffect(() => {
    setCarga({ prontas: 0, erro: null });
    const m = atual.current.minha;
    if (VIDEO_DO_DRIVE || !eu || !versao || !m || assistiu || ehCelular()) return;
    const { video } = m;
    const parar = new AbortController();
    let volta = 0;
    let ultimoQuarto = -1;
    const contar = (prontas: number, erro: ErroDaCarga | null) => {
      const pronto = prontas === video.partes;
      if (pronto && lerLocal(chavePronto(eu, versao))) return;
      informarCarga(versao, prontas, erro).then(
        () => { if (pronto) gravarLocal(chavePronto(eu, versao), '1'); },
        () => { /* a próxima parte conta de novo */ },
      );
    };
    const baixar = async () => {
      let prontas = 0;
      try {
        await limparVideos(versao);
        await carregarAosPoucos(video, {
          sinal: parar.signal,
          espera: faltam => intervaloMs({
            faltam, lancado: atual.current.lancado, agoraMs: Date.now() + diferenca.current,
            desdeMs: Date.parse(atual.current.minha?.carregar_desde ?? m.carregar_desde),
            janelaMin: atual.current.minha?.janela_min ?? m.janela_min,
          }),
          aoAndar: n => {
            prontas = n;
            setCarga({ prontas: n, erro: null });
            const quarto = Math.floor((n / video.partes) * 4);
            if (quarto !== ultimoQuarto) { ultimoQuarto = quarto; contar(n, null); }
          },
        });
        void baixarPlayer().catch(() => {});
      } catch (e) {
        if (parar.signal.aborted) return;
        const erro = e instanceof FalhaDaCarga ? e.motivo : 'rede';
        setCarga({ prontas, erro });
        contar(prontas, erro);
        if (erro === 'rede') volta = window.setTimeout(() => { ultimoQuarto = -1; void baixar(); }, VOLTAR_A_CARREGAR_MS);
      }
    };
    void baixar();
    return () => { parar.abort(); window.clearTimeout(volta); };
  }, [eu, versao, assistiu, diferenca]);

  return carga;
}

/** Estilo inline: o CSS da retrospectiva só baixa junto com o player. */
export function PilulaRetrospectiva({ rotulo, onAbrir }: { rotulo: string; onAbrir: () => void }) {
  return (
    <button type="button" className="print:hidden" onClick={onAbrir}
      style={{ position: 'fixed', left: '50%', bottom: 120, zIndex: 46, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 10,
        padding: '8px 18px 8px 8px', borderRadius: 999, background: '#0b0f1a', color: '#fff', border: '1px solid rgba(255,210,122,.55)',
        boxShadow: '0 10px 30px rgba(0,0,0,.35), 0 0 24px rgba(255,210,122,.25)', font: '700 15px/1 Inter, sans-serif', cursor: 'pointer' }}>
      <span style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: '50%', background: '#ffd27a', color: '#2b1400' }}>
        <Play className="h-4 w-4 fill-current" />
      </span>
      <span>Retrospectiva <b style={{ color: '#ffd27a' }}>2026</b></span>
      <span style={{ opacity: 0.7, fontWeight: 500 }}>· {rotulo}</span>
    </button>
  );
}

export function AvisoRetrospectiva() {
  const { perfil } = useAuth();
  const eu = perfil?.id && !getImpersonacaoAtiva() ? perfil.id : null;
  const [lida, setLida] = useState<MinhaRetro | null>(null);
  const [lancado, setLancado] = useState(false);
  const [aberto, setAberto] = useState(false);
  const semMigration = useRef(false);
  const ultimaLeitura = useRef(0);
  /** Relógio do banco menos o deste computador (ms). */
  const diferenca = useRef(0);
  const minha = lida?.para_mim ? lida : null;
  const assistiu = !!minha?.vista?.ate_o_fim;
  const respondeu = !!minha?.resposta;

  const carregar = useCallback(async (forcar = false) => {
    if (!eu || semMigration.current) return;
    if (!forcar && Date.now() - ultimaLeitura.current < RECENTE_MS) return;
    ultimaLeitura.current = Date.now();
    try {
      const m = await lerMinha();
      if (m?.para_mim) diferenca.current = Date.parse(m.agora) - Date.now();
      if (m && !m.ativo) void limparVideos();
      setLida(m);
    } catch (e) { if (faltaMigration(e)) semMigration.current = true; }
  }, [eu]);

  // ── Leituras ──
  useEffect(() => {
    setLida(null);
    setAberto(false);
    if (!eu) return;
    void carregar(true);
    let volta = 0;
    const visivel = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(volta);
      volta = window.setTimeout(() => { void carregar(); }, Math.random() * 20_000);
    };
    document.addEventListener('visibilitychange', visivel);
    return () => { window.clearTimeout(volta); document.removeEventListener('visibilitychange', visivel); };
  }, [eu, carregar]);
  // Efeito à parte: assim que a primeira leitura diz que há algo no ar, o ritmo já muda.
  const ritmo = minha && !respondeu ? NO_AR_MS : PARADO_MS;
  useEffect(() => {
    if (!eu) return;
    let timer = 0;
    const agendar = () => {
      const base = document.visibilityState === 'visible' ? ritmo : PARADO_MS;
      timer = window.setTimeout(() => { void carregar(); agendar(); }, base + Math.random() * FOLGA_MS);
    };
    agendar();
    return () => window.clearTimeout(timer);
  }, [eu, carregar, ritmo]);

  // ── A hora do lançamento, pelo relógio do banco ──
  const liberadoEm = minha?.liberado_em ?? null;
  useEffect(() => {
    setLancado(false);
    if (!liberadoEm) { setAberto(false); return; }
    const falta = Date.parse(liberadoEm) - (Date.now() + diferenca.current);
    if (falta <= 0) { setLancado(true); return; }
    const t = window.setTimeout(() => setLancado(true), Math.min(falta, 2 ** 31 - 1));
    return () => window.clearTimeout(t);
  }, [liberadoEm]);

  const carga = useCargaDoVideo(eu, minha, lancado, diferenca);
  const video = minha?.video ?? null;
  const versao = video?.versao ?? null;
  const pronto = !!video && carga.prontas === video.partes;

  // ── Abre sozinha para quem não viu até o fim, com o vídeo já neste computador ──
  // (Quem não conseguiu guardar também abre: o vídeo desce no clique em «Assistir».)
  const podeAbrir = lancado && !assistiu && (!!VIDEO_DO_DRIVE || pronto || carga.erro !== null);
  useEffect(() => {
    if (!eu || !versao || !podeAbrir || aberto) return;
    let t = 0;
    const tentar = () => {
      const livre = document.visibilityState === 'visible' && (!temJanelaAberta() || !!lerEstado(eu, versao));
      if (livre) setAberto(true); else t = window.setTimeout(tentar, ESPERA_JANELA_MS);
    };
    t = window.setTimeout(tentar, 1_500);
    return () => window.clearTimeout(t);
  }, [eu, versao, podeAbrir, aberto]);

  // Já tinha aberto neste navegador (F5, outra aba): volta minimizada, de onde parou.
  const [clicou, setClicou] = useState(false);
  const inicio = useMemo<EstadoDoPlayer | null>(() => {
    if (!aberto || !eu || !versao) return null;
    const e = lerEstado(eu, versao);
    return e ? { ...e, mini: !clicou } : null;
  }, [aberto, clicou, eu, versao]);

  const montar = useCallback(async (aoAndar: (f: number) => void) => {
    if (!video) throw new Error('sem vídeo');
    return montarVideo(video, aoAndar);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a cada leitura do banco `video` é outro objeto com o mesmo conteúdo
  }, [versao]);

  const doDrive = !!VIDEO_DO_DRIVE && aberto && !assistiu && !!eu && !!versao;
  const [abertoEm, setAbertoEm] = useState<{ ms: number; antes: boolean } | null>(null);
  useEffect(() => {
    if (!doDrive) { setAbertoEm(null); return; }
    const guardado = Number(lerLocal(chaveDrive(eu, versao)));
    const ms = guardado || Date.now();
    if (!guardado) gravarLocal(chaveDrive(eu, versao), String(ms));
    setAbertoEm({ ms, antes: !!guardado });
    void marcarVista(false).catch(() => {});
  }, [doDrive, eu, versao]);

  const viuAteOFim = () => {
    void marcarVista(true).catch(() => {});
    setLida(m => (m?.para_mim ? { ...m, vista: { vezes: m.vista?.vezes ?? 1, ate_o_fim: true } } : m));
  };

  if (!eu || !versao || !lancado) return null;
  if (!aberto) {
    if (respondeu) return null;
    const rotulo = assistiu ? 'conte o que quer em 2027'
      : VIDEO_DO_DRIVE || pronto || carga.erro || ehCelular() ? 'assistir' : `preparando ${Math.floor((carga.prontas / (video?.partes ?? 1)) * 100)}%`;
    return <PilulaRetrospectiva rotulo={rotulo} onAbrir={() => { setClicou(true); setAberto(true); }} />;
  }
  if (VIDEO_DO_DRIVE && !assistiu) {
    return abertoEm && (
      <Suspense fallback={null}>
        <PlayerDrive src={VIDEO_DO_DRIVE} comecaMini={abertoEm.antes && !clicou} abertoEm={abertoEm.ms} onAssisti={viuAteOFim} />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={null}>
      <PlayerRetrospectiva
        nome={primeiroNome(perfil?.nome)}
        montar={montar} jaCarregado={pronto} podeFechar={assistiu} inicio={inicio}
        textoInicial={minha?.resposta?.texto ?? ''} jaRespondeu={respondeu}
        comecarNoFim={assistiu && !respondeu}
        onEstado={e => gravarLocal(chaveEstado(eu, versao), JSON.stringify(e))}
        onComecar={() => { void marcarVista(false).catch(() => {}); }}
        onAteOFim={viuAteOFim} semRever={!!VIDEO_DO_DRIVE}
        onEnviar={async texto => {
          try { await responder(texto); }
          catch (e) { throw new Error(mensagemDoErro(e)); }
          setLida(m => (m?.para_mim ? { ...m, resposta: { texto, enviada_em: new Date().toISOString() } } : m));
        }}
        onFechar={() => { setAberto(false); void carregar(true); }}
      />
    </Suspense>
  );
}
