/**
 * PlayerRetrospectiva — o vídeo da Retrospectiva 2026 na tela (15/12/2026;
 * minimizar e carregar antes, 18/12/2026).
 *
 * Duas formas, com o MESMO `<video>` (trocar de uma para a outra não para nem
 * recomeça):
 *   - GRANDE: cobre o Gestão (e pede a tela cheia no clique em «Assistir»);
 *   - MINI: um quadro no canto, como o do YouTube, que a pessoa arrasta para
 *     onde quiser e usa o Gestão normalmente.
 *
 * Antes do fim não dá para FECHAR, só minimizar (pedido do Kauan). Quem já
 * assistiu até o fim fecha (`podeFechar`). No fim abre o texto livre «o que você
 * quer ver em 2027?», e daí em diante também fecha.
 *
 * O vídeo vem de `montar` (`cargaDoVideo.ts`): um `blob:` com o arquivo que já
 * está no computador. Enquanto o grande cobre a tela, o Gestão atrás fica sem
 * desenhar (`retro-cheia`), para o computador fraco só cuidar do vídeo.
 *
 * Teclado (só no grande): espaço pausa, ← e → voltam/avançam 5 s, M tira o som,
 * F tela cheia, Esc minimiza.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Expand, Loader2, Maximize2, Minimize2, Pause, Play, RotateCcw, Shrink, Volume2, VolumeX, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { abaixarRadio } from '@/components/Natal/musica';
import { MAX_TEXTO } from './banco';
import './retrospectiva.css';

export const CAPA_DA_RETRO = '/retrospectiva/capa.jpg';

type Fase = 'capa' | 'video' | 'fim';
type Canto = { x: number; y: number };

/** Onde a pessoa parou: volta assim depois de um F5. */
export interface EstadoDoPlayer { t: number; mini: boolean; canto: Canto | null }

export interface PropsDoPlayer {
  nome: string;
  /** Devolve o endereço do vídeo inteiro; `aoAndar` recebe de 0 a 1. */
  montar: (aoAndar: (fracao: number) => void) => Promise<string>;
  /** O vídeo já está neste computador: monta ao abrir, sem esperar o clique. */
  jaCarregado: boolean;
  podeFechar?: boolean;
  inicio?: EstadoDoPlayer | null;
  textoInicial?: string;
  jaRespondeu?: boolean;
  /** Abre direto na caixa de texto (quem já viu e não escreveu). */
  comecarNoFim?: boolean;
  /** Sem «Assistir de novo» (vídeo no player do Drive). */
  semRever?: boolean;
  onEstado?: (e: EstadoDoPlayer) => void;
  onComecar?: () => void;
  onAteOFim?: () => void;
  onEnviar: (texto: string) => Promise<void>;
  onFechar: () => void;
}

