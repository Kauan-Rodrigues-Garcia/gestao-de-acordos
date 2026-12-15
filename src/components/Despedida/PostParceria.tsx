import { useCallback, useEffect, useId, useState, type MouseEvent } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { contarCurtidas, curtir, type Curtidas } from '@/lib/despedida/api';
import { armazemDoNavegador, idDoAparelho, POST_PARCERIA, textoCurtidas } from '@/lib/despedida/regras';

/**
 * A cena: a mão azul do Gestão, a BookPlay e a PaguePlay começam separadas,
 * linhas ligam as três e elas se juntam numa peça só.
 * Tudo medido em cqw — ver `despedida.css`.
 */
function CenaParceria() {
  const fio = 'dsp-ciclo dsp-fio';
  return (
    <div className="dsp-cena relative h-full w-full overflow-hidden select-none">
      <div className="dsp-cena-grade absolute inset-0" />
      <svg viewBox="0 0 100 62.5" className="absolute inset-0 h-full w-full" fill="none" aria-hidden>
        <defs>
          <linearGradient id="dsp-fio" gradientUnits="userSpaceOnUse" x1="8" x2="92" y1="0" y2="0">
            <stop offset="0" stopColor="#29a3db" /><stop offset="1" stopColor="#3ddc84" />
          </linearGradient>
        </defs>
        <g stroke="url(#dsp-fio)" strokeWidth="0.35" strokeLinecap="round">
          <line className={fio} pathLength={1} x1="50" y1="16.25" x2="20" y2="41.25" />
          <line className={`${fio} dsp-fio-2`} pathLength={1} x1="50" y1="16.25" x2="80" y2="41.25" />
          <line className={`${fio} dsp-fio-3`} pathLength={1} x1="20" y1="41.25" x2="80" y2="41.25" />
        </g>
        <rect className="dsp-ciclo dsp-moldura" pathLength={1} x="8" y="21.25" width="84" height="20" rx="4"
          stroke="url(#dsp-fio)" strokeWidth="0.4" />
      </svg>

      <span className="dsp-ciclo dsp-clarao absolute left-1/2 top-1/2 h-[30cqw] w-[30cqw] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.9),rgba(41,163,219,0.5)_40%,rgba(30,158,87,0)_70%)]" />
      <img src="/despedida/bookplay.webp" alt="" draggable={false} className="dsp-ciclo dsp-no dsp-no-bp" />
      <img src="/despedida/pagueplay.webp" alt="" draggable={false} className="dsp-ciclo dsp-no dsp-no-pp" />
      <img src="/despedida/mao-azul.webp" alt="" draggable={false}
        className="dsp-ciclo dsp-no dsp-no-mao drop-shadow-[0_0_2.5cqw_rgba(41,163,219,0.7)]" />

    </div>
  );
}

const CORACAO = 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z';
const AZUL = '#29a3db';
const VERDE = '#1e9e57';

/**
 * O coração da parceria: metade azul (BookPlay), metade verde (PaguePlay).
 * Ao curtir, as duas metades chegam cada uma do seu lado e se juntam — a
 * mesma história da animação, no tamanho de um botão.
 */
