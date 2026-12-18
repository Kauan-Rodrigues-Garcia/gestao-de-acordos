/**
 * PlayerDrive — a Retrospectiva 2026 pelo player do Google Drive (18/12/2026).
 *
 * Grande (cobre o Gestão) ou mini no canto, com o MESMO `<iframe>`: trocar de
 * um para o outro não recomeça o vídeo. Não dá para fechar, só minimizar; o
 * «Já assisti» aparece quando já passou o tempo do vídeo.
 */
import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Maximize2, Minimize2 } from 'lucide-react';
import { abaixarRadio } from '@/components/Natal/musica';
import { DURACAO_MS } from './drive';
import './retrospectiva.css';

interface Props {
  src: string;
  comecaMini: boolean;
  /** Quando abriu pela primeira vez neste computador (ms). */
  abertoEm: number;
  onAssisti: () => void;
}

export function PlayerDrive({ src, comecaMini, abertoEm, onAssisti }: Props) {
  const [mini, setMini] = useState(comecaMini);
  const [acabou, setAcabou] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setAcabou(true), Math.max(0, abertoEm + DURACAO_MS - Date.now()));
    return () => window.clearTimeout(t);
  }, [abertoEm]);

  // A rádio do Gestão cala enquanto o vídeo deve estar tocando.
  useEffect(() => {
    if (acabou) return;
    abaixarRadio(0);
    return () => abaixarRadio(1);
  }, [acabou]);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('retro-cheia', !mini);
    return () => document.documentElement.classList.remove('retro-cheia');
  }, [mini]);

  useEffect(() => {
    if (mini) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setMini(true); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [mini]);

  return createPortal(
    <div role="dialog" aria-label="Retrospectiva 2026" className={`retro-raiz retro-drive print:hidden ${mini ? 'retro-mini' : 'retro-grande'}`}>
      <div className="retro-drive-barra">
        <span>Retrospectiva 2026</span>
        {acabou && <button type="button" onClick={onAssisti}><Check size={16} />Já assisti</button>}
        <button type="button" onClick={() => setMini(m => !m)}>
          {mini ? <><Maximize2 size={16} />Ampliar</> : <><Minimize2 size={16} />Minimizar</>}
        </button>
      </div>
      <iframe src={src} title="Vídeo da Retrospectiva 2026" allow="autoplay; fullscreen; encrypted-media" allowFullScreen />
    </div>,
    document.body,
  );
}
