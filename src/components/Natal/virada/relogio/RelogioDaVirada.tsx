/**
 * O relógio da virada (Cleber, 02/12/2026): clicar no «2027» do menu abre o
 * número no meio da tela, grande, em 3D dourado, dentro de um mostrador de
 * relógio (o ponteiro de luz anda um passo a cada tique), com a contagem para
 * a meia-noite embaixo e o tique-taque pesado de um relógio grande. Inspiração: a contagem ao vivo que a Marvel fez para um filme — a
 * ideia (a tela escura, o relógio batendo), não o desenho nem o som de lá:
 * o som é sintetizado aqui (`som.ts`).
 *
 * Só existe para quem clica: nada toca nem anima com a tela fechada. O som
 * tem botão de mudo (guardado no navegador). Fecha no X, no Esc ou clicando
 * fora do número.
 *
 * O «2027» sai do lugar dele no menu e cresce até o meio (e volta para lá ao
 * fechar): a posição do botão chega em `medirOrigem`.
 *
 * Leveza (PCs fracos): tudo é desenho parado que só gira/acende (transform e
 * opacity). A fumaça em canvas saiu em 02/12/2026 — era 40% do custo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX, X } from 'lucide-react';
import { MEIA_NOITE_2027 } from '../fase';
import { ateOProximoSegundo, doisDigitos, partesAte } from './tempo';
import { somDeAbrir, somDoSino, somDoTique } from './som';
import './relogio.css';

const CHAVE_MUDO = 'virada:relogio:mudo';
/**
 * As brasas subindo (CSS puro: só transform/opacity). Posição,
 * tempo e atraso fixos, sorteados uma vez — iguais em todo render.
 */
const BRASAS = Array.from({ length: 16 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin((i + 1) * 12.9898 * n) * 43758.5453; return x - Math.floor(x); };
  return { x: 8 + r(1) * 84, dur: 5 + r(2) * 5, atraso: -r(3) * 10, deriva: (r(4) - 0.5) * 80, tam: 2 + r(5) * 3 };
});
/** As 60 marcações do mostrador (as de 5 em 5 maiores), desenhadas uma vez. */
const MARCAS = Array.from({ length: 60 }, (_, i) => {
  const a = (i * 6 * Math.PI) / 180;
  const grande = i % 5 === 0;
  const r1 = grande ? 86.5 : 89.5;
  const r2 = 93;
  return {
    grande,
    x1: +(Math.sin(a) * r1).toFixed(2), y1: +(-Math.cos(a) * r1).toFixed(2),
    x2: +(Math.sin(a) * r2).toFixed(2), y2: +(-Math.cos(a) * r2).toFixed(2),
  };
});
const ABRIR_MS = 1150;
const FECHAR_MS = 620;

function lerMudo(): boolean {
  try { return localStorage.getItem(CHAVE_MUDO) === '1'; } catch { return false; }
}

interface Props {
  aoFechar: () => void;
  /** Onde está o «2027» do menu agora (para sair dele e voltar para ele). */
  medirOrigem?: () => DOMRect | null;
  leve?: boolean;
  /** Só para o laboratório: outra meia-noite. */
  alvo?: number;
}