function CoracaoUnido({ cheio, className = '' }: { cheio: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <clipPath id={`${id}e`}><rect x="0" y="0" width="12" height="24" /></clipPath>
        <clipPath id={`${id}d`}><rect x="12" y="0" width="12" height="24" /></clipPath>
      </defs>
      {cheio && (
        <>
          <g className="dsp-metade-e"><path d={CORACAO} fill={AZUL} clipPath={`url(#${id}e)`} /></g>
          <g className="dsp-metade-d"><path d={CORACAO} fill={VERDE} clipPath={`url(#${id}d)`} /></g>
        </>
      )}
      <path d={CORACAO} fill="none" stroke={cheio ? 'transparent' : 'currentColor'} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

const PARTICULAS = Array.from({ length: 10 }, (_, i) => {
  const ang = (i / 10) * Math.PI * 2;
  return { dx: Math.cos(ang), dy: Math.sin(ang), cor: i % 2 ? VERDE : AZUL, coracao: i % 3 === 0 };
});

/** O estouro em volta do coração: pontinhos e coraçõezinhos nas duas cores. */
function Estouro({ raio, tamanho }: { raio: number; tamanho: number }) {
  return (
    <>
      {PARTICULAS.map((p, i) => (
        <span key={i} className="dsp-particula pointer-events-none absolute left-1/2 top-1/2"
          style={{ '--dx': `${p.dx * raio}px`, '--dy': `${p.dy * raio}px`, color: p.cor } as React.CSSProperties}>
          {p.coracao
            ? <svg viewBox="0 0 24 24" width={tamanho * 1.6} height={tamanho * 1.6}><path d={CORACAO} fill="currentColor" /></svg>
            : <i className="block rounded-full bg-current" style={{ width: tamanho, height: tamanho }} />}
        </span>
      ))}
    </>
  );
}

interface Toque { id: number; x: number; y: number }

interface Props {
  novoLink: string;
  onIrAgora: () => void;
  /** Teste local: curtida só na tela, sem banco. */
  semBanco?: boolean;
}

export function PostParceria({ novoLink, onIrAgora, semBanco = false }: Props) {
  const [curtidas, setCurtidas] = useState<Curtidas>({ total: 0, eu: false });
  const [toques, setToques] = useState<Toque[]>([]);
  const [pulo, setPulo] = useState(0);
  const [copiado, setCopiado] = useState(false);
  const [aparelho] = useState(() => idDoAparelho(armazemDoNavegador()));
  const endereco = novoLink.replace(/^https:\/\//, '');

  useEffect(() => {
    if (semBanco) { setCurtidas({ total: 147, eu: false }); return; }
    let vivo = true;
    const ler = () => contarCurtidas(POST_PARCERIA, aparelho).then((c) => { if (vivo && c) setCurtidas(c); });
    ler();
    const t = window.setInterval(ler, 20_000);
    return () => { vivo = false; window.clearInterval(t); };
  }, [semBanco, aparelho]);

  const marcar = useCallback(async (valor: boolean) => {
    setPulo((n) => n + 1);
    setCurtidas((c) => (c.eu === valor ? c : { total: c.total + (valor ? 1 : -1), eu: valor }));
    if (semBanco) return;
    const r = await curtir(POST_PARCERIA, aparelho, valor);
    if (r) setCurtidas(r);
  }, [semBanco, aparelho]);

  /** Dois cliques na imagem: o coração da parceria se forma onde clicou. */
  const curtirNaImagem = (e: MouseEvent<HTMLDivElement>) => {
    const caixa = e.currentTarget.getBoundingClientRect();
    const id = Date.now();
    setToques((l) => [...l.slice(-3), { id, x: e.clientX - caixa.left, y: e.clientY - caixa.top }]);
    window.setTimeout(() => setToques((l) => l.filter((t) => t.id !== id)), 1400);
    if (!curtidas.eu) void marcar(true);
  };

  const copiar = async () => {
    try { await navigator.clipboard.writeText(novoLink); setCopiado(true); window.setTimeout(() => setCopiado(false), 2000); }
    catch { /* sem permissão de área de transferência: o endereço continua à vista */ }
  };

  return (
    <article className="dsp-sobe dsp-sobe-2 overflow-hidden rounded-2xl border border-[var(--dsp-linha)] bg-white shadow-[0_1px_2px_rgba(11,30,43,0.06),0_12px_32px_-12px_rgba(11,30,43,0.18)]">
      <header className="flex items-center gap-3 px-5 py-3.5">
        <img src="/icons/app-192.png" alt="" className="h-9 w-9 rounded-[10px]" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[15px] font-semibold">Equipe de desenvolvimento</p>
          <p className="dsp-rotulo mt-1 text-[var(--dsp-tinta-2)]">Comunicado · fixado no topo</p>
        </div>
      </header>

      <div className="relative aspect-[16/10] w-full cursor-pointer" style={{ containerType: 'inline-size' }}
        onDoubleClick={curtirNaImagem} role="img"
        aria-label="Animação: as logos da BookPlay, do Gestão de Acordos e da PaguePlay se unem">
        <CenaParceria />
        {toques.map((t) => (
          <span key={t.id} className="pointer-events-none absolute" style={{ left: t.x, top: t.y }}>
            <span className="dsp-coracao-toque absolute left-0 top-0 block">
              <CoracaoUnido cheio className="h-28 w-28 drop-shadow-[0_6px_24px_rgba(0,0,0,0.45)]" />
            </span>
            <Estouro raio={90} tamanho={9} />
          </span>
        ))}
      </div>

      <div className="px-5 pb-5 pt-5">
        <h1 className="dsp-display text-[clamp(30px,6vw,40px)] leading-[0.98]">
          O Gestão de Acordos mudou de endereço.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--dsp-tinta-2)]">
          Agora ele faz parte do sistema interno da empresa.
        </p>
        <p className="mt-4 text-[15px] font-medium">O link novo já está disponível:</p>

        <div className="mt-2 flex items-center gap-3 rounded-xl bg-[var(--dsp-nevoa)] px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="dsp-rotulo text-[var(--dsp-tinta-2)]">Novo endereço</p>
            <p className="dsp-mono mt-1 whitespace-nowrap text-[12px] text-[var(--dsp-tinta)] sm:text-[15px]">{endereco}</p>
          </div>
          <button type="button" onClick={() => void copiar()}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--dsp-linha)] bg-white px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--dsp-tinta-2)]">
            {copiado ? <Check className="h-4 w-4 text-[var(--dsp-folha)]" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            <span className="sr-only sm:not-sr-only">{copiado ? 'Link copiado' : 'Copiar link'}</span>
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-dashed border-[var(--dsp-linha)] pt-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => void marcar(!curtidas.eu)} aria-pressed={curtidas.eu}
              className={`relative flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors ${
                curtidas.eu
                  ? 'border-transparent text-[var(--dsp-tinta)]'
                  : 'border-[var(--dsp-linha)] bg-white text-[var(--dsp-tinta)] hover:border-[var(--dsp-tinta-2)]'}`}
              // Curtido: a borda vira o degradê azul → verde (a parceria).
              style={curtidas.eu ? { background: `linear-gradient(#fff, #fff) padding-box, linear-gradient(90deg, ${AZUL}, ${VERDE}) border-box` } : undefined}>
              <span key={pulo} className={`relative grid place-items-center ${pulo ? 'dsp-curtir-pulo' : ''}`}>
                <CoracaoUnido cheio={curtidas.eu} className="h-5 w-5" />
                {curtidas.eu && pulo > 0 && <Estouro raio={26} tamanho={5} />}
              </span>
              {curtidas.eu ? 'Curtido' : 'Curtir'}
            </button>
            <span className="text-sm text-[var(--dsp-tinta-2)]">{textoCurtidas(curtidas.total)}</span>
          </div>
          <button type="button" onClick={onIrAgora}
            className="dsp-brilho flex items-center justify-center gap-2 rounded-xl bg-[var(--dsp-tinta)] px-5 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.98] sm:ml-auto">
            Ir para o link novo <ArrowUpRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </article>
  );
}
