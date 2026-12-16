/**
 * TelaTv.tsx — o desenho de cada template.
 *
 * ## Um palco de 1920×1080, escalado
 *
 * Tudo aqui é desenhado em pixels de uma TV Full HD, e `PalcoTv` escala o
 * conjunto para o tamanho real (TV 4K, monitor velho, a prévia de 480 px da
 * montagem). Assim a prévia é EXATAMENTE a parede, só menor — sem breakpoint e
 * sem «na TV fica diferente».
 *
 * ## Leve de propósito
 *
 * O PC da TV costuma ser o pior da sala. Nada de biblioteca de gráfico: barra
 * é `div`, anel é um `circle` de SVG. A única animação contínua é nenhuma — o
 * número anima só quando MUDA (`useContador`), e a troca de tela é um fade de
 * opacidade, que a GPU faz sozinha.
 */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { TelaDoPainel, TemaId } from './tipos';
import { CORES, type Cores } from './cores';
import { alvoDoDiaProprio, opcao } from './templates';
import {
  MAX_EQUIPES_NA_TELA, equipesDaTela, iniciais, moedaTv, nomeCurto, nomeDoItem, percentualTv, projecaoDaVisao, quitacaoDaTela, rankingDaTela, tamanhoQueCabe,
  type EquipesNaTela, type ItemDoRanking, type QuitacaoLinha, type QuitacaoNaTela, type RankingNaTela, type VisaoTv,
} from './numeros';
import { Destaque } from './destaque/Destaque';
import { CenaLivre } from './livre/CenaLivre';
import { cenaValida } from './livre/cena';
import { TelaDesafioCobrancaTv } from '@/components/DesafioCobranca/DesafioCobrancaTv';
import { estadoRegressiva, type Lancamento } from './regressiva';
import { COR_QUARTIL, corProjecao } from '@/lib/diasUteis';
import { formatarPctDaMeta } from '@/lib/projecaoMetas';
import { contagemTexto, vocabulario, type Modalidade } from '@/services/rankingQuitacao/ranking';

export const LARGURA = 1920;
export const ALTURA = 1080;

// ── O palco escalado ─────────────────────────────────────────────────────────

/** Encaixa o palco de 1920×1080 no espaço que tiver, sem distorcer. */
export function PalcoTv({ tema, children, style }: { tema: TemaId; children: ReactNode; style?: CSSProperties }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0);
  const c = CORES[tema];

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setEscala(Math.min(el.clientWidth / LARGURA, el.clientHeight / ALTURA));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={caixa} style={{ position: 'relative', overflow: 'hidden', background: c.fundo, ...style }}>
      <div
        style={{
          position: 'absolute', left: '50%', top: '50%',
          width: LARGURA, height: ALTURA,
          transform: `translate(-50%, -50%) scale(${escala})`,
          transformOrigin: 'center',
          // O verde de «melhorou» que os números acendem ao mudar.
          ['--tv-ok' as string]: c.ok,
          ['--tv-ok-brilho' as string]: `${c.ok}80`,
          color: c.texto,
          background: `radial-gradient(ellipse 120% 90% at 15% 0%, ${c.fundo2} 0%, ${c.fundo} 60%)`,
          fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif',
          fontVariantNumeric: 'tabular-nums',
          overflow: 'hidden',
          visibility: escala > 0 ? 'visible' : 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
}

// ── O número que anima quando muda ───────────────────────────────────────────

/**
 * Quanto dura a subida de um número quando chega relatório novo. Devagar de
 * propósito (pedido do Cleber, 27/10): começa lento, acelera no meio e assenta
 * devagar — quem está na sala tem tempo de ver o número andar.
 */
export const DURACAO_MUDANCA_MS = 3200;
/** As barras, o anel e o ranking andam no mesmo compasso dos números. */
const CURVA = 'cubic-bezier(.65, 0, .35, 1)';
/** Depois de assentar, o verde ainda fica um pouco antes de sumir. */
const BRILHO_DEPOIS_MS = 1800;

const entraESai = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Mudanca = 'subiu' | 'desceu' | null;

function useContador(alvo: number): { valor: number; mudanca: Mudanca } {
  const [valor, setValor] = useState(alvo);
  const [mudanca, setMudanca] = useState<Mudanca>(null);
  const atual = useRef(alvo);

  useEffect(() => {
    const de = atual.current;
    if (de === alvo) return;
    setMudanca(alvo > de ? 'subiu' : 'desceu');
    const reduzido = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let quadro = 0;
    let apagar: ReturnType<typeof setTimeout> | undefined;
    const terminar = () => {
      atual.current = alvo;
      setValor(alvo);
      apagar = setTimeout(() => setMudanca(null), BRILHO_DEPOIS_MS);
    };
    if (reduzido) { terminar(); return () => clearTimeout(apagar); }

    const inicio = performance.now();
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / DURACAO_MUDANCA_MS);
      const v = de + (alvo - de) * entraESai(t);
      atual.current = v;
      setValor(v);
      if (t < 1) quadro = requestAnimationFrame(passo);
      else terminar();
    };
    quadro = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(quadro); clearTimeout(apagar); };
  }, [alvo]);

  return { valor, mudanca };
}

/** O verde de «melhorou», em cima da cor que o número já tinha. */
function brilho(mudanca: Mudanca, bomQuando: 'sobe' | 'desce'): CSSProperties {
  const melhorou = mudanca && (mudanca === 'subiu') === (bomQuando === 'sobe');
  return {
    transition: 'color 700ms ease, text-shadow 700ms ease',
    ...(melhorou ? { color: 'var(--tv-ok)', textShadow: '0 0 48px var(--tv-ok-brilho)' } : {}),
  };
}

/**
 * Dinheiro que anima quando muda. `bomQuando`: o «falta» é bom quando DESCE,
 * e fica verde do mesmo jeito que o recebido quando sobe.
 */
function Moeda({ v, style, bomQuando = 'sobe', caber }: {
  v: number; style?: CSSProperties; bomQuando?: 'sobe' | 'desce';
  /** Largura máxima, em px do palco: o corpo encolhe para o valor com centavos caber. */
  caber?: number;
}) {
  const { valor, mudanca } = useContador(v);
  // Mede o valor FINAL, e não o que está animando: o corpo não pula a cada quadro.
  const corpo = caber && typeof style?.fontSize === 'number' ? tamanhoQueCabe(moedaTv(v), caber, style.fontSize) : undefined;
  return <span style={{ ...style, ...(corpo ? { fontSize: corpo } : {}), whiteSpace: 'nowrap', ...brilho(mudanca, bomQuando) }}>{moedaTv(valor)}</span>;
}

function Percentual({ fracao, style }: { fracao: number; style?: CSSProperties }) {
  const { valor, mudanca } = useContador(Math.round(fracao * 10000) / 10000);
  return <span style={{ ...style, ...brilho(mudanca, 'sobe') }}>{percentualTv(valor)}</span>;
}

/**
 * FLIP: quem troca de posição no ranking DESLIZA até a nova, em vez de
 * aparecer lá. Mede por `offsetLeft/Top` — o palco inteiro está dentro de um
 * `scale()`, e o retângulo da tela viria escalado.
 */
function useDeslizar(chave: string) {
  const caixa = useRef<HTMLDivElement>(null);
  const antes = useRef(new Map<string, { x: number; y: number }>());

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const agora = new Map<string, { x: number; y: number }>();
    const itens = Array.from(el.querySelectorAll<HTMLElement>('[data-flip]'));
    for (const item of itens) {
      const id = item.dataset.flip!;
      const pos = { x: item.offsetLeft, y: item.offsetTop };
      agora.set(id, pos);
      const velho = antes.current.get(id);
      if (antes.current.size && !velho) {
        // Entrou agora no ranking: aparece de baixo.
        item.animate(
          [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }],
          { duration: 1200, easing: 'ease-out' },
        );
      } else if (velho && (velho.x !== pos.x || velho.y !== pos.y)) {
        item.animate(
          [{ transform: `translate(${velho.x - pos.x}px, ${velho.y - pos.y}px)` }, { transform: 'none' }],
          { duration: 1600, easing: CURVA },
        );
      }
    }
    antes.current = agora;
  }, [chave]);

  return caixa;
}

// ── Peças comuns ─────────────────────────────────────────────────────────────

const centro: CSSProperties = {
  position: 'absolute', inset: '150px 120px 130px',
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
};

function Titulo({ texto, c }: { texto: string; c: Cores }) {
  if (!texto) return null;
  return (
    <div style={{ fontSize: 46, fontWeight: 600, color: c.suave, letterSpacing: 1, marginBottom: 24, textAlign: 'center' }}>
      {texto}
    </div>
  );
}

function Barra({ fracao, c, altura = 28, cor }: { fracao: number; c: Cores; altura?: number; cor?: string }) {
  return (
    <div style={{ width: '100%', height: altura, borderRadius: altura, background: c.trilho, overflow: 'hidden' }}>
      <div style={{
        width: `${Math.min(100, Math.max(0, fracao * 100))}%`, height: '100%', borderRadius: altura,
        background: cor ?? c.destaque, transition: `width ${DURACAO_MUDANCA_MS}ms ${CURVA}, background 700ms ease`,
      }} />
    </div>
  );
}