export function RelogioDaVirada({ aoFechar, medirOrigem, leve = false, alvo = MEIA_NOITE_2027 }: Props) {
  const [agora, setAgora] = useState(() => Date.now());
  const [mudo, setMudo] = useState(lerMudo);
  const [fechando, setFechando] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const voo = useRef<HTMLDivElement>(null);
  const inclina = useRef<HTMLDivElement>(null);
  const [onda, setOnda] = useState(0);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const mudoRef = useRef(mudo);
  mudoRef.current = mudo;
  const mouse = useRef({ x: 0, y: 0, quadro: 0 });

  const partes = partesAte(agora, alvo);
  // O ponteiro varre o mostrador sem parar (como relógio de luxo): uma volta
  // por minuto, em CSS puro, começando no ponto certo — no alto quando o
  // segundo vira 00. O tique aparece como um pulso de luz na bolinha.
  // (O passo de 6° a cada segundo foi recusado pelo Cleber, 02/12: «tá ruim».)
  const restante = partes.virou ? 0 : Math.ceil((alvo - agora) / 1000);
  const atrasoDoPonteiro = useMemo(() => {
    const angulo = ((-((alvo - Date.now()) / 1000) * 6) % 360 + 360) % 360;
    return -(angulo / 6);
  }, [alvo]);

  /** O deslocamento do número no meio da tela até o «2027» do menu. */
  const caminhoAteOMenu = useCallback((): Keyframe | null => {
    const origem = medirOrigem?.();
    const el = voo.current;
    if (!origem || !el || origem.width === 0) return null;
    const alvoRet = el.querySelector('.rv-frente')?.getBoundingClientRect();
    if (!alvoRet || alvoRet.height === 0) return null;
    const dx = (origem.left + origem.width / 2) - (alvoRet.left + alvoRet.width / 2);
    const dy = (origem.top + origem.height / 2) - (alvoRet.top + alvoRet.height / 2);
    const s = Math.max(0.04, origem.height / alvoRet.height);
    return { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.85 };
  }, [medirOrigem]);

  // Abrir: o número voa do menu até o meio, a onda de luz, o sopro grave.
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    botaoFechar.current?.focus({ preventScroll: true });
    const de = caminhoAteOMenu();
    if (voo.current) {
      voo.current.animate(
        [de ?? { transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: ABRIR_MS, easing: 'cubic-bezier(.17,.84,.24,1)', fill: 'backwards' },
      );
    }
    if (!mudoRef.current) somDeAbrir();
    const rajada = window.setTimeout(() => setOnda(n => n + 1), ABRIR_MS * 0.6);
    return () => {
      window.clearTimeout(rajada);
      anterior?.focus?.({ preventScroll: true });
    };
    // só na montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // O relógio: acorda na virada de cada segundo, troca o número e bate.
  useEffect(() => {
    let parado = false;
    let espera = 0;
    let taque = false;
    let virou = partesAte(Date.now(), alvo).virou;
    const bater = () => {
      if (parado) return;
      const t = Date.now();
      const p = partesAte(t, alvo);
      setAgora(t);
      if (!p.virou) {
        if (!mudoRef.current) {
          if (p.segundos === 0) somDoSino();
          somDoTique(taque);
        }
        taque = !taque;
      } else if (!virou) {
        // a meia-noite
        virou = true;
        if (!mudoRef.current) somDoSino();
        setOnda(n => n + 1);
      }
      espera = window.setTimeout(bater, ateOProximoSegundo(Date.now(), alvo));
    };
    espera = window.setTimeout(bater, ateOProximoSegundo(Date.now(), alvo));
    return () => { parado = true; window.clearTimeout(espera); };
  }, [alvo]);

  const fechar = useCallback(() => {
    if (fechando) return;
    setFechando(true);
    const para = caminhoAteOMenu();
    const anim = voo.current?.animate(
      [{ transform: 'none', opacity: 1 }, para ?? { transform: 'scale(.2)', opacity: 0 }],
      { duration: FECHAR_MS, easing: 'cubic-bezier(.55,0,.75,.2)', fill: 'forwards' },
    );
    const fim = () => aoFechar();
    if (anim) anim.onfinish = fim;
    else window.setTimeout(fim, FECHAR_MS);
  }, [fechando, caminhoAteOMenu, aoFechar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [fechar]);

  // O número acompanha o mouse de leve: sem render, só o transform, e no
  // máximo uma vez por quadro (o mouse dispara bem mais que isso).
  const aoMover = (e: React.PointerEvent) => {
    const m = mouse.current;
    m.x = e.clientX / window.innerWidth - 0.5;
    m.y = e.clientY / window.innerHeight - 0.5;
    if (m.quadro) return;
    m.quadro = requestAnimationFrame(() => {
      m.quadro = 0;
      const el = inclina.current;
      if (el) el.style.transform = `rotateX(${(-m.y * 14).toFixed(1)}deg) rotateY(${(m.x * 22).toFixed(1)}deg)`;
    });
  };
  useEffect(() => () => cancelAnimationFrame(mouse.current.quadro), []);

  const trocarMudo = () => {
    setMudo(m => {
      const novo = !m;
      try { localStorage.setItem(CHAVE_MUDO, novo ? '1' : '0'); } catch { /* sem armazenamento */ }
      return novo;
    });
  };

  const aoClicar = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.rv-palco, .rv-botoes')) return;
    fechar();
  };

  const blocos: { valor: number; rotulo: string }[] = [
    { valor: partes.dias, rotulo: partes.dias === 1 ? 'Dia' : 'Dias' },
    { valor: partes.horas, rotulo: 'Horas' },
    { valor: partes.minutos, rotulo: 'Minutos' },
    { valor: partes.segundos, rotulo: 'Segundos' },
  ];

  return createPortal(
    <div
      ref={raiz}
      className={`rv-relogio${fechando ? ' rv-fechando' : ''}${leve ? ' rv-leve' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Contagem para 2027"
      onPointerMove={aoMover}
      onClick={aoClicar}
    >
      <div className="rv-fundo" aria-hidden="true" />
      <div className="rv-raios" aria-hidden="true" />
      <div className="rv-nevoa rv-nevoa-1" aria-hidden="true" />
      <div className="rv-nevoa rv-nevoa-2" aria-hidden="true" />

      {onda > 0 && <div key={onda} className="rv-onda" aria-hidden="true" />}
      <div className="rv-brasas" aria-hidden="true">
        {BRASAS.map((b, i) => (
          <span
            key={i}
            className="rv-brasa"
            style={{
              left: `${b.x}%`, width: b.tam, height: b.tam,
              animationDuration: `${b.dur}s`, animationDelay: `${b.atraso}s`,
              ['--deriva' as string]: `${b.deriva}px`,
            }}
          />
        ))}
      </div>
      <div className="rv-vinheta" aria-hidden="true" />

      <div className="rv-palco">
        {/* O mostrador: o desenho é fixo; só o anel de fora gira devagar e o
            ponteiro de luz dá um passo por segundo. */}
        <div className="rv-mostrador" aria-hidden="true">
          <svg className="rv-anel-lento" viewBox="-100 -100 200 200">
            <circle r="98.5" fill="none" stroke="rgba(247,213,122,.22)" strokeWidth=".35" strokeDasharray="1.2 2.6" />
          </svg>
          <svg className="rv-face" viewBox="-100 -100 200 200">
            <defs>
              <radialGradient id="rv-face-luz">
                <stop offset="55%" stopColor="rgba(255,196,92,0)" />
                <stop offset="88%" stopColor="rgba(255,196,92,.07)" />
                <stop offset="100%" stopColor="rgba(255,196,92,0)" />
              </radialGradient>
            </defs>
            <circle r="96" fill="url(#rv-face-luz)" />
            <circle r="95.5" fill="none" stroke="rgba(247,213,122,.55)" strokeWidth=".45" />
            <circle r="84" fill="none" stroke="rgba(247,213,122,.18)" strokeWidth=".3" />
            {MARCAS.map((m, i) => (
              <line
                key={i}
                x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2}
                stroke={m.grande ? 'rgba(250,224,160,.85)' : 'rgba(247,213,122,.35)'}
                strokeWidth={m.grande ? 0.9 : 0.35}
                strokeLinecap="round"
              />
            ))}
            {/* a estrela no lugar do 12 */}
            <path d="M0 -81.5 C.35 -79.6 .7 -79.3 2.6 -79 C.7 -78.7 .35 -78.4 0 -76.5 C-.35 -78.4 -.7 -78.7 -2.6 -79 C-.7 -79.3 -.35 -79.6 0 -81.5 Z" fill="#F7D57A" />
          </svg>
          <div
            className={`rv-ponteiro${partes.virou ? ' rv-ponteiro-parado' : ''}`}
            style={{ animationDelay: `${atrasoDoPonteiro.toFixed(3)}s` }}
          >
            <svg className="rv-rastro" viewBox="-100 -100 200 200">
              <defs>
                <linearGradient id="rv-rastro-cor" gradientUnits="userSpaceOnUse" x1="-61.39" y1="-73.16" x2="0" y2="-95.5">
                  <stop offset="0" stopColor="rgba(255,214,140,0)" />
                  <stop offset="1" stopColor="rgba(255,226,160,.75)" />
                </linearGradient>
              </defs>
              <path d="M -61.39 -73.16 A 95.5 95.5 0 0 1 0 -95.5" fill="none" stroke="url(#rv-rastro-cor)" strokeWidth="1.1" strokeLinecap="round" />
            </svg>
            <span className="rv-ponteiro-luz">
              {!partes.virou && <span key={restante} className="rv-ponteiro-pulso" />}
            </span>
          </div>
        </div>

        <div ref={voo} className="rv-voo">
          <div className="rv-aura" aria-hidden="true" />
          <div ref={inclina} className="rv-inclina">
            <div className="rv-balanco">
              {/* A espessura: o mesmo número atrás, escuro, com a sombra em
                  degraus (pintado UMA vez; o giro é só transform). */}
              <span className="rv-espessura" aria-hidden="true">2027</span>
              <span className="rv-frente">2027</span>
            </div>
          </div>
        </div>

        <div className="rv-contagem" aria-live="off">
          {partes.virou ? (
            <p className="rv-feliz">Feliz Ano Novo!</p>
          ) : (
            <>
              <div className="rv-blocos">
                {blocos.map((b, i) => (
                  <div key={b.rotulo} className="rv-bloco-e-sep">
                    {i > 0 && <span key={partes.segundos} className="rv-sep" aria-hidden="true">:</span>}
                    <div className="rv-bloco">
                      <div className="rv-numero">
                        {doisDigitos(b.valor).split('').map((d, j) => (
                          <span key={`${j}-${d}`} className="rv-digito">{d}</span>
                        ))}
                      </div>
                      <div className="rv-rotulo">{b.rotulo}</div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="rv-legenda">para a meia-noite de 2027</p>
            </>
          )}
        </div>
      </div>

      <div className="rv-botoes">
        <button type="button" className="rv-botao" onClick={trocarMudo} aria-label={mudo ? 'Ligar o som' : 'Desligar o som'} title={mudo ? 'Ligar o som' : 'Desligar o som'}>
          {mudo ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button ref={botaoFechar} type="button" className="rv-botao" onClick={fechar} aria-label="Fechar" title="Fechar (Esc)">
          <X size={20} />
        </button>
      </div>
      <p className="rv-dica" aria-hidden="true">Esc ou clique fora para fechar</p>
    </div>,
    document.body,
  );
}

export default RelogioDaVirada;
