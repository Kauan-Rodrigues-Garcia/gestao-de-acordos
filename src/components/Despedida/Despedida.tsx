import { useEffect, useState, type ReactNode } from 'react';
import { lerConfig, type ConfigDespedida } from '@/lib/despedida/api';
import {
  despedidaNesteEndereco, encerrada, LINK_NOVO_PADRAO, modoTeste, normalizarEstado, zerar,
} from '@/lib/despedida/regras';
import { DespedidaFeed } from './DespedidaFeed';
import './despedida.css';

/** O aviso chamativo por cima do sistema travado. */
function Aviso({ onAbrir }: { onAbrir: () => void }) {
  return (
    <div className="dsp dsp-fundo fixed inset-0 z-[9999] grid place-items-center bg-[#0b1e2b]/60 p-4 backdrop-blur-md"
      role="dialog" aria-modal="true" aria-labelledby="dsp-aviso-titulo">
      <div className="dsp-aviso w-full max-w-[420px] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.55)]">
        <div className="dsp-cena relative px-6 py-7">
          <div className="dsp-cena-grade absolute inset-0" />
          <div className="relative flex items-center justify-center gap-7 py-2">
            <img src="/despedida/bookplay.webp" alt="BookPlay" className="h-14 w-auto" />
            <img src="/despedida/mao-azul.webp" alt="Gestão de Acordos" className="h-12 w-auto drop-shadow-[0_0_14px_rgba(41,163,219,0.7)]" />
            <img src="/despedida/pagueplay.webp" alt="PaguePlay" className="h-11 w-auto" />
          </div>
          <span className="dsp-aviso-carimbo dsp-carimbo absolute -bottom-3 right-5 bg-white px-2 text-[15px] text-[var(--dsp-folha)]" style={{ '--r': '-7deg' } as React.CSSProperties}>
            Novo
          </span>
        </div>

        <div className="px-6 pb-6 pt-6">
          <p className="dsp-rotulo text-[var(--dsp-tinta-2)]">Comunicado da equipe de desenvolvimento</p>
          <p id="dsp-aviso-titulo" className="dsp-display mt-2 text-[32px] leading-[0.98]">O Gestão de Acordos mudou de endereço.</p>
          <p className="mt-3 text-[15px] leading-relaxed text-[var(--dsp-tinta-2)]">Leia antes de continuar. Leva menos de um minuto.</p>
          <button type="button" onClick={onAbrir} autoFocus
            className="dsp-brilho mt-5 w-full rounded-xl bg-[var(--dsp-tinta)] px-4 py-3.5 text-[15px] font-semibold text-white transition-transform active:scale-[0.98]">
            Abrir comunicado
          </button>
        </div>
      </div>
    </div>
  );
}

/** Durante a cópia dos dados: nada de sistema, nem de feed ainda. */
function Mudando() {
  return (
    <div className="dsp fixed inset-0 z-[9999] grid place-items-center bg-white p-6 text-center">
      <div className="dsp-sobe max-w-sm">
        <div className="flex items-center justify-center gap-4">
          <img src="/icons/app-192.png" alt="" className="h-12 w-12 rounded-xl" />
        </div>
        <p className="dsp-rotulo mt-5 text-[var(--dsp-tinta-2)]">Gestão de Acordos</p>
        <p className="dsp-display mt-2 text-4xl leading-none">Estamos de mudança.</p>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--dsp-tinta-2)]">O sistema está indo para o endereço novo. Volte em alguns minutos.</p>
      </div>
    </div>
  );
}

/**
 * Despedida do link antigo (virada para o servidor da empresa, dez/2026).
 * Ver `lib/despedida/regras.ts`. Fora dos endereços antigos não faz nada.
 */
export function Despedida({ children }: { children: ReactNode }) {
  const [aqui] = useState(() => despedidaNesteEndereco(window.location.hostname, window.location.search));
  const [teste] = useState(() => modoTeste(window.location.hostname, window.location.search));
  const [config, setConfig] = useState<ConfigDespedida | null>(() => {
    if (!teste) return null;
    const p = new URLSearchParams(window.location.search);
    zerar(window.localStorage);
    return { estado: normalizarEstado(p.get('estado') ?? 'ativa'), novoLink: LINK_NOVO_PADRAO };
  });
  const [feedAberto, setFeedAberto] = useState(false);

  useEffect(() => {
    if (!aqui || teste) return;
    let vivo = true;
    const ler = () => { void lerConfig().then((c) => { if (vivo) setConfig(c); }); };
    ler();
    const t = window.setInterval(ler, 60_000);
    window.addEventListener('focus', ler);
    return () => { vivo = false; window.clearInterval(t); window.removeEventListener('focus', ler); };
  }, [aqui, teste]);

  const estado = aqui ? config?.estado ?? 'desligada' : 'desligada';
  const jaEncerrou = estado === 'ativa' && !teste && encerrada(window.localStorage);

  useEffect(() => {
    if (jaEncerrou && config) window.location.replace(config.novoLink);
  }, [jaEncerrou, config]);

  if (estado === 'mudando') return <Mudando />;
  if (jaEncerrou) return <div className="fixed inset-0 bg-white" />;
  if (feedAberto && config) {
    const segundos = Number(new URLSearchParams(window.location.search).get('segundos'));
    return <DespedidaFeed novoLink={config.novoLink} semBanco={teste}
      duracao={teste && segundos > 0 ? segundos : undefined} />;
  }
  // Mesma árvore ligada ou não: a virada não remonta o sistema, só trava.
  const travado = estado === 'ativa';
  return (
    <>
      {/* Travado, o sistema continua desenhado atrás, mas sem clique nem teclado. */}
      <div style={{ display: 'contents' }} {...(travado ? ({ inert: '', 'aria-hidden': true } as object) : {})}>
        {children}
      </div>
      {travado && <Aviso onAbrir={() => setFeedAberto(true)} />}
    </>
  );
}