function Rotulado({ rotulo, children, c, tamanho = 64, cor }: { rotulo: string; children: ReactNode; c: Cores; tamanho?: number; cor?: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 30, color: c.suave, fontWeight: 500, marginBottom: 8 }}>{rotulo}</div>
      <div style={{ fontSize: tamanho, fontWeight: 700, color: cor ?? c.texto, lineHeight: 1.05 }}>{children}</div>
    </div>
  );
}

function Aviso({ texto, c }: { texto: string; c: Cores }) {
  return (
    <div style={{ ...centro }}>
      <div style={{ fontSize: 56, color: c.suave, fontWeight: 600, textAlign: 'center', maxWidth: 1300 }}>{texto}</div>
    </div>
  );
}

function Foto({ nome, foto, tamanho, c, borda }: { nome: string; foto: string | null; tamanho: number; c: Cores; borda?: string }) {
  const [falhou, setFalhou] = useState(false);
  const estilo: CSSProperties = {
    width: tamanho, height: tamanho, borderRadius: '50%', flexShrink: 0,
    border: `${Math.max(3, tamanho / 24)}px solid ${borda ?? c.linha}`,
    background: c.fundo2, objectFit: 'cover',
  };
  if (foto && !falhou) {
    return <img src={foto} alt="" style={estilo} decoding="async" onError={() => setFalhou(true)} />;
  }
  return (
    <div style={{ ...estilo, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: tamanho * 0.36, fontWeight: 700, color: c.suave }}>
      {iniciais(nome)}
    </div>
  );
}

const SEM_META = 'A meta deste mês ainda não foi cadastrada.';

// ── Os templates ─────────────────────────────────────────────────────────────

/*
 * «Mostrar o valor da meta» desligado esconde a meta E o recebido: com o
 * recebido e o «falta» na tela, a meta sai numa conta de somar.
 */

function Contagem({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  if (v.meta <= 0) return <Aviso texto={SEM_META} c={c} />;
  const mostrarMeta = opcao<boolean>(tela, 'mostrar_meta');
  if (v.batida) {
    return (
      <div style={centro}>
        <div style={{ fontSize: 60, fontWeight: 700, color: c.ok, letterSpacing: 6 }}>META BATIDA</div>
        {mostrarMeta ? (
          <>
            <Moeda v={v.recebido} caber={1600} style={{ fontSize: 230, fontWeight: 800, lineHeight: 1, margin: '20px 0 28px', letterSpacing: -4 }} />
            <div style={{ fontSize: 44, color: c.suave }}>
              <Percentual fracao={v.fracao} /> da meta · {moedaTv(v.recebido - v.meta)} acima
            </div>
          </>
        ) : (
          <Percentual fracao={v.fracao} style={{ fontSize: 230, fontWeight: 800, lineHeight: 1, margin: '20px 0 28px', letterSpacing: -4 }} />
        )}
      </div>
    );
  }
  return (
    <div style={centro}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <Moeda v={v.falta} bomQuando="desce" caber={1600} style={{ fontSize: 250, fontWeight: 800, lineHeight: 1, letterSpacing: -6 }} />
      <div style={{ width: 1200, margin: '56px 0 36px' }}>
        <Barra fracao={v.fracao} c={c} altura={18} />
      </div>
      <div style={{ display: 'flex', gap: 72, fontSize: 38, color: c.suave }}>
        {mostrarMeta && (
          <>
            <span>Recebido <b style={{ color: c.texto }}><Moeda v={v.recebido} /></b></span>
            <span>Meta <b style={{ color: c.texto }}>{moedaTv(v.meta)}</b></span>
          </>
        )}
        {!mostrarMeta && <span><b style={{ color: c.texto }}><Percentual fracao={v.fracao} /></b> do caminho</span>}
        <span><b style={{ color: c.destaque }}>{v.diasRestantes}</b> {v.diasRestantes === 1 ? 'dia útil' : 'dias úteis'} pela frente</span>
      </div>
    </div>
  );
}

// ── Contagem manual ──────────────────────────────────────────────────────────

/** «−R$ 5.000,00» / «+R$ 1.000,00»: o sinal é o que importa na parede. */
const moedaComSinal = (v: number) => `${v < 0 ? '−' : '+'}${moedaTv(Math.abs(v))}`;

/** «14:32», ou «28/11 14:32» quando não foi hoje. */
function horaDoLancamento(em: string): string {
  const d = new Date(em);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString()
    ? hora
    : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
}

function SeloLancamento({ l, c, grande }: { l: Lancamento; c: Cores; grande?: boolean }) {
  const cor = l.valor < 0 ? c.ok : c.alerta;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'baseline', gap: grande ? 18 : 12, whiteSpace: 'nowrap',
      padding: grande ? '14px 34px' : '8px 22px', borderRadius: 999,
      background: c.fundo2, border: `${grande ? 3 : 2}px solid ${grande ? cor : c.linha}`,
      fontSize: grande ? 48 : 30, color: c.suave,
    }}>
      <b style={{ color: cor, fontWeight: 800 }}>{moedaComSinal(l.valor)}</b>
      {l.nota && <span style={{ color: c.texto, maxWidth: grande ? 640 : 300, overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.nota}</span>}
      <span style={{ fontSize: grande ? 34 : 24 }}>{horaDoLancamento(l.em)}</span>
    </span>
  );
}

/**
 * O número é do líder (`regressiva.ts`): o valor de partida menos o que ele
 * lançou. O total desce no mesmo compasso das outras telas (`Moeda`), e o
 * lançamento novo entra com um salto — a sala vê que acabou de sair dinheiro.
 */
function Regressiva({ tela, c }: { tela: TelaDoPainel; c: Cores }) {
  const e = estadoRegressiva(tela);
  const mostrarInicial = opcao<boolean>(tela, 'mostrar_inicial');
  const mostrarHistorico = opcao<boolean>(tela, 'mostrar_historico');
  const selo = useRef<HTMLDivElement>(null);
  // `undefined` = ainda não desenhou: o lançamento que já existia não pula.
  const visto = useRef<string | null | undefined>(undefined);
  const ultimoId = e.ultimo?.id ?? null;

  useEffect(() => {
    const antes = visto.current;
    visto.current = ultimoId;
    if (antes === undefined || !ultimoId || ultimoId === antes) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    selo.current?.animate(
      [
        { opacity: 0, transform: 'translateY(-60px) scale(1.5)' },
        { opacity: 1, transform: 'translateY(0) scale(1.12)', offset: 0.55 },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 1400, easing: 'cubic-bezier(.2, .9, .3, 1)' },
    );
  }, [ultimoId]);

  if (e.inicial == null) {
    return <Aviso texto="Falta o valor de partida. Coloque na montagem do painel, em «Valores»." c={c} />;
  }

  const anteriores = e.lancamentos.slice(0, -1).slice(-4).reverse();

  if (e.zerou) {
    return (
      <div style={centro}>
        <div style={{ fontSize: 60, fontWeight: 700, color: c.ok, letterSpacing: 6 }}>ZERAMOS!</div>
        <Moeda v={e.abatido} caber={1600} style={{ fontSize: 210, fontWeight: 800, lineHeight: 1, margin: '20px 0 28px', letterSpacing: -4, color: c.ok }} />
        <div style={{ fontSize: 44, color: c.suave }}>
          {mostrarInicial ? <>de {moedaTv(e.inicial)}</> : 'Tudo baixado'}
          {e.atual < 0 && <> · <b style={{ color: c.texto }}>{moedaTv(-e.atual)}</b> além</>}
        </div>
      </div>
    );
  }

  return (
    <div style={centro}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <Moeda v={e.atual} bomQuando="desce" caber={1600} style={{ fontSize: 250, fontWeight: 800, lineHeight: 1, letterSpacing: -6 }} />
      <div ref={selo} style={{ marginTop: 40, minHeight: 84 }}>
        {e.ultimo && <SeloLancamento l={e.ultimo} c={c} grande />}
      </div>
      <div style={{ width: 1200, margin: '36px 0 30px' }}>
        <Barra fracao={e.fracao} c={c} altura={18} />
      </div>
      {mostrarInicial && (
        <div style={{ display: 'flex', gap: 72, fontSize: 38, color: c.suave }}>
          <span>Partida <b style={{ color: c.texto }}>{moedaTv(e.inicial)}</b></span>
          <span>Já saiu <b style={{ color: c.texto }}><Moeda v={Math.max(0, e.abatido)} /></b></span>
          <span><b style={{ color: c.destaque }}><Percentual fracao={e.fracao} /></b> do caminho</span>
        </div>
      )}
      {mostrarHistorico && anteriores.length > 0 && (
        <div style={{ display: 'flex', gap: 16, marginTop: 34, flexWrap: 'nowrap', overflow: 'hidden', maxWidth: 1680, justifyContent: 'center' }}>
          {anteriores.map(l => <SeloLancamento key={l.id} l={l} c={c} />)}
        </div>
      )}
    </div>
  );
}

