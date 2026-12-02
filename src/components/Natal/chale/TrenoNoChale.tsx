import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { acordarQuandoOlhar, ninguemOlhando } from '@/lib/atencao';
import { Treno } from '../Treno';
import { EVENTO_TRENO } from '../tema';
import { A, L } from './medidas';

/**
 * O trenó do Papai Noel no chalé, na virada (Cleber, 30/11/2026: as renas que
 * levam o Papai Noel ficam no chalé e param de passar voando pela tela).
 *
 * É o MESMO trenó do céu (`Treno.tsx`), com as mesmas renas, sem o Papai Noel
 * no banco — ele está na ceia. Fica estacionado no anexo (o vão embaixo dos
 * botões da página), parado. De tempos em tempos as renas levantam voo: sobem,
 * cruzam a sala rente ao teto, saem pela esquerda e voltam por baixo, pela
 * direita, até a vaga. Sem anexo (tela estreita), só aparecem voando.
 *
 * Desempenho: o voo é UMA animação de `transform` (Web Animations, na placa de
 * vídeo); a galopada das renas (`natal.css`) só anda durante o voo. A caixa
 * recorta o voo no formato da sala (`clip-path`), para o trenó não passar
 * por cima dos botões da página.
 */

/** O trenó no chalé: a escala do desenho (270 × 64) e o tamanho na sala. */
const ESCALA = 0.5;
const LARG = 280 * ESCALA;
const ALT = 66 * ESCALA;
/** O anexo precisa disto para o trenó estacionar. */
export const ANEXO_DO_TRENO = 150;
/** A duração do voo. */
const VOO_MS = 13_000;
const proximoVoo = () => (90 + Math.random() * 90) * 1000;

export function TrenoNoChale({ anexo, leve }: { anexo: number; leve: boolean }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [voando, setVoando] = useState(false);
  const estaciona = anexo >= ANEXO_DO_TRENO;
  const W = L + anexo;
  const vaga = { x: L + 8, y: A - ALT - 2 };

  useEffect(() => {
    if (leve) return;
    const el0 = caixa.current;
    let timer = 0;
    let parar = () => {};
    const voar = () => {
      const el = caixa.current;
      if (!el) return;
      // Ninguém olhando: espera a pessoa voltar (não gasta o voo com a aba escondida).
      if (ninguemOlhando()) { parar = acordarQuandoOlhar(voar); return; }
      setVoando(true);
      const t = (x: number, y: number) => `translate(${x}px, ${y}px)`;
      const quadros: Keyframe[] = estaciona
        ? [
          { transform: t(vaga.x, vaga.y), offset: 0 },
          { transform: t(vaga.x - 40, vaga.y - 50), offset: 0.1, easing: 'ease-in-out' },
          { transform: t(L - 220, 20), offset: 0.3 },
          { transform: t(-LARG - 20, 6), offset: 0.52 },
          { transform: t(W + 10, vaga.y - 8), offset: 0.5201 },
          { transform: t(vaga.x + 30, vaga.y - 6), offset: 0.85, easing: 'ease-out' },
          { transform: t(vaga.x, vaga.y), offset: 1 },
        ]
        : [
          { transform: t(L + 10, 30), offset: 0 },
          { transform: t(L / 2, 10), offset: 0.5 },
          { transform: t(-LARG - 20, 20), offset: 1 },
        ];
      const anim = el.animate(quadros, { duration: estaciona ? VOO_MS : VOO_MS * 0.6, easing: 'linear' });
      anim.onfinish = () => {
        setVoando(false);
        timer = window.setTimeout(voar, proximoVoo());
      };
    };
    timer = window.setTimeout(voar, 20_000 + Math.random() * 25_000);
    // O botão «trenó» da prévia (e o laboratório) chama na hora.
    const agora = () => { window.clearTimeout(timer); voar(); };
    window.addEventListener(EVENTO_TRENO, agora);
    return () => {
      window.clearTimeout(timer);
      parar();
      window.removeEventListener(EVENTO_TRENO, agora);
      el0?.getAnimations().forEach(a => a.cancel());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leve, estaciona, W]);

  return (
    <div className="ch-voo" style={{
      left: 0, top: -400, width: W, height: A + 400,
      clipPath: `polygon(0 0, ${L}px 0, ${L}px ${400 + 112}px, ${W}px ${400 + 112}px, ${W}px ${A + 400}px, 0 ${A + 400}px)`,
    }}>
      <div ref={caixa} className={cn('ch-treno', !voando && 'parado', !estaciona && !voando && 'escondido')}
        style={{ top: 400, transform: `translate(${vaga.x}px, ${vaga.y}px)` }}>
        <div style={{ width: 280, transform: `scale(${ESCALA})`, transformOrigin: '0 0' }}>
          <Treno semNoel />
        </div>
      </div>
    </div>
  );
}
