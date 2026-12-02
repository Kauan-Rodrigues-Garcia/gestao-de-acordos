import { Suspense, lazy, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useVirada } from './virada/fase';

/**
 * O nome do sistema no menu, com «Boas Festas» em cima (Cleber, 05/11/2026:
 * era «Feliz Natal»; e «uma fonte mais bonitinha») — Pacifico (OFL,
 * `public/fonts/`), em vermelho de Natal com um fio dourado e uma estrelinha
 * que pisca devagar.
 *
 * Estilo aqui, e não em `natal.css`: o `Layout` importa este componente
 * direto, e a folha do tema só desce para quem está com ele ligado.
 */
const ID_FONTE = 'nt-fonte-natal';
const FONTE = `@font-face {
  font-family: 'Pacifico';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('/fonts/pacifico.woff2') format('woff2');
}
@keyframes nt-marca-estrela {
  0%, 62%, 100% { opacity: .35; transform: scale(.6) rotate(0deg); }
  78% { opacity: 1; transform: scale(1) rotate(45deg); }
}
/* O pulso do «2027» fica ligado o dia todo, em toda tela: SÓ transform e
   opacity (a placa de vídeo faz, sem repintar). O brilho é um halo atrás,
   que acende e apaga — filtro animado repintava o texto a cada quadro. */
@keyframes nt-marca-2027 { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.07); } }
@keyframes nt-marca-2027-halo { 0%, 100% { opacity: .15; transform: scale(.8); } 50% { opacity: .9; transform: scale(1.1); } }
.nt-marca-2027 {
  position: relative; isolation: isolate;
  display: inline-block; margin-left: .28em; padding: 0 1px; border: 0; background-color: transparent;
  cursor: pointer; transform-origin: 50% 60%;
  animation: nt-marca-2027 2s ease-in-out infinite;
}
.nt-marca-2027::before {
  content: ''; position: absolute; inset: -2px -5px; z-index: -1; border-radius: 999px;
  background: radial-gradient(closest-side, oklch(0.86 0.16 85 / .55), transparent);
  animation: nt-marca-2027-halo 2s ease-in-out infinite;
  pointer-events: none;
}
.nt-marca-2027:hover, .nt-marca-2027:hover::before { animation-duration: .9s; }
.nt-marca-2027:focus-visible { outline: 2px solid oklch(0.82 0.15 85); outline-offset: 2px; border-radius: 4px; }`;

function carregarFonte() {
  if (typeof document === 'undefined' || document.getElementById(ID_FONTE)) return;
  const estilo = document.createElement('style');
  estilo.id = ID_FONTE;
  estilo.textContent = FONTE;
  document.head.appendChild(estilo);
}

const TITULO: CSSProperties = {
  fontFamily: "'Pacifico', 'Brush Script MT', cursive",
  fontWeight: 400,
  fontSize: 19,
  lineHeight: 1.05,
  letterSpacing: '0.01em',
  // Vermelho com um degradê de leve (mais claro em cima), e o fio dourado embaixo.
  backgroundImage: 'linear-gradient(180deg, oklch(0.66 0.21 27) 15%, oklch(0.52 0.2 27) 90%)',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  filter: 'drop-shadow(0 1px 0 oklch(0.82 0.13 85 / .75)) drop-shadow(0 0 6px oklch(0.6 0.21 27 / .18))',
  whiteSpace: 'nowrap',
  paddingRight: 2,
};

const ESTRELA: CSSProperties = {
  display: 'inline-block',
  width: 9,
  height: 9,
  marginLeft: 3,
  verticalAlign: 'top',
  animation: 'nt-marca-estrela 3.6s ease-in-out infinite',
};

/** Na virada: o mesmo título em dourado. */
const TITULO_VIRADA: CSSProperties = {
  ...TITULO,
  backgroundImage: 'linear-gradient(180deg, oklch(0.86 0.14 88) 10%, oklch(0.66 0.14 70) 92%)',
  filter: 'drop-shadow(0 1px 0 oklch(0.35 0.08 260 / .45)) drop-shadow(0 0 6px oklch(0.8 0.14 85 / .25))',
};

/** O «2027» clicável: o mesmo dourado; pulsa com o halo atrás. */
const ANO_VIRADA: CSSProperties = { ...TITULO_VIRADA, paddingRight: 1 };

// O relógio da virada só desce no clique.
const RelogioDaVirada = lazy(() => import('./virada/relogio/RelogioDaVirada'));

export function MarcaNatal({ nome, leve = false }: { nome: string; leve?: boolean }) {
  useEffect(carregarFonte, []);
  // A virada (dezembro): «Feliz 2027» em dourado (a contagem mora só na TV do chalé, Cleber 30/11).
  // 02/12/2026: o «2027» pulsa e, clicado, abre o relógio da virada no meio da tela.
  const virada = useVirada();
  const [relogio, setRelogio] = useState(false);
  const ano = useRef<HTMLButtonElement>(null);
  const medirOrigem = useCallback(() => ano.current?.getBoundingClientRect() ?? null, []);
  return (
    <div className="flex flex-col gap-[2px]">
      <span className="flex items-start">
        {virada ? (
          <>
            <span style={TITULO_VIRADA} aria-hidden="true">Feliz</span>
            <button
              ref={ano}
              type="button"
              className="nt-marca-2027"
              style={ANO_VIRADA}
              onClick={() => setRelogio(true)}
              title="Quanto falta para 2027?"
              aria-label="Abrir a contagem para 2027"
            >2027</button>
          </>
        ) : (
          <span style={TITULO} aria-hidden="true">Boas Festas</span>
        )}
        <svg viewBox="-8 -8 16 16" style={ESTRELA} aria-hidden="true">
          <path d="M0 -8 C1 -2 2 -1 8 0 C2 1 1 2 0 8 C-1 2 -2 1 -8 0 C-2 -1 -1 -2 0 -8 Z" fill="oklch(0.82 0.15 85)" />
        </svg>
      </span>
      <p className="font-bold text-sm text-sidebar-foreground leading-none">{nome}</p>
      {relogio && (
        <Suspense fallback={null}>
          <RelogioDaVirada aoFechar={() => setRelogio(false)} medirOrigem={medirOrigem} leve={leve} />
        </Suspense>
      )}
    </div>
  );
}