function MetaBarra({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  if (v.meta <= 0) return <Aviso texto={SEM_META} c={c} />;
  const mostrarMeta = opcao<boolean>(tela, 'mostrar_meta');
  return (
    <div style={centro}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <Percentual fracao={v.fracao} style={{ fontSize: 280, fontWeight: 800, lineHeight: 1, letterSpacing: -6, color: v.batida ? c.ok : c.texto }} />
      <div style={{ width: 1400, margin: '60px 0 40px' }}>
        <Barra fracao={v.fracao} c={c} altura={56} cor={v.batida ? c.ok : undefined} />
      </div>
      <div style={{ fontSize: 50, color: c.suave }}>
        {mostrarMeta
          ? <><Moeda v={v.recebido} style={{ color: c.texto, fontWeight: 700 }} /> de {moedaTv(v.meta)}</>
          : v.batida
            ? 'Meta batida!'
            : <>Faltam <Moeda v={v.falta} bomQuando="desce" style={{ color: c.texto, fontWeight: 700 }} /></>}
      </div>
    </div>
  );
}

function Anel({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  if (v.meta <= 0) return <Aviso texto={SEM_META} c={c} />;
  const mostrarMeta = opcao<boolean>(tela, 'mostrar_meta');
  const r = 300;
  const volta = 2 * Math.PI * r;
  const cheio = Math.min(1, v.fracao);
  return (
    <div style={{ ...centro, flexDirection: 'row', gap: 140 }}>
      <div style={{ position: 'relative', width: 700, height: 700 }}>
        <svg width={700} height={700} viewBox="0 0 700 700" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={350} cy={350} r={r} fill="none" stroke={c.trilho} strokeWidth={52} />
          <circle
            cx={350} cy={350} r={r} fill="none" stroke={v.batida ? c.ok : c.destaque} strokeWidth={52}
            strokeLinecap="round" strokeDasharray={volta} strokeDashoffset={volta * (1 - cheio)}
            style={{ transition: `stroke-dashoffset ${DURACAO_MUDANCA_MS}ms ${CURVA}, stroke 700ms ease` }}
          />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 150, fontWeight: 800, letterSpacing: -3 }}>
          <Percentual fracao={v.fracao} />
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 56, alignItems: 'flex-start' }}>
        <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
        {mostrarMeta && <Rotulado rotulo="Recebido" c={c} tamanho={88}><Moeda v={v.recebido} caber={820} style={{ fontSize: 88 }} /></Rotulado>}
        {(mostrarMeta || !v.batida) && (
          <Rotulado rotulo={v.batida ? 'Acima da meta' : 'Falta'} c={c} tamanho={88} cor={v.batida ? c.ok : c.destaque}>
            <Moeda v={v.batida ? v.recebido - v.meta : v.falta} bomQuando={v.batida ? 'sobe' : 'desce'} caber={820} style={{ fontSize: 88 }} />
          </Rotulado>
        )}
        {!mostrarMeta && v.batida && <div style={{ fontSize: 72, fontWeight: 800, color: c.ok }}>Meta batida!</div>}
      </div>
    </div>
  );
}

function Hoje({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  if (v.hoje.alvo <= 0) return <Aviso texto={SEM_META} c={c} />;
  const bateu = v.hoje.recebido >= v.hoje.alvo;
  const propria = alvoDoDiaProprio(tela) != null;
  // Pedido de 27/10: a META e o ATINGIDO em destaque, lado a lado, e a barra embaixo.
  return (
    <div style={centro}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <div style={{ display: 'flex', gap: 48, width: '100%', marginTop: 8 }}>
        <Bloco c={c} rotulo={propria ? 'Meta de hoje · definida pela liderança' : 'Meta de hoje'}>
          <Moeda v={v.hoje.alvo} caber={720} style={{ fontSize: 128, fontWeight: 800, letterSpacing: -2 }} />
        </Bloco>
        <Bloco c={c} rotulo="Recebido hoje" destaque={bateu ? c.ok : c.destaque}>
          <Moeda v={v.hoje.recebido} caber={720} style={{ fontSize: 128, fontWeight: 800, letterSpacing: -2, color: bateu ? c.ok : c.destaque }} />
        </Bloco>
      </div>
      <div style={{ width: '100%', marginTop: 56 }}>
        <BarraDeProgresso fracao={v.hoje.fracao} c={c} batida={bateu} />
      </div>
      <div style={{ marginTop: 28, fontSize: 52, fontWeight: 700, color: bateu ? c.ok : c.texto }}>
        {bateu
          ? <>Meta de hoje batida! <Moeda v={v.hoje.recebido - v.hoje.alvo} /> acima</>
          : <>Faltam <Moeda v={v.hoje.falta} bomQuando="desce" /> para a meta de hoje</>}
      </div>
    </div>
  );
}

/** Um número com rótulo, num cartão. A borda de cima leva a cor do número. */
function Bloco({ c, rotulo, destaque, children }: { c: Cores; rotulo: string; destaque?: string; children: ReactNode }) {
  return (
    <div style={{
      flex: 1, minWidth: 0, padding: '44px 36px 48px', borderRadius: 40, background: c.linha,
      borderTop: `8px solid ${destaque ?? c.trilho}`, textAlign: 'center',
      transition: 'border-color 700ms ease',
    }}>
      <div style={{ fontSize: 38, fontWeight: 600, color: c.suave, marginBottom: 14 }}>{rotulo}</div>
      <div style={{ lineHeight: 1.05 }}>{children}</div>
    </div>
  );
}

/**
 * A barra de progresso grande: trilho com marcas de 25/50/75%, preenchimento
 * em degradê com brilho, e o percentual na ponta do preenchimento.
 */
function BarraDeProgresso({ fracao, c, batida }: { fracao: number; c: Cores; batida: boolean }) {
  const largura = Math.min(100, Math.max(0, fracao * 100));
  const fim = batida ? c.ok : c.destaque;
  return (
    <div style={{ position: 'relative', height: 84, borderRadius: 84, background: c.trilho, overflow: 'hidden' }}>
      {[25, 50, 75].map(m => (
        <span key={m} style={{ position: 'absolute', left: `${m}%`, top: 18, bottom: 18, width: 3, borderRadius: 3, background: c.linha }} />
      ))}
      <div style={{
        position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(largura, 9)}%`,
        borderRadius: 84,
        background: `linear-gradient(90deg, ${fim}66 0%, ${fim} 100%)`,
        boxShadow: `0 0 40px ${fim}55`,
        transition: `width ${DURACAO_MUDANCA_MS}ms ${CURVA}, background 700ms ease`,
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 28,
      }}>
        <span style={{ position: 'absolute', inset: '8px 16px auto', height: 22, borderRadius: 22, background: 'rgba(255,255,255,.18)' }} />
        <Percentual fracao={fracao} style={{ position: 'relative', fontSize: 50, fontWeight: 800, color: '#0b1220' }} />
      </div>
    </div>
  );
}

function Ritmo({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  if (v.meta <= 0) return <Aviso texto={SEM_META} c={c} />;
  const fracaoProj = v.meta > 0 ? v.projecao / v.meta : 0;
  const chega = fracaoProj >= 1;
  return (
    <div style={centro}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <div style={{ display: 'flex', gap: 120, alignItems: 'stretch', marginTop: 20 }}>
        <div style={{ width: 760, padding: '56px 40px', borderRadius: 40, background: c.linha, textAlign: 'center' }}>
          <div style={{ fontSize: 36, color: c.suave, marginBottom: 20 }}>
            {v.batida ? 'Meta batida' : 'Precisamos por dia útil'}
          </div>
          <Moeda v={v.batida ? 0 : v.ritmo} caber={680} style={{ fontSize: 112, fontWeight: 800, color: v.batida ? c.ok : c.destaque, letterSpacing: -3 }} />
          <div style={{ fontSize: 32, color: c.suave, marginTop: 20 }}>
            {v.diasRestantes} {v.diasRestantes === 1 ? 'dia útil restante' : 'dias úteis restantes'}
          </div>
        </div>
        <div style={{ width: 760, padding: '56px 40px', borderRadius: 40, background: c.linha, textAlign: 'center' }}>
          <div style={{ fontSize: 36, color: c.suave, marginBottom: 20 }}>No ritmo atual, o mês fecha em</div>
          <Moeda v={v.projecao} caber={680} style={{ fontSize: 112, fontWeight: 800, letterSpacing: -3 }} />
          <div style={{ fontSize: 36, marginTop: 20, fontWeight: 600, color: chega ? c.ok : c.alerta }}>
            {percentualTv(fracaoProj)} da meta
          </div>
        </div>
      </div>
    </div>
  );
}

/*
 * «Projeção» (03/12/2026, ticket #22): o topo do Painel do Líder na parede.
 * «92,4% do ritmo da meta», na cor da projeção (`corProjecao`, a mesma do
 * painel), a faixa de quartil da aba Metas e a régua com as faixas. A régua
 * vai até 130% (`ESCALA` do painel) e o traço marca 100% = no ritmo da meta.
 */
const ESCALA_PROJECAO = 130;

function Projecao({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  const p = projecaoDaVisao(v);
  if (!p) return <Aviso texto={SEM_META} c={c} />;
  const mostrarMeta = opcao<boolean>(tela, 'mostrar_meta');
  const cor = corProjecao(p.pct);
  const corFaixa = p.quartil ? COR_QUARTIL[p.quartil.quartil] ?? c.destaque : c.destaque;
  const frente = p.diferenca >= 0;

  // Quatro cartões do mesmo tamanho: cabem no palco com a régua e o número.
  // A diferença vai sem sinal: o rótulo e a cor já dizem se é a mais ou a menos.
  const cartoes: { rotulo: string; valor: number; cor?: string }[] = p.fechado
    ? [
      { rotulo: 'Recebido', valor: v.recebido },
      { rotulo: 'Meta do mês', valor: v.meta },
      { rotulo: v.recebido >= v.meta ? 'Acima da meta' : 'Abaixo da meta', valor: Math.abs(v.recebido - v.meta),
        cor: v.recebido >= v.meta ? c.ok : c.alerta },
    ]
    : [
      { rotulo: 'Deveria ter', valor: p.esperado },
      { rotulo: 'Recebido', valor: v.recebido },
      { rotulo: frente ? 'À frente' : 'Atrás do ritmo', valor: Math.abs(p.diferenca), cor: frente ? c.ok : c.alerta },
      { rotulo: 'O mês fecha em', valor: v.projecao, cor },
    ];

  return (
    <div style={centro}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 36 }}>
        <PctDaMeta pct={p.pctExato} style={{ fontSize: 190, fontWeight: 800, lineHeight: 1, letterSpacing: -5, color: cor }} />
        <span style={{ fontSize: 54, fontWeight: 600, color: c.suave }}>{p.fechado ? 'da meta' : 'do ritmo da meta'}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginTop: 18, fontSize: 34, color: c.suave }}>
        {p.quartil && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 14, padding: '8px 28px', borderRadius: 60,
            background: corFaixa + '26', color: corFaixa, fontSize: 38, fontWeight: 700,
            transition: 'background 700ms ease, color 700ms ease',
          }}>
            <span style={{ width: 18, height: 18, borderRadius: 18, background: corFaixa }} />
            {p.quartil.quartil}º quartil
          </span>
        )}
        <span>{v.diasDecorridos} de {v.diasUteis} dias úteis trabalhados</span>
      </div>

      <div style={{ width: '100%', marginTop: 28 }}>
        <ReguaDosQuartis pct={p.pct} quartis={v.quartis} cor={cor} c={c} />
      </div>

      {mostrarMeta && (
        <div style={{ display: 'flex', gap: 32, width: '100%', marginTop: 32 }}>
          {cartoes.map((k, i) => (
            <Bloco key={i} c={c} rotulo={k.rotulo} destaque={k.cor}>
              <Moeda v={k.valor} caber={p.fechado ? 440 : 310}
                style={{ fontSize: 64, fontWeight: 800, letterSpacing: -2, color: k.cor }} />
            </Bloco>
          ))}
        </div>
      )}
    </div>
  );
}

/** «92,4%»: uma casa, cortada para baixo — como o painel escreve. Anima quando muda. */
function PctDaMeta({ pct, style }: { pct: number; style?: CSSProperties }) {
  const { valor, mudanca } = useContador(Math.round(pct * 100) / 100);
  return <span style={{ ...style, ...brilho(mudanca, 'sobe'), transition: 'color 700ms ease' }}>{formatarPctDaMeta(valor)}</span>;
}

/** A régua do painel: as faixas dos quartis no trilho, o preenchimento e o traço dos 100%. */
function ReguaDosQuartis({ pct, quartis, cor, c }: { pct: number; quartis: VisaoTv['quartis']; cor: string; c: Cores }) {
  const asc = [...quartis].sort((a, b) => a.min_pct - b.min_pct);
  const faixas = asc.map((q, i) => ({
    quartil: q.quartil,
    de: Math.min(Math.max(0, q.min_pct), ESCALA_PROJECAO),
    ate: Math.min(asc[i + 1]?.min_pct ?? ESCALA_PROJECAO, ESCALA_PROJECAO),
  }));
  const pos = Math.max(0, Math.min(100, (pct / ESCALA_PROJECAO) * 100));
  const cem = (100 / ESCALA_PROJECAO) * 100;
  const altura = 64;
  return (
    <div style={{ position: 'relative', paddingTop: 52 }}>
      {faixas.map(f => (
        <span key={f.quartil} style={{
          position: 'absolute', top: 0, left: `${(f.de / ESCALA_PROJECAO) * 100}%`, width: `${((f.ate - f.de) / ESCALA_PROJECAO) * 100}%`,
          textAlign: 'center', fontSize: 26, fontWeight: 600, color: COR_QUARTIL[f.quartil] ?? c.suave, whiteSpace: 'nowrap',
        }}>
          {f.quartil}º · {f.de}%
        </span>
      ))}
      <div style={{ position: 'relative', height: altura, borderRadius: altura, background: c.trilho, overflow: 'hidden' }}>
        {faixas.map(f => (
          <span key={f.quartil} style={{
            position: 'absolute', top: 0, bottom: 0,
            left: `${(f.de / ESCALA_PROJECAO) * 100}%`, width: `${((f.ate - f.de) / ESCALA_PROJECAO) * 100}%`,
            background: (COR_QUARTIL[f.quartil] ?? c.destaque) + '30',
          }} />
        ))}
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pos}%`, borderRadius: altura,
          background: `linear-gradient(90deg, ${cor}88 0%, ${cor} 100%)`, boxShadow: `0 0 36px ${cor}66`,
          transition: `width ${DURACAO_MUDANCA_MS}ms ${CURVA}, background 700ms ease`,
        }} />
      </div>
      {/* 100% = no ritmo da meta */}
      <span style={{ position: 'absolute', left: `${cem}%`, top: 40, bottom: -12, width: 4, borderRadius: 4, background: c.texto, opacity: 0.55 }} />
    </div>
  );
}