const tempo = (s: number) => {
  if (!Number.isFinite(s)) return '0:00';
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

const MARGEM = 8;
const dentroDaTela = (c: Canto, largura: number, altura: number): Canto => ({
  x: Math.max(MARGEM, Math.min(window.innerWidth - largura - MARGEM, c.x)),
  y: Math.max(MARGEM, Math.min(window.innerHeight - altura - MARGEM, c.y)),
});

export function PlayerRetrospectiva({
  nome, montar, jaCarregado, podeFechar = false, inicio = null, textoInicial = '', jaRespondeu = false, comecarNoFim = false, semRever = false,
  onEstado, onComecar, onAteOFim, onEnviar, onFechar,
}: PropsDoPlayer) {
  const raiz = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [fase, setFase] = useState<Fase>(comecarNoFim ? 'fim' : 'capa');
  const [mini, setMini] = useState(!comecarNoFim && (inicio?.mini ?? false));
  const [canto, setCanto] = useState<Canto | null>(inicio?.canto ?? null);
  const [url, setUrl] = useState<string | null>(null);
  const [andamento, setAndamento] = useState<number | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [tocando, setTocando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [mudo, setMudo] = useState(false);
  const [cheia, setCheia] = useState(false);
  const [atual, setAtual] = useState(inicio?.t ?? 0);
  const [total, setTotal] = useState(0);
  const [controles, setControles] = useState(true);
  const [texto, setTexto] = useState(textoInicial);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [viuAteOFim, setViuAteOFim] = useState(podeFechar);
  const comecou = useRef(false);
  const esconder = useRef(0);
  /** Clicou em «Assistir» com o vídeo ainda montando: toca assim que ficar pronto. */
  const querTocar = useRef(false);
  const fecha = viuAteOFim || podeFechar;

  // ── O vídeo ──
  const montando = useRef<Promise<string> | null>(null);
  const vivo = useRef(true);
  const montarAgora = useCallback(() => {
    if (montando.current) return;
    setFalhou(false);
    setAndamento(0);
    montando.current = montar(f => { if (vivo.current) setAndamento(f); });
    montando.current.then(
      u => { if (vivo.current) { setUrl(u); setAndamento(null); } else URL.revokeObjectURL(u); },
      () => { montando.current = null; if (vivo.current) { setAndamento(null); setFalhou(true); querTocar.current = false; } },
    );
  }, [montar]);
  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; };
  }, []);
  useEffect(() => { if (jaCarregado && !comecarNoFim) montarAgora(); }, [jaCarregado, comecarNoFim, montarAgora]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  // ── Guardar onde parou ──
  const estado = useRef<EstadoDoPlayer>({ t: inicio?.t ?? 0, mini, canto });
  const avisarEstado = useRef(onEstado);
  useEffect(() => { avisarEstado.current = onEstado; }, [onEstado]);
  const guardarEstado = useCallback((parte: Partial<EstadoDoPlayer>) => {
    estado.current = { ...estado.current, ...parte };
    avisarEstado.current?.(estado.current);
  }, []);

  const tocar = useCallback(() => {
    const v = video.current;
    if (!v) return;
    void v.play().catch(() => setTocando(false));
    if (!comecou.current) { comecou.current = true; onComecar?.(); }
  }, [onComecar]);

  // O endereço chegou: vai para onde parou e, se a pessoa já clicou, toca.
  useEffect(() => {
    if (!url || !querTocar.current) return;
    querTocar.current = false;
    setFase('video');
    tocar();
  }, [url, tocar]);

  // Com o vídeo tocando, a música do Natal fica muda (e volta quando ele para).
  useEffect(() => {
    if (!tocando) return;
    abaixarRadio(0);
    return () => abaixarRadio(1);
  }, [tocando]);

  // ── Grande: cobre tudo ──
  const grande = !mini;
  useEffect(() => {
    if (!grande) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.classList.add('retro-cheia');
    return () => {
      document.body.style.overflow = antes;
      document.documentElement.classList.remove('retro-cheia');
    };
  }, [grande]);

  // Controles somem sozinhos depois de 2,5 s parados.
  const mexeu = useCallback(() => {
    setControles(true);
    window.clearTimeout(esconder.current);
    esconder.current = window.setTimeout(() => setControles(false), 2500);
  }, []);
  useEffect(() => () => window.clearTimeout(esconder.current), []);

  useEffect(() => {
    const aoMudar = () => setCheia(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', aoMudar);
    return () => document.removeEventListener('fullscreenchange', aoMudar);
  }, []);

  const telaCheia = useCallback((ligar: boolean) => {
    if (ligar && !document.fullscreenElement) raiz.current?.requestFullscreen?.().catch(() => { /* navegador recusou: segue na janela */ });
    if (!ligar && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }, []);

  const mudarTamanho = useCallback((paraMini: boolean) => {
    if (paraMini) telaCheia(false);
    setMini(paraMini);
    guardarEstado({ mini: paraMini });
    mexeu();
  }, [guardarEstado, mexeu, telaCheia]);

  const fechar = useCallback(() => {
    video.current?.pause();
    telaCheia(false);
    onFechar();
  }, [onFechar, telaCheia]);

  const assistir = () => {
    setEnviado(false);
    if (grande) telaCheia(true);
    mexeu();
    if (!url) { querTocar.current = true; montarAgora(); return; }
    setFase('video');
    tocar();
  };
  const deNovo = () => {
    if (video.current) video.current.currentTime = 0;
    setAtual(0);
    guardarEstado({ t: 0 });
    setEnviado(false);
    setFase('capa');
    montarAgora();
  };

  const alternar = useCallback(() => {
    const v = video.current;
    if (!v || fase !== 'video') return;
    if (v.paused) tocar(); else v.pause();
    mexeu();
  }, [fase, mexeu, tocar]);

  const irPara = useCallback((s: number) => {
    const v = video.current;
    if (!v || !v.duration) return;
    v.currentTime = Math.max(0, Math.min(v.duration - 0.1, s));
    mexeu();
  }, [mexeu]);

  const acabou = () => {
    setTocando(false);
    setViuAteOFim(true);
    setFase('fim');
    telaCheia(false);
    guardarEstado({ t: 0 });
    onAteOFim?.();
  };

  // ── Teclado (só no grande, fora da caixa de texto) ──
  useEffect(() => {
    if (!grande) return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        if (document.fullscreenElement) return;
        if (fase === 'fim') fechar(); else mudarTamanho(true);
        return;
      }
      if (fase !== 'video') return;
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); alternar(); }
      else if (e.key === 'ArrowRight') irPara((video.current?.currentTime ?? 0) + 5);
      else if (e.key === 'ArrowLeft') irPara((video.current?.currentTime ?? 0) - 5);
      else if (e.key === 'm' || e.key === 'M') setMudo(m => !m);
      else if (e.key === 'f' || e.key === 'F') telaCheia(!document.fullscreenElement);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [grande, fase, alternar, irPara, fechar, mudarTamanho, telaCheia]);

  // ── Mini: arrastar ──
  // Ouvinte nativo: parar o `pointerdown` aqui impede que um clique no mini conte
  // como «clique fora» e feche a janela que a pessoa estiver usando.
  useEffect(() => {
    const el = raiz.current;
    if (!el || !mini) return;
    let solta: (() => void) | null = null;
    const desce = (e: PointerEvent) => {
      e.stopPropagation();
      if (e.button !== 0 || (e.target as HTMLElement).closest('button, [data-sem-arrasto]')) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      const move = (m: PointerEvent) => setCanto(dentroDaTela({ x: m.clientX - dx, y: m.clientY - dy }, r.width, r.height));
      const sobe = () => {
        solta?.();
        const f = el.getBoundingClientRect();
        guardarEstado({ canto: { x: f.left, y: f.top } });
      };
      solta = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', sobe);
        window.removeEventListener('pointercancel', sobe);
        solta = null;
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', sobe);
      window.addEventListener('pointercancel', sobe);
      e.preventDefault();
    };
    el.addEventListener('pointerdown', desce);
    return () => { el.removeEventListener('pointerdown', desce); solta?.(); };
  }, [mini, guardarEstado]);

  // A janela encolheu (ou o canto guardado era de outro monitor): volta para dentro.
  useLayoutEffect(() => {
    if (!mini) return;
    const ajustar = () => {
      const r = raiz.current?.getBoundingClientRect();
      if (r) setCanto(c => (c ? dentroDaTela(c, r.width, r.height) : c));
    };
    ajustar();
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
  }, [mini]);

  const enviar = async () => {
    const t = texto.trim();
    if (!t) { setErro('Escreva alguma coisa antes de enviar.'); return; }
    setEnviando(true); setErro(null);
    try { await onEnviar(t); setEnviado(true); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não deu para enviar agora. Tente de novo.'); }
    finally { setEnviando(false); }
  };

  const verControles = controles || !tocando;
  const continua = atual > 3 && fase === 'capa';
  const esperando = andamento !== null && !url;
  const rotuloAssistir = esperando ? `Preparando ${Math.round((andamento ?? 0) * 100)}%`
    : falhou ? 'Tentar de novo' : continua ? `Continuar de ${tempo(atual)}` : 'Assistir';

  const barra = (
    <div className="retro-barra" data-sem-arrasto onClick={e => {
      const r = e.currentTarget.getBoundingClientRect();
      irPara(((e.clientX - r.left) / r.width) * total);
    }}>
      <span style={{ width: `${total ? (atual / total) * 100 : 0}%` }} />
    </div>
  );
  const botaoSom = (
    <button type="button" onClick={() => setMudo(m => !m)} aria-label={mudo ? 'Ligar o som' : 'Tirar o som'} title={mudo ? 'Ligar o som' : 'Tirar o som'}>
      {mudo ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
    </button>
  );
  const botaoPausa = (
    <button type="button" onClick={alternar} aria-label={tocando ? 'Pausar' : 'Continuar'} title={tocando ? 'Pausar' : 'Continuar'}>
      {tocando ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
    </button>
  );

  return createPortal(
    <div
      ref={raiz}
      className={`retro-raiz ${mini ? 'retro-mini' : 'retro-grande'} ${grande && fase === 'video' && !verControles ? 'retro-sem-cursor' : ''} ${verControles ? 'retro-com-controles' : ''}`}
      style={mini && canto ? { left: canto.x, top: canto.y, right: 'auto', bottom: 'auto' } : undefined}
      onMouseMove={mexeu}
      {...(grande ? { role: 'dialog', 'aria-modal': true } : { role: 'region' })}
      aria-label="Retrospectiva 2026 do Gestão"
    >
      <video
        ref={video} className="retro-video" src={url ?? undefined} poster={CAPA_DA_RETRO} preload="auto" playsInline muted={mudo}
        style={{ visibility: fase === 'capa' && grande ? 'hidden' : 'visible' }}
        onClick={grande ? alternar : undefined}
        onPlay={() => setTocando(true)}
        onPause={e => { setTocando(false); guardarEstado({ t: e.currentTarget.currentTime }); }}
        onWaiting={() => setCarregando(true)} onPlaying={() => setCarregando(false)} onCanPlay={() => setCarregando(false)}
        onLoadedMetadata={e => {
          const v = e.currentTarget;
          setTotal(v.duration);
          if (estado.current.t > 3 && estado.current.t < v.duration - 2) v.currentTime = estado.current.t;
        }}
        onTimeUpdate={e => {
          const t = e.currentTarget.currentTime;
          setAtual(t);
          if (Math.abs(t - estado.current.t) >= 5) guardarEstado({ t });
        }}
        onEnded={acabou}
      />

      {/* ── Grande ── */}
      {grande && fase === 'capa' && (
        <div className="retro-capa">
          <div className="retro-capa-fundo" style={{ backgroundImage: `url(${CAPA_DA_RETRO})` }} />
          <div className="retro-capa-conteudo">
            <h1>Retrospectiva <b>2026</b></h1>
            <p>{nome ? `${nome}, o` : 'O'} ano do Gestão em uns 3 minutos: a caça às bruxas, o mural, as corridas e a Guerra, o tema do GTA VI, o Natal e a roda-gigante, e um agradecimento a quem fez tudo isso acontecer.</p>
            <button type="button" className="retro-assistir" onClick={assistir} disabled={esperando} autoFocus>
              <i>{esperando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5 fill-current" />}</i> {rotuloAssistir}
            </button>
            <small>{falhou ? 'O vídeo não carregou. Confira a internet e tente de novo.' : 'Com som · se estiver atendendo, minimize e veja depois'}</small>
          </div>
        </div>
      )}

      {grande && fase === 'video' && (
        <>
          {!tocando && !carregando && <div className="retro-pausa-aviso"><i><Play className="h-12 w-12 fill-current" /></i></div>}
          {carregando && <div className="retro-carregando"><Loader2 className="h-12 w-12 animate-spin" /></div>}
          <div className={`retro-controles ${verControles ? '' : 'escondido'}`}>
            {barra}
            <div className="retro-botoes">
              {botaoPausa}
              {botaoSom}
              <span>{tempo(atual)} / {tempo(total)}</span>
              <span className="retro-espaco" />
              <button type="button" onClick={() => telaCheia(!cheia)} aria-label={cheia ? 'Sair da tela cheia' : 'Tela cheia'} title={cheia ? 'Sair da tela cheia' : 'Tela cheia'}>
                {cheia ? <Shrink className="h-5 w-5" /> : <Expand className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </>
      )}

      {grande && fase !== 'fim' && (
        <div className={`retro-canto ${fase === 'video' && !verControles ? 'escondido' : ''}`}>
          <button type="button" className="retro-minimizar" onClick={() => mudarTamanho(true)}>
            <Minimize2 className="h-4 w-4" /> Minimizar
          </button>
          {fecha && <button type="button" className="retro-fechar" onClick={fechar} aria-label="Fechar" title="Fechar"><X className="h-5 w-5" /></button>}
        </div>
      )}

      {grande && fase === 'fim' && (
        <div className="retro-fim">
          {enviado ? (
            <div className="retro-cartao retro-enviado">
              <div className="retro-icone">💛</div>
              <h2>Recebido{nome ? `, ${nome}` : ''}!</h2>
              <p>A gente vai ler cada ideia com carinho. Boas férias e até 2027!</p>
              <div className="retro-rodape" style={{ justifyContent: 'center', marginTop: 22 }}>
                {!semRever && <button type="button" className="retro-link" onClick={deNovo}><RotateCcw className="mr-1 inline h-4 w-4" />Assistir de novo</button>}
                <Button onClick={fechar}>Voltar ao Gestão</Button>
              </div>
            </div>
          ) : (
            <div className="retro-cartao">
              <h2>E em <b>2027</b>, o que você quer ver no Gestão?</h2>
              <p>Temas, gincanas, brincadeiras, ferramentas, qualquer ideia. Escreva do seu jeito.</p>
              <textarea
                value={texto} maxLength={MAX_TEXTO} autoFocus
                placeholder="Ex.: um tema de Copa do Mundo, uma gincana entre setores…"
                onChange={e => { setTexto(e.target.value); setErro(null); }}
                onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void enviar(); }}
              />
              {erro && <p className="retro-erro">{erro}</p>}
              <div className="retro-rodape">
                <span className="retro-conta">{texto.length}/{MAX_TEXTO}</span>
                {!semRever && <button type="button" className="retro-link" onClick={deNovo}>Assistir de novo</button>}
                <button type="button" className="retro-link" onClick={fechar}>Agora não</button>
                <Button onClick={() => void enviar()} disabled={enviando || !texto.trim()}>
                  {enviando && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                  {jaRespondeu ? 'Atualizar' : 'Enviar'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Mini ── */}
      {mini && fase === 'fim' && (
        <div className="retro-mini-fim">
          <b>E em 2027, o que você quer ver no Gestão?</b>
          <div>
            <button type="button" className="retro-link" onClick={fechar}>Agora não</button>
            <Button size="sm" onClick={() => mudarTamanho(false)}>Escrever</Button>
          </div>
        </div>
      )}
      {mini && fase !== 'fim' && (
        <div className="retro-mini-controles">
          <div className="retro-mini-topo">
            <span>Retrospectiva 2026</span>
            <button type="button" onClick={() => mudarTamanho(false)} aria-label="Aumentar" title="Aumentar"><Maximize2 className="h-4 w-4" /></button>
            {fecha && <button type="button" onClick={fechar} aria-label="Fechar" title="Fechar"><X className="h-4 w-4" /></button>}
          </div>
          {fase === 'capa' ? (
            <button type="button" className="retro-mini-assistir" onClick={assistir} disabled={esperando}>
              {esperando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />} {rotuloAssistir}
            </button>
          ) : carregando ? <Loader2 className="retro-mini-gira h-7 w-7 animate-spin" /> : null}
          {fase === 'video' && (
            <div className="retro-mini-pe">
              <div className="retro-botoes">
                {botaoPausa}
                {botaoSom}
                <span>{tempo(atual)} / {tempo(total)}</span>
              </div>
              {barra}
            </div>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