function Placar({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  if (v.meta <= 0) return <Aviso texto={SEM_META} c={c} />;
  // Refeito em 27/10: três caixas lado a lado cortavam o número com centavos.
  // Agora o recebido manda, em cima; meta e falta embaixo; a barra fecha.
  return (
    <div style={centro}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <div style={{ fontSize: 40, fontWeight: 600, color: c.suave }}>Recebido no mês</div>
      <Moeda v={v.recebido} caber={1600} style={{ fontSize: 190, fontWeight: 800, lineHeight: 1.05, letterSpacing: -4, color: v.batida ? c.ok : c.texto }} />
      <div style={{ display: 'flex', gap: 48, width: '100%', marginTop: 40 }}>
        <Bloco c={c} rotulo="Meta do mês">
          <Moeda v={v.meta} caber={720} style={{ fontSize: 96, fontWeight: 800, letterSpacing: -2 }} />
        </Bloco>
        <Bloco c={c} rotulo={v.batida ? 'Acima da meta' : 'Falta para a meta'} destaque={v.batida ? c.ok : c.destaque}>
          <Moeda v={v.batida ? v.recebido - v.meta : v.falta} bomQuando={v.batida ? 'sobe' : 'desce'} caber={720}
            style={{ fontSize: 96, fontWeight: 800, letterSpacing: -2, color: v.batida ? c.ok : c.destaque }} />
        </Bloco>
      </div>
      <div style={{ width: '100%', marginTop: 40 }}>
        <BarraDeProgresso fracao={v.fracao} c={c} batida={v.batida} />
      </div>
    </div>
  );
}

// ── O gráfico ────────────────────────────────────────────────────────────────

const MOEDA_CURTA = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Eixo do gráfico: «R$ 250 mil», «R$ 1,2 mi». */
function moedaCurta(v: number): string {
  if (v >= 1_000_000) return `R$ ${MOEDA_CURTA.format(v / 1_000_000)} mi`;
  if (v >= 1_000) return `R$ ${MOEDA_CURTA.format(v / 1_000)} mil`;
  return `R$ ${MOEDA_CURTA.format(v)}`;
}

/** Os pontos da curva andam até os novos no mesmo compasso dos números. */
function useSerieAnimada(alvo: { dia: number; valor: number }[]): { dia: number; valor: number }[] {
  const [atual, setAtual] = useState(alvo);
  const ref = useRef(alvo);
  const chave = alvo.map(p => `${p.dia}:${p.valor}`).join('|');

  useEffect(() => {
    const de = ref.current;
    const para = alvo;
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduzido) { ref.current = para; setAtual(para); return; }
    const inicio = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / DURACAO_MUDANCA_MS);
      const k = entraESai(t);
      // Ponto novo (dia que entrou agora) nasce do último ponto antigo.
      const base = de[de.length - 1]?.valor ?? 0;
      const v = para.map((p, i) => ({ dia: p.dia, valor: (de[i]?.valor ?? base) + (p.valor - (de[i]?.valor ?? base)) * k }));
      ref.current = v;
      setAtual(v);
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  return atual;
}

function Grafico({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  const mostrarMeta = opcao<boolean>(tela, 'mostrar_meta') && v.meta > 0;
  const pontos = useSerieAnimada(v.serie);

  const L = 1680, A = 680;                 // a área do gráfico
  const esq = 190, dir = 60, cima = 40, baixo = 64;
  const w = L - esq - dir, h = A - cima - baixo;
  const teto = Math.max(mostrarMeta ? v.meta : 0, v.recebido, 1) * 1.1;
  const x = (dia: number) => esq + (dia / Math.max(1, v.diasNoMes)) * w;
  const y = (valor: number) => cima + h - (Math.max(0, valor) / teto) * h;

  const linha = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(p.dia).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ');
  const ultimo = pontos[pontos.length - 1] ?? { dia: 0, valor: 0 };
  const area = `${linha} L${x(ultimo.dia).toFixed(1)},${y(0)} L${x(0)},${y(0)} Z`;
  const marcas = [0.25, 0.5, 0.75, 1].map(f => teto / 1.1 * f);
  const diasEixo = [1, 5, 10, 15, 20, 25, v.diasNoMes].filter((d, i, a) => d <= v.diasNoMes && a.indexOf(d) === i);
  const idGrad = `tv-graf-${c.destaque.slice(1)}`;

  return (
    <div style={{ ...centro, justifyContent: 'flex-start', top: 140 }}>
      <div style={{ width: '100%', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ fontSize: 46, fontWeight: 700, color: c.suave }}>{opcao<string>(tela, 'titulo')}</div>
        <div style={{ fontSize: 52, fontWeight: 800 }}>
          <Moeda v={v.recebido} />
          {mostrarMeta && <span style={{ color: c.suave, fontWeight: 600, fontSize: 40 }}> · <Percentual fracao={v.fracao} /> da meta</span>}
        </div>
      </div>
      <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id={idGrad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.destaque} stopOpacity={0.45} />
            <stop offset="100%" stopColor={c.destaque} stopOpacity={0} />
          </linearGradient>
          {/* Na primeira vez, a curva se desenha da esquerda para a direita. */}
          <clipPath id={`${idGrad}-entrada`}>
            <rect x={0} y={-50} width={L} height={A + 100} style={{ transformOrigin: 'left', animation: `tv2-desenha 1800ms ${CURVA} both` }} />
          </clipPath>
        </defs>

        {marcas.map(m => (
          <g key={m}>
            <line x1={esq} x2={L - dir} y1={y(m)} y2={y(m)} stroke={c.linha} strokeWidth={2} />
            <text x={esq - 20} y={y(m) + 10} textAnchor="end" fontSize={28} fill={c.suave}>{moedaCurta(m)}</text>
          </g>
        ))}
        {diasEixo.map(d => (
          <text key={d} x={x(d)} y={A - 16} textAnchor="middle" fontSize={28} fill={c.suave}>{d}</text>
        ))}

        {mostrarMeta && (
          <>
            {/* O ritmo ideal: de zero à meta no último dia. */}
            <line x1={x(0)} y1={y(0)} x2={x(v.diasNoMes)} y2={y(v.meta)} stroke={c.suave} strokeWidth={3} strokeDasharray="4 14" strokeLinecap="round" opacity={0.7} />
            <line x1={esq} x2={L - dir} y1={y(v.meta)} y2={y(v.meta)} stroke={c.alerta} strokeWidth={4} strokeDasharray="18 12" />
            <text x={L - dir} y={y(v.meta) - 16} textAnchor="end" fontSize={32} fontWeight={700} fill={c.alerta}>Meta {moedaTv(v.meta)}</text>
          </>
        )}

        <g clipPath={`url(#${idGrad}-entrada)`}>
          <path d={area} fill={`url(#${idGrad})`} />
          <path d={linha} fill="none" stroke={v.batida ? c.ok : c.destaque} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round"
            style={{ transition: 'stroke 700ms ease' }} />
          <circle cx={x(ultimo.dia)} cy={y(ultimo.valor)} r={26} fill={c.destaque} opacity={0.25}>
            <animate attributeName="r" values="18;34;18" dur="2.4s" repeatCount="indefinite" />
          </circle>
          <circle cx={x(ultimo.dia)} cy={y(ultimo.valor)} r={13} fill={v.batida ? c.ok : c.destaque} stroke={c.fundo} strokeWidth={5} />
        </g>
      </svg>
      <style>{'@keyframes tv2-desenha { from { transform: scaleX(0); } to { transform: scaleX(1); } }'}</style>
    </div>
  );
}

const MEDALHA = ['#f5c542', '#a9b4c4', '#d6935a'];

/**
 * Debaixo do título, o que a tela compara quando não é o óbvio: projeção e
 * equipe contra equipe (30/10/2026).
 */
function Subtitulo({ r, c, titulo }: { r: RankingNaTela; c: Cores; titulo: string }) {
  // O que o título já diz não se repete embaixo.
  const jaDiz = (s: string) => titulo.toLowerCase().includes(s.toLowerCase());
  const partes = [
    r.deEquipes && !jaDiz('equipe') ? 'Equipe contra equipe' : '',
    r.projecao && !jaDiz('proje') ? 'Projeção de fechamento no ritmo atual' : '',
    // Desde 06/11/2026 a projeção ordena pelo % da meta de cada um.
    r.projecao ? 'Pelo % da meta' : '',
  ].filter(Boolean);
  if (!partes.length) return null;
  return <div style={{ fontSize: 32, color: c.suave, marginTop: -12, marginBottom: 20, textAlign: 'center' }}>{partes.join(' · ')}</div>;
}

/** «87,4% da meta» de uma equipe; nada quando ela não tem meta. */
function DaMeta({ item, c, tamanho }: { item: ItemDoRanking; c: Cores; tamanho: number }) {
  if (!item.meta) return null;
  const f = item.valor / item.meta;
  return <span style={{ fontSize: tamanho, fontWeight: 700, color: f >= 1 ? c.ok : c.destaque }}>{percentualTv(f)} da meta</span>;
}

function Podio({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  const r = rankingDaTela(v, tela);
  if (!r.itens.length) return <Aviso texto={r.motivo} c={c} />;
  const mostrar = opcao<boolean>(tela, 'mostrar_valor');
  // 2º, 1º, 3º — o primeiro no meio e mais alto.
  return <PodioVivo top={r.itens.slice(0, 3)} r={r} tela={tela} c={c} mostrar={mostrar} />;
}

function PodioVivo({ top, r, tela, c, mostrar }: { top: ItemDoRanking[]; r: RankingNaTela; tela: TelaDoPainel; c: Cores; mostrar: boolean }) {
  const caixa = useDeslizar(top.map(p => p.id).join(','));
  const ordem = [1, 0, 2].filter(i => top[i]);
  // Com o «% da meta» (equipes, projeção) cada coluna ganha uma linha: os
  // degraus baixam, senão o título sobe por cima do cabeçalho.
  const altura = top.some(p => p.meta != null) ? [200, 140, 100] : [280, 200, 150];
  return (
    <div style={{ ...centro, justifyContent: 'flex-end', paddingBottom: 0 }}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <Subtitulo r={r} c={c} titulo={opcao<string>(tela, 'titulo')} />
      <div ref={caixa} style={{ display: 'flex', alignItems: 'flex-end', gap: 56, marginTop: 'auto' }}>
        {ordem.map(i => {
          const p = top[i];
          return (
            <div key={p.id} data-flip={p.id} style={{ width: 460, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Foto nome={p.nome} foto={p.foto} tamanho={i === 0 ? 190 : 150} c={c} borda={MEDALHA[i]} />
              <div style={{ fontSize: i === 0 ? 52 : 44, fontWeight: 700, marginTop: 24, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 460 }}>
                {nomeDoItem(p, r.deEquipes)}
              </div>
              {mostrar && <Moeda v={p.valor} caber={440} style={{ fontSize: 40, color: c.suave, marginTop: 6 }} />}
              <DaMeta item={p} c={c} tamanho={32} />
              <div style={{
                width: '100%', height: altura[i], marginTop: 28, borderRadius: '28px 28px 0 0',
                transition: `height 1600ms ${CURVA}`,
                background: `linear-gradient(180deg, ${MEDALHA[i]}55, ${MEDALHA[i]}14)`,
                display: 'flex', justifyContent: 'center', paddingTop: 20,
                fontSize: Math.min(100, altura[i] - 30), lineHeight: 1, fontWeight: 800, color: MEDALHA[i],
              }}>
                {i + 1}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Lista({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  const qtd = Number(opcao<string>(tela, 'quantidade')) || 5;
  const r = rankingDaTela(v, tela);
  if (!r.itens.length) return <Aviso texto={r.motivo} c={c} />;
  return <ListaViva pessoas={r.itens.slice(0, qtd)} r={r} tela={tela} c={c} />;
}

function ListaViva({ pessoas, r, tela, c }: { pessoas: ItemDoRanking[]; r: RankingNaTela; tela: TelaDoPainel; c: Cores }) {
  const caixa = useDeslizar(pessoas.map(p => p.id).join(','));
  const mostrar = opcao<boolean>(tela, 'mostrar_valor');
  const duasColunas = pessoas.length > 5;
  const linha = duasColunas ? 112 : 124;
  return (
    <div style={{ ...centro, top: 140, justifyContent: 'flex-start' }}>
      <Titulo texto={opcao<string>(tela, 'titulo')} c={c} />
      <Subtitulo r={r} c={c} titulo={opcao<string>(tela, 'titulo')} />
      <div ref={caixa} style={{
        display: 'grid', width: '100%', gap: '18px 56px',
        gridTemplateColumns: duasColunas ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
        gridAutoFlow: duasColunas ? 'column' : 'row',
        gridTemplateRows: `repeat(${duasColunas ? 5 : pessoas.length}, ${linha}px)`,
        maxWidth: duasColunas ? undefined : 1300,
      }}>
        {pessoas.map((p, i) => (
          <div key={p.id} data-flip={p.id} style={{
            transition: 'background 900ms ease',
            display: 'flex', alignItems: 'center', gap: duasColunas ? 22 : 32, padding: duasColunas ? '0 24px' : '0 40px',
            borderRadius: 28, background: i < 3 ? c.linha : 'transparent',
            borderBottom: i < 3 ? undefined : `2px solid ${c.linha}`,
          }}>
            <div style={{ width: duasColunas ? 60 : 72, fontSize: duasColunas ? 48 : 56, fontWeight: 800, color: i < 3 ? MEDALHA[i] : c.suave, textAlign: 'center' }}>{i + 1}</div>
            <Foto nome={p.nome} foto={p.foto} tamanho={duasColunas ? 72 : 92} c={c} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: duasColunas ? 40 : 48, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {nomeDoItem(p, r.deEquipes)}
              </div>
              {p.meta != null && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 6 }}>
                  <div style={{ flex: 1 }}><Barra fracao={p.valor / p.meta} c={c} altura={12} cor={p.valor >= p.meta ? c.ok : undefined} /></div>
                  <DaMeta item={p} c={c} tamanho={duasColunas ? 24 : 28} />
                </div>
              )}
            </div>
            {mostrar && <Moeda v={p.valor} style={{ fontSize: duasColunas ? 38 : 48, fontWeight: 700 }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Ranking de equipes (06/11/2026) ──────────────────────────────────────────

/**
 * Equipe contra equipe, uma linha por equipe. A barra é o % da meta quando ele
 * aparece; desligado (ou sem meta), é a distância para a equipe da frente.
 *
 * «Mostrar o valor» desligado esconde todo R$ da tela — o recebido E a meta:
 * com a meta e o %, o recebido sai numa conta (mesma regra de MOSTRAR_META).
 */
function RankingEquipes({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  const r = equipesDaTela(v, tela);
  if (!r.itens.length) return <Aviso texto={r.motivo} c={c} />;
  return <RankingEquipesVivo r={r} tela={tela} c={c} />;
}

function RankingEquipesVivo({ r, tela, c }: { r: EquipesNaTela; tela: TelaDoPainel; c: Cores }) {
  const caixa = useDeslizar(r.itens.map(e => e.id).join(','));
  const mostrarValor = opcao<boolean>(tela, 'mostrar_valor');
  const mostrarMeta = opcao<boolean>(tela, 'mostrar_meta');
  const mostrarPrimeiro = opcao<boolean>(tela, 'mostrar_destaque');
  const titulo = opcao<string>(tela, 'titulo');

  const n = r.itens.length;
  const gap = n > 5 ? 12 : 20;
  // A altura que sobra embaixo do título, dividida pelas equipes (com teto:
  // duas equipes não viram duas faixas de 300 px).
  const linha = Math.min(170, Math.floor((640 - (n - 1) * gap) / n));
  const compacta = linha < 110;
  const maior = Math.max(1, ...r.itens.map(e => e.valor));
  const subtitulo = [
    r.projecao && !titulo.toLowerCase().includes('proje') ? 'Projeção de fechamento no ritmo atual' : '',
    r.porMeta ? 'Pelo % da meta' : '',
  ].filter(Boolean).join(' · ');

  return (
    <div style={{ ...centro, top: 140, justifyContent: 'flex-start' }}>
      <Titulo texto={titulo} c={c} />
      {subtitulo && <div style={{ fontSize: 32, color: c.suave, marginTop: -12, marginBottom: 20, textAlign: 'center' }}>{subtitulo}</div>}
      <div ref={caixa} style={{ display: 'flex', flexDirection: 'column', gap, width: '100%' }}>
        {r.itens.map((e, i) => {
          const comMeta = mostrarMeta && e.fracao != null;
          const fracaoBarra = comMeta ? (e.fracao as number) : e.valor / maior;
          const batida = comMeta && (e.fracao as number) >= 1;
          return (
            <div key={e.id} data-flip={e.id} style={{
              height: linha, flexShrink: 0, display: 'flex', alignItems: 'center',
              gap: compacta ? 24 : 36, padding: compacta ? '0 28px' : '0 44px', borderRadius: compacta ? 24 : 32,
              background: i === 0 ? c.linha : 'transparent',
              border: `2px solid ${i < 3 ? `${MEDALHA[i]}66` : c.linha}`,
              transition: 'background 900ms ease',
            }}>
              <div style={{
                width: compacta ? 64 : 96, height: compacta ? 64 : 96, borderRadius: '50%', flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: compacta ? 38 : 56, fontWeight: 800,
                color: i < 3 ? '#0b1220' : c.suave, background: i < 3 ? MEDALHA[i] : c.trilho,
              }}>
                {i + 1}
              </div>

              {/* O nome manda na linha de cima: o % encosta à direita e nunca o espreme. */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 20 }}>
                  <span style={{
                    flex: 1, minWidth: 0, fontSize: compacta ? 34 : 48, fontWeight: 700, lineHeight: 1.2,
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {e.nome}
                  </span>
                  {mostrarMeta && (
                    <span style={{ fontSize: compacta ? 26 : 30, color: c.suave, whiteSpace: 'nowrap', flexShrink: 0 }}>
                      {e.fracao == null ? 'sem meta'
                        : <><b style={{ color: batida ? c.ok : c.destaque }}><Percentual fracao={e.fracao} /></b> da meta</>}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: compacta ? 6 : 16 }}>
                  <div style={{ flex: 1 }}>
                    <Barra fracao={fracaoBarra} c={c} altura={compacta ? 12 : 22} cor={batida ? c.ok : undefined} />
                  </div>
                  {/* Na linha compacta não cabe: fica só o %. */}
                  {!compacta && mostrarMeta && mostrarValor && e.meta != null && (
                    <span style={{ fontSize: 26, color: c.suave, whiteSpace: 'nowrap', flexShrink: 0 }}>
                      meta {moedaTv(e.meta)}
                    </span>
                  )}
                </div>
              </div>

              {/* As colunas da direita têm largura fixa: as barras de todas as linhas começam e terminam juntas. */}
              {mostrarPrimeiro && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, width: compacta ? 290 : 370, flexShrink: 0 }}>
                  {e.primeiro && (
                    <>
                      <Foto nome={e.primeiro.nome} foto={e.primeiro.foto} tamanho={compacta ? 52 : 76} c={c} />
                      <div style={{ minWidth: 0 }}>
                        {!compacta && <div style={{ fontSize: 26, color: c.suave }}>1º da equipe</div>}
                        <div style={{ fontSize: compacta ? 30 : 32, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {nomeCurto(e.primeiro.nome)}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {mostrarValor && (
                <div style={{ width: compacta ? 330 : 340, flexShrink: 0, textAlign: 'right' }}>
                  <Moeda v={e.valor} caber={compacta ? 330 : 340} style={{ fontSize: compacta ? 44 : 54, fontWeight: 800 }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {r.fora > 0 && (
        <div style={{ fontSize: 26, color: c.suave, marginTop: 14 }}>
          + {r.fora} {r.fora === 1 ? 'equipe' : 'equipes'} fora da tela — no máximo {MAX_EQUIPES_NA_TELA} por tela
        </div>
      )}
    </div>
  );
}

// ── Ranking de quitação (30/10/2026; destaques e equipes em 11/11/2026) ─────

/** «3 quitações» ou «3 cartões», pela modalidade do ranking (20261216120000). */
const textoDaContagem = (modalidade: Modalidade) => (n: number) => contagemTexto(modalidade, n);

/**
 * A aba do Analítico na parede, lida pelo MESMO leitor (`quitacaoDaTela` →
 * `normalizarRanking`): pódio com a altura proporcional ao que ordena (valor
 * ou quantidade), depois do pódio a zona de prêmio e, fora dela, quanto falta
 * para passar quem está acima. Com destaques do mês ligados, eles entram numa
 * faixa no alto e o resto encolhe para caber.
 */
function Quitacao({ v, tela, c }: { v: VisaoTv; tela: TelaDoPainel; c: Cores }) {
  const q = quitacaoDaTela(v, opcao<string>(tela, 'equipe_id'));
  if (q.motivo) return <Aviso texto={q.motivo} c={c} />;
  const destaques = opcao<boolean>(tela, 'destaques') !== false ? q.categorias.slice(0, 4) : [];
  const compacto = destaques.length > 0;
  const porQtd = q.criterio === 'quantidade';
  const quitacoesTexto = textoDaContagem(q.modalidade);
  const medida = (p: QuitacaoLinha) => (porQtd ? p.quitacoes : p.valor);
  const maior = Math.max(1, ...q.podio.map(medida));
  const ordem = [1, 0, 2].filter(i => q.podio[i]);
  // O título padrão da cena acompanha o ranking do setor; título próprio fica.
  const tituloDaCena = opcao<string>(tela, 'titulo');
  const tituloDoRanking = q.modalidade === 'cartao' && (!tituloDaCena || tituloDaCena.trim() === 'Ranking de quitação')
    ? vocabulario('cartao').nome : tituloDaCena;
  const titulo = [tituloDoRanking, q.disputaNome].filter(Boolean).join(' · ');
  const linhas = [...q.premiados, ...q.perseguindo].sort((a, b) => a.posicao - b.posicao);
  const fimDaZona = q.premiadas >= 3 ? q.premiadas : 0;
  return (
    <div style={{ ...centro, top: 140, justifyContent: 'flex-start' }}>
      <Titulo texto={titulo} c={c} />
      {compacto && (
        <div style={{ display: 'flex', gap: 20, width: '100%', marginBottom: 24, flexShrink: 0 }}>
          {destaques.map(k => <DestaqueQuitacao key={k.id} k={k} c={c} modalidade={q.modalidade} />)}
        </div>
      )}
      <div style={{ display: 'flex', gap: 48, width: '100%', flex: 1, minHeight: 0 }}>
        <div style={{ flex: '0 0 860px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 24 }}>
          {ordem.map(i => {
            const p = q.podio[i];
            const foto = compacto ? (i === 0 ? 120 : 100) : (i === 0 ? 150 : 124);
            return (
              <div key={p.id} style={{ width: 280, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Foto nome={p.nome} foto={p.foto} tamanho={foto} c={c} borda={MEDALHA[i]} />
                <div style={{ fontSize: compacto ? 36 : (i === 0 ? 42 : 36), fontWeight: 700, marginTop: 12, maxWidth: 280, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {nomeCurto(p.nome)}
                </div>
                <div style={{ fontSize: compacto ? 30 : 32, fontWeight: 700, marginTop: 2 }}>{porQtd ? quitacoesTexto(p.quitacoes) : moedaTv(p.valor)}</div>
                <div style={{ fontSize: 24, color: c.suave }}>{porQtd ? moedaTv(p.valor) : quitacoesTexto(p.quitacoes)}</div>
                <div style={{
                  width: '100%', marginTop: 12, borderRadius: '24px 24px 0 0',
                  height: (compacto ? 100 : 120) + Math.round((compacto ? 140 : 200) * (medida(p) / maior)),
                  background: `linear-gradient(180deg, ${MEDALHA[i]}55, ${MEDALHA[i]}14)`,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 12, gap: 8,
                }}>
                  <span style={{ fontSize: compacto ? 60 : 76, fontWeight: 800, lineHeight: 1, color: MEDALHA[i] }}>{p.posicao}</span>
                  {(p.premio != null || p.premioTexto) && <SeloPremio valor={p.premio} texto={p.premioTexto} c={c} />}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: compacto ? 8 : 10 }}>
          {linhas.map(p => (
            <Fragment key={p.id}>
              <LinhaQuitacao p={p} c={c} compacto={compacto} porQtd={porQtd} modalidade={q.modalidade}
                falta={'falta' in p ? (p as { falta: number }).falta : null} />
              {p.posicao === fimDaZona && linhas.some(l => l.posicao > fimDaZona) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 22, color: c.suave, flexShrink: 0 }}>
                  <span style={{ flex: 1, borderTop: `2px dashed ${c.trilho}` }} />
                  prêmio até o {fimDaZona}º
                  <span style={{ flex: 1, borderTop: `2px dashed ${c.trilho}` }} />
                </div>
              )}
            </Fragment>
          ))}
          {q.participantes > 10 && (
            <div style={{ fontSize: 24, color: c.suave, textAlign: 'right' }}>{q.participantes} pessoas no ranking</div>
          )}
        </div>
      </div>
    </div>
  );
}

const TITULO_DESTAQUE: Record<Modalidade, Record<string, string>> = {
  quitacao: { mais_quitacoes: 'Mais quitações', maior_valor: 'Maior valor', maior_quitacao: 'Maior quitação', equipe_campea: 'Equipe campeã' },
  cartao: { mais_quitacoes: 'Mais cartões', maior_valor: 'Maior valor', maior_quitacao: 'Maior cartão', equipe_campea: 'Equipe campeã' },
};

function DestaqueQuitacao({ k, c, modalidade }: { k: QuitacaoNaTela['categorias'][number]; c: Cores; modalidade: Modalidade }) {
  const w = k.vencedor;
  const quitacoesTexto = textoDaContagem(modalidade);
  const linha2 = !w ? 'Ninguém ainda'
    : k.id === 'maior_quitacao' ? `${moedaTv(w.valor)} ${modalidade === 'cartao' ? 'num cartão' : 'numa quitação'}`
    : k.id === 'mais_quitacoes' ? quitacoesTexto(w.quitacoes)
    : moedaTv(w.valor);
  const premio = [k.premio != null ? moedaTv(k.premio) : '', k.premio_texto ?? ''].filter(Boolean).join(' + ');
  return (
    <div style={{ flex: 1, minWidth: 0, height: 128, display: 'flex', alignItems: 'center', gap: 18, padding: '0 22px', borderRadius: 28, background: c.linha }}>
      {w && !w.equipe
        ? <Foto nome={w.nome} foto={w.foto_url} tamanho={76} c={c} borda={c.destaque} />
        : <div style={{ width: 76, height: 76, borderRadius: '50%', flexShrink: 0, background: c.fundo2, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 800, color: c.destaque }}>★</div>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: c.destaque, letterSpacing: 2, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {TITULO_DESTAQUE[modalidade][k.id] ?? k.titulo}
        </div>
        <div style={{ fontSize: 32, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w ? (w.equipe ? w.nome : nomeCurto(w.nome)) : '—'}</div>
        <div style={{ fontSize: 22, color: c.suave, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {linha2}{premio ? ` · ${premio}` : ''}
        </div>
      </div>
    </div>
  );
}

function SeloPremio({ valor, texto, c }: { valor: number | null; texto?: string | null; c: Cores }) {
  const fala = [valor != null ? moedaTv(valor) : '', texto ?? ''].filter(Boolean).join(' + ');
  return (
    <span style={{ fontSize: 24, fontWeight: 800, padding: '6px 16px', borderRadius: 999, background: c.ok, color: '#0b1220', whiteSpace: 'nowrap', maxWidth: 270, overflow: 'hidden', textOverflow: 'ellipsis' }}>
      {valor != null ? `Prêmio ${fala}` : fala}
    </span>
  );
}

function LinhaQuitacao({ p, c, falta, compacto, porQtd, modalidade }: {
  p: QuitacaoLinha; c: Cores; falta: number | null; compacto: boolean; porQtd: boolean; modalidade: Modalidade;
}) {
  const quitacoesTexto = textoDaContagem(modalidade);
  // Sete linhas têm de caber na altura da tela: tudo numa linha só, sem quebra.
  const umaLinha: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, height: compacto ? 66 : 88, padding: '0 22px', borderRadius: 24, background: c.linha, flexShrink: 0 }}>
      <span style={{ width: 52, fontSize: compacto ? 34 : 40, fontWeight: 800, color: c.suave, textAlign: 'center' }}>{p.posicao}</span>
      <Foto nome={p.nome} foto={p.foto} tamanho={compacto ? 48 : 60} c={c} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: compacto ? 30 : 34, fontWeight: 700, ...umaLinha }}>{nomeCurto(p.nome)}</div>
        <div style={{ fontSize: compacto ? 20 : 24, color: c.suave, ...umaLinha }}>
          {porQtd ? `${quitacoesTexto(p.quitacoes)} · ${moedaTv(p.valor)}` : `${moedaTv(p.valor)} · ${quitacoesTexto(p.quitacoes)}`}
        </div>
      </div>
      {(p.premio != null || p.premioTexto)
        ? <SeloPremio valor={p.premio} texto={p.premioTexto} c={c} />
        : p.abaixoMinimo
          ? <span style={{ fontSize: 22, color: c.suave }}>abaixo do mínimo</span>
          : falta != null && (
            <span style={{ fontSize: compacto ? 22 : 26, fontWeight: 700, color: c.alerta, textAlign: 'right', lineHeight: 1.15 }}>
              falta {porQtd ? quitacoesTexto(falta) : moedaTv(falta)}<br /><span style={{ fontWeight: 500, color: c.suave }}>para passar o {p.posicao - 1}º</span>
            </span>
          )}
    </div>
  );
}

/**
 * Onde a imagem ou o vídeo fica (16/11/2026): o «Tamanho na tela», centrado.
 * Menor que 100%, em volta aparece o fundo do tema do palco (nunca preto); no
 * «Preencher», a caixa ganha canto redondo e sombra para não parecer recortada.
 */
function caixaDaMidia(tela: TelaDoPainel): CSSProperties {
  const tamanho = opcao<number>(tela, 'tamanho');
  const preencher = opcao<string>(tela, 'ajuste') === 'cover';
  const menor = tamanho < 100;
  const margem = (100 - tamanho) / 2;
  return {
    position: 'absolute', left: `${margem}%`, top: `${margem}%`, width: `${tamanho}%`, height: `${tamanho}%`,
    objectFit: preencher ? 'cover' : 'contain',
    background: 'transparent',
    ...(menor && preencher ? { borderRadius: 28, boxShadow: '0 30px 80px rgba(0,0,0,.45)' } : {}),
  };
}

function Legenda({ tela }: { tela: TelaDoPainel }) {
  const legenda = opcao<string>(tela, 'legenda');
  if (!legenda) return null;
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, bottom: 0, padding: '120px 120px 70px',
      background: 'linear-gradient(transparent, rgba(0,0,0,.72))', color: '#fff',
      fontSize: 64, fontWeight: 700, textAlign: 'center',
    }}>
      {legenda}
    </div>
  );
}

function Imagem({ tela, c, url }: { tela: TelaDoPainel; c: Cores; url: string | null }) {
  if (!url) return <Aviso texto="Escolha uma imagem para esta tela." c={c} />;
  return (
    <>
      <img src={url} alt="" decoding="async" style={caixaDaMidia(tela)} />
      <Legenda tela={tela} />
    </>
  );
}

/**
 * O vídeo, com ou sem som. Navegador sem clique na página (o PC da TV recém
 * ligado) barra vídeo com som: aí toca mudo e solta o som no primeiro clique
 * ou tecla. Com «duração do arquivo» e rodízio andando, não volta ao começo —
 * para no último quadro até a próxima tela.
 */
function Video({ tela, c, url, parada, semSom }: {
  tela: TelaDoPainel; c: Cores; url: string | null; parada?: boolean; semSom?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const comSom = !semSom && opcao<boolean>(tela, 'com_som') === true;
  const laco = parada || opcao<boolean>(tela, 'tempo_do_arquivo') !== true;
  const volume = opcao<number>(tela, 'volume') / 100;

  useEffect(() => {
    if (ref.current) ref.current.volume = Math.min(1, Math.max(0, volume));
  }, [volume, url]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !url) return;
    v.muted = !comSom;
    let desfazer: () => void = () => undefined;
    v.play().catch(() => {
      if (v.muted) return;
      v.muted = true;
      void v.play().catch((): void => undefined);
      const soltar = () => { desfazer(); v.muted = false; void v.play().catch((): void => undefined); };
      window.addEventListener('pointerdown', soltar, true);
      window.addEventListener('keydown', soltar, true);
      desfazer = () => {
        window.removeEventListener('pointerdown', soltar, true);
        window.removeEventListener('keydown', soltar, true);
      };
    });
    return () => desfazer();
  }, [url, comSom]);

  if (!url) return <Aviso texto="Escolha um vídeo para esta tela." c={c} />;
  return (
    <>
      <video ref={ref} src={url} muted={!comSom} loop={laco} playsInline preload="auto" style={caixaDaMidia(tela)} />
      <Legenda tela={tela} />
    </>
  );
}

function Recado({ tela, c }: { tela: TelaDoPainel; c: Cores }) {
  const texto = opcao<string>(tela, 'texto');
  const assinatura = opcao<string>(tela, 'assinatura');
  const tamanho = texto.length > 80 ? 96 : texto.length > 40 ? 124 : 160;
  return (
    <div style={centro}>
      <div style={{ width: 120, height: 10, borderRadius: 10, background: c.destaque, marginBottom: 64 }} />
      <div style={{ fontSize: tamanho, fontWeight: 800, lineHeight: 1.12, textAlign: 'center', maxWidth: 1600, letterSpacing: -2, textWrap: 'balance' as CSSProperties['textWrap'] }}>
        {texto}
      </div>
      {assinatura && <div style={{ fontSize: 48, color: c.suave, marginTop: 56 }}>— {assinatura}</div>}
    </div>
  );
}

// ── A tela inteira: cabeçalho, conteúdo e rodapé ─────────────────────────────

function Relogio({ c }: { c: Cores }) {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    // Acorda na virada do minuto, e não a cada segundo: a TV mostra HH:MM.
    let t: ReturnType<typeof setTimeout>;
    const agendar = () => {
      const falta = 60_000 - (Date.now() % 60_000) + 50;
      t = setTimeout(() => { setAgora(new Date()); agendar(); }, falta);
    };
    agendar();
    return () => clearTimeout(t);
  }, []);
  return (
    <span style={{ fontSize: 44, fontWeight: 600, color: c.texto }}>
      {agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
    </span>
  );
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export interface PropsTelaTv {
  tela: TelaDoPainel;
  tema: TemaId;
  visao: VisaoTv | null;
  /** Já passado por `midiaSegura`. */
  midiaUrl: string | null;
  /** Bolinhas do rodízio: qual é esta e quantas são. */
  posicao?: { atual: number; total: number };
  atualizadoEm?: string | null;
  mes?: string;
  /** Sem rodízio andando (tela fixa, uma tela só): o vídeo fica em laço. */
  parada?: boolean;
  /** Vídeo sempre mudo (a prévia «Na TV agora» do editor). */
  semSom?: boolean;
}

export function TelaTv({ tela, tema, visao, midiaUrl, posicao, atualizadoEm, mes, parada, semSom }: PropsTelaTv) {
  const c = CORES[tema];
  // Tela cheia, sem o cabeçalho e o rodapé: a mídia, o destaque (cada estilo
  // tem a página dele) e a cena livre (o líder desenha a página inteira).
  const ehMidia = tela.template === 'imagem' || tela.template === 'video' || tela.template === 'destaque' || tela.template === 'livre'
    // O Desafio Cobrança tem o próprio céu e os próprios números.
    || tela.template === 'desafio_cobranca';
  const nomeMes = mes ? MESES[Number(mes.slice(5, 7)) - 1] : undefined;

  let corpo: ReactNode;
  if (tela.template === 'livre') corpo = <CenaLivre cena={cenaValida(tela.opcoes.cena)} visao={visao} />;
  else if (tela.template === 'imagem') corpo = <Imagem tela={tela} c={c} url={midiaUrl} />;
  else if (tela.template === 'video') corpo = <Video tela={tela} c={c} url={midiaUrl} parada={parada} semSom={semSom} />;
  else if (tela.template === 'recado') corpo = <Recado tela={tela} c={c} />;
  else if (tela.template === 'desafio_cobranca') corpo = <TelaDesafioCobrancaTv />;
  // Os números são do líder: não espera o pacote do relatório.
  else if (tela.template === 'regressiva') corpo = <Regressiva tela={tela} c={c} />;
  else if (!visao) corpo = <Aviso texto="Carregando os números…" c={c} />;
  else {
    const P = { v: visao, tela, c };
    corpo = {
      contagem: <Contagem {...P} />, barra: <MetaBarra {...P} />, anel: <Anel {...P} />,
      hoje: <Hoje {...P} />, ritmo: <Ritmo {...P} />, projecao: <Projecao {...P} />, placar: <Placar {...P} />, grafico: <Grafico {...P} />,
      podio: <Podio {...P} />, lista: <Lista {...P} />, equipes: <RankingEquipes {...P} />, destaque: <Destaque v={visao} tela={tela} />,
      quitacao: <Quitacao {...P} />,
    }[tela.template as 'contagem'] ?? <Aviso texto="Template desconhecido." c={c} />;
  }

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {corpo}

      {!ehMidia && (
        <div style={{ position: 'absolute', top: 64, left: 120, right: 120, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 34, fontWeight: 700, color: c.suave, letterSpacing: 3, textTransform: 'uppercase' }}>
            {[visao?.alvoNome, nomeMes].filter(Boolean).join(' · ')}
          </span>
          <Relogio c={c} />
        </div>
      )}

      {!ehMidia && (
        <div style={{ position: 'absolute', bottom: 56, left: 120, right: 120, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 26, color: c.suave }}>
          <div style={{ display: 'flex', gap: 14 }}>
            {posicao && posicao.total > 1 && Array.from({ length: posicao.total }, (_, i) => (
              <span key={i} style={{
                width: i === posicao.atual ? 44 : 14, height: 14, borderRadius: 14,
                background: i === posicao.atual ? c.destaque : c.trilho,
                transition: 'width 400ms ease',
              }} />
            ))}
          </div>
          <span>
            {/* A quitação é o recebido no mês dos acordos quitados, que não tem H.O. */}
            {visao?.unidade === 'ho' && tela.template !== 'quitacao' && tela.template !== 'regressiva' ? 'Valores em H.O. · ' : ''}
            {/* Na contagem manual, a hora é a do lançamento (no selo), não a do relatório. */}
            {atualizadoEm && tela.template !== 'regressiva' ? `Atualizado às ${new Date(atualizadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}
