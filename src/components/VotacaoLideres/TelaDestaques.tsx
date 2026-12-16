/**
 * TelaDestaques — a votação «Destaques do Ano» como o setor vê (15/12/2026,
 * pedido do Play 5: «uma estética bonitinha, bem interativa»).
 *
 *   abertura   o título com o ano em dourado, os rostos do setor, as regras
 *   categoria  uma por tela: o emoji, a pergunta e TODOS os colegas em cartões
 *              com foto; tocou, brilha, solta estrelinhas e vai para a próxima
 *   cartela    as 15 escolhas lado a lado; toca numa para trocar; «Enviar»
 *   enviado    confete e o recado de que a revelação vem depois
 *   diretoria  (só na demonstração) a apuração com os empates
 *   resultado  (só na demonstração) a revelação
 *
 * As regras são as da votação gravada: a mesma pessoa pode ser escolhida em
 * várias categorias, ninguém vota em si mesmo (o próprio cartão aparece
 * apagado, escrito «Você»), e só envia com todas preenchidas. A trilha de
 * emojis no topo mostra o andamento e leva direto a qualquer categoria.
 *
 * Fecha no meio? As escolhas ficam neste navegador (`rascunhoChave`) até enviar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, ChevronRight, LayoutGrid, Search, SkipForward, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  aleatorio, aplicarDesempates, apurar, forcarEmpates, iniciais, nomeCurto, respostasExigidas, simularVotos, somarMeusVotos,
  type Candidato, type Desempates, type ItemDaCedula, type MeusVotos,
} from './cedula';
import { ResultadoVotacao } from './ResultadoVotacao';
import { VisaoDiretoria } from './VisaoDiretoria';
import { SeloDemonstracao } from './SeloDemonstracao';

interface Props {
  cedula: ItemDaCedula[];
  pessoas: ReadonlyMap<string, Candidato>;
  eleitorId: string | null;
  semente: number;
  modo?: 'demo' | 'real';
  onEnviar?: (meus: MeusVotos, comecouEm: string | null) => Promise<void>;
  rascunhoChave?: string;
  /** Cada pessoa leva um título só (a diretoria decide). Só pesa na demonstração. */
  umTitulo?: boolean;
  /** O título da votação («Destaques de 2026 · Play 5»). */
  titulo?: string;
  onFechar: () => void;
}

type Etapa = 'abertura' | 'categoria' | 'cartela' | 'enviado' | 'diretoria' | 'resultado';

const DOURADO = 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-900';
const VIDRO = 'border border-white/10 bg-white/[0.06] backdrop-blur-sm';
const CORES_CONFETE = ['#fcd34d', '#f472b6', '#60a5fa', '#34d399', '#a78bfa', '#fb923c', '#ffffff'];

function lerRascunho(chave: string | undefined): MeusVotos {
  if (!chave) return {};
  try {
    const v = JSON.parse(localStorage.getItem(chave) ?? '{}') as unknown;
    return v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'))
      : {};
  } catch { return {}; }
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** O título com o ano em destaque dourado («Destaques de 2026 · Play 5»). */
function TituloComAno({ texto }: { texto: string }) {
  const partes = texto.split(/(\b20\d\d\b)/);
  return (
    <>
      {partes.map((p, n) => (/^20\d\d$/.test(p)
        ? <mark key={n} className={cn('mx-1 inline-block -rotate-2 rounded-xl px-2.5 py-0.5', DOURADO)}>{p}</mark>
        : <span key={n}>{p}</span>))}
    </>
  );
}

/** Foto grande do cartão; sem foto, as iniciais num degradê. */
export function Rosto({ p, className }: { p: Candidato | undefined; className?: string }) {
  if (p?.foto) return <img src={p.foto} alt="" draggable={false} loading="lazy" decoding="async" className={cn('object-cover', className)} />;
  return (
    <span aria-hidden="true" className={cn('grid place-items-center bg-gradient-to-br from-indigo-400 to-fuchsia-500 font-black text-white', className)}>
      {p ? iniciais(p.nome) : '?'}
    </span>
  );
}

/** As estrelinhas do fundo: fixas, sorteadas uma vez (a pulsação é CSS e pausa sem ninguém olhando). */
export function CeuEstrelado({ semente }: { semente: number }) {
  const estrelas = useMemo(() => {
    const r = aleatorio(semente + 7);
    return Array.from({ length: 28 }, () => ({ x: r() * 100, y: r() * 100, t: 1 + r() * 2.5, d: r() * 3 }));
  }, [semente]);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(70%_45%_at_50%_0%,rgba(252,211,77,0.16),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(45%_45%_at_100%_100%,rgba(139,92,246,0.28),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(40%_40%_at_0%_70%,rgba(236,72,153,0.16),transparent_70%)]" />
      {estrelas.map((e, n) => (
        <span key={n} className="absolute animate-pulse rounded-full bg-white"
          style={{ left: `${e.x}%`, top: `${e.y}%`, width: e.t, height: e.t, opacity: 0.55, animationDelay: `${e.d}s`, animationDuration: `${2 + e.d}s` }} />
      ))}
    </div>
  );
}

/** Estrelinhas que saem do cartão escolhido (uma vez por escolha). */
function Faiscas({ emoji }: { emoji: string }) {
  const pedacos = useMemo(() => Array.from({ length: 10 }, (_, n) => {
    const ang = (n / 10) * Math.PI * 2 + 0.3;
    const dist = 70 + (n % 3) * 18;
    return { x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, s: n % 2 ? emoji : '✨' };
  }), [emoji]);
  return (
    <span className="pointer-events-none absolute inset-0 z-20 grid place-items-center" aria-hidden="true">
      {pedacos.map((p, n) => (
        <motion.span key={n} className="absolute text-xl"
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }} animate={{ x: p.x, y: p.y, opacity: 0, scale: 1.2 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}>
          {p.s}
        </motion.span>
      ))}
    </span>
  );
}

/** Confete do «Votos enviados!» — cai uma vez e acaba. */
function Confete({ semente }: { semente: number }) {
  const pedacos = useMemo(() => {
    const r = aleatorio(semente + 31);
    return Array.from({ length: 60 }, (_, n) => ({
      x: r() * 100, atraso: r() * 0.6, dur: 2.2 + r() * 1.6, giro: (r() - 0.5) * 720,
      cor: CORES_CONFETE[n % CORES_CONFETE.length], w: 6 + r() * 6, h: 8 + r() * 10, deriva: (r() - 0.5) * 120,
    }));
  }, [semente]);
  return (
    <div className="pointer-events-none fixed inset-0 z-[96] overflow-hidden" aria-hidden="true">
      {pedacos.map((p, n) => (
        <motion.span key={n} className="absolute top-0 rounded-[2px]"
          style={{ left: `${p.x}%`, width: p.w, height: p.h, backgroundColor: p.cor }}
          initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: '110vh', x: p.deriva, rotate: p.giro, opacity: [1, 1, 0.9, 0] }}
          transition={{ duration: p.dur, delay: p.atraso, ease: 'easeIn' }} />
      ))}
    </div>
  );
}

export function TelaDestaques({
  cedula, pessoas, eleitorId, semente, modo = 'demo', onEnviar, rascunhoChave, umTitulo = true, titulo, onFechar,
}: Props) {
  const demo = modo === 'demo';
  const nomeDaVotacao = titulo?.trim() || `Destaques de ${new Date().getFullYear()}`;
  // «Destaques de 2026 · Play 5»: o título grande e o setor numa pílula embaixo.
  const [tituloPrincipal, ...resto] = nomeDaVotacao.split(/\s+[·•|—-]\s+/);
  const complemento = resto.join(' · ');
  const [etapa, setEtapa] = useState<Etapa>('abertura');
  const [i, setI] = useState(0);
  const [meus, setMeus] = useState<MeusVotos>(() => {
    // Só vale o rascunho que ainda cabe nesta cédula (pergunta e pessoa que existem).
    const validas = new Map(cedula.map(c => [c.pergunta.id, new Set(c.candidatos)]));
    return Object.fromEntries(Object.entries(lerRascunho(rascunhoChave))
      .filter(([pid, cid]) => validas.get(pid)?.has(cid) && cid !== eleitorId));
  });
  useEffect(() => {
    if (!rascunhoChave) return;
    try { localStorage.setItem(rascunhoChave, JSON.stringify(meus)); } catch { /* sem armazenamento: só nesta tela */ }
  }, [rascunhoChave, meus]);

  const [corrigindo, setCorrigindo] = useState(false);
  const [busca, setBusca] = useState('');
  const [faisca, setFaisca] = useState<{ id: string; n: number } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [desempates, setDesempates] = useState<Desempates>({});
  const comecouEm = useRef<string | null>(null);

  const item = cedula[i];
  const todos = useMemo(() => cedula[0]?.candidatos ?? [], [cedula]);
  const respondidas = cedula.filter(c => meus[c.pergunta.id]).length;
  const eleitorConcorre = !!eleitorId && todos.includes(eleitorId);
  const exigidas = respostasExigidas({ candidatos: todos.length, perguntas: cedula.length, eleitorConcorre, umPorCandidato: false });
  const completo = respondidas >= exigidas;
  /** Em quantas categorias eu já escolhi cada pessoa (menos a atual). */
  const vezes = useMemo(() => {
    const m = new Map<string, number>();
    for (const [pid, cid] of Object.entries(meus)) if (pid !== item?.pergunta.id) m.set(cid, (m.get(cid) ?? 0) + 1);
    return m;
  }, [meus, item]);
  // Os outros primeiro, eu por último (apagado).
  const ordem = useMemo(() => {
    const termo = semAcento(busca.trim());
    return [...(item?.candidatos ?? [])]
      .filter(id => !termo || semAcento(pessoas.get(id)?.nome ?? '').includes(termo))
      .sort((a, b) => Number(a === eleitorId) - Number(b === eleitorId));
  }, [item, busca, pessoas, eleitorId]);
  const rostos = useMemo(() => todos.filter(id => id !== eleitorId).slice(0, 9), [todos, eleitorId]);

  // Trava a rolagem da página de trás; cada etapa e cada categoria começam do topo.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = antes; };
  }, []);
  const corpo = useRef<HTMLElement>(null);
  useEffect(() => { if (corpo.current) corpo.current.scrollTop = 0; }, [etapa, i]);
  useEffect(() => { setBusca(''); }, [i]);

  const irPara = useCallback((n: number) => { setI(n); setEtapa('categoria'); }, []);
  const avancar = useCallback(() => {
    if (corrigindo || i >= cedula.length - 1) { setCorrigindo(false); setEtapa('cartela'); return; }
    setI(n => n + 1);
  }, [corrigindo, i, cedula.length]);
  const voltar = useCallback(() => {
    if (corrigindo) { setCorrigindo(false); setEtapa('cartela'); return; }
    if (i === 0) setEtapa('abertura'); else setI(n => n - 1);
  }, [corrigindo, i]);

  // Entre o toque e a próxima categoria, outro toque não pula categoria.
  const indo = useRef(false);
  const proxima = useRef(0);
  useEffect(() => () => window.clearTimeout(proxima.current), []);
  const escolher = useCallback((id: string) => {
    if (!item || id === eleitorId || indo.current) return;
    setMeus(m => ({ ...m, [item.pergunta.id]: id }));
    setFaisca(f => ({ id, n: (f?.n ?? 0) + 1 }));
    indo.current = true;
    proxima.current = window.setTimeout(() => { indo.current = false; avancar(); }, 700);
  }, [item, eleitorId, avancar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onFechar(); return; }
      if (etapa !== 'categoria' || (e.target instanceof HTMLInputElement)) return;
      if (e.key === 'ArrowLeft') voltar();
      if (e.key === 'ArrowRight') avancar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [etapa, voltar, avancar, onFechar]);

  const enviar = useCallback(async () => {
    if (!completo || enviando) return;
    setErroEnvio(null);
    if (!demo && onEnviar) {
      setEnviando(true);
      try { await onEnviar(meus, comecouEm.current); }
      catch (e) { setErroEnvio(e instanceof Error ? e.message : String(e)); return; }
      finally { setEnviando(false); }
      if (rascunhoChave) { try { localStorage.removeItem(rascunhoChave); } catch { /* nada */ } }
    }
    setEtapa('enviado');
  }, [completo, enviando, demo, onEnviar, meus, rascunhoChave]);

  // Demonstração: a apuração com os votos dos outros sorteados (os meus entram por cima).
  const fechou = etapa === 'diretoria' || etapa === 'resultado';
  const apuracao = useMemo(() => {
    if (!fechou) return [];
    const outros = todos.filter(id => id !== eleitorId);
    const sorteados = simularVotos(cedula, outros, semente, false);
    const comEmpates = forcarEmpates(sorteados, cedula, Math.min(3, Math.max(1, Math.floor(cedula.length / 6))), semente);
    return apurar(cedula, somarMeusVotos(comEmpates, meus));
  }, [fechou, todos, eleitorId, cedula, semente, meus]);
  const finais = useMemo(() => aplicarDesempates(apuracao, desempates), [apuracao, desempates]);

  const comecar = () => {
    comecouEm.current ??= new Date().toISOString();
    // Já tinha começado? Volta para a primeira categoria sem resposta.
    const primeira = cedula.findIndex(c => !meus[c.pergunta.id]);
    if (primeira < 0) { setEtapa('cartela'); return; }
    irPara(primeira);
  };

  const trilha = (etapa === 'categoria' || etapa === 'cartela') && (
    <nav aria-label="Categorias" className="relative z-10 border-b border-white/10 px-3 py-2 sm:px-6">
      <ol className="mx-auto flex w-fit max-w-full gap-1.5 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
        {cedula.map((c, n) => {
          const escolhido = meus[c.pergunta.id] ? pessoas.get(meus[c.pergunta.id]) : undefined;
          const atual = etapa === 'categoria' && n === i;
          return (
            <li key={c.pergunta.id} className="shrink-0">
              <button type="button" onClick={() => { setCorrigindo(false); irPara(n); }}
                title={`${c.pergunta.texto}${escolhido ? ` — ${escolhido.nome}` : ''}`}
                aria-label={`Categoria ${n + 1}: ${c.pergunta.texto}${escolhido ? `, escolhido ${escolhido.nome}` : ', sem escolha'}`}
                aria-current={atual ? 'step' : undefined}
                className={cn('relative grid h-10 w-10 place-items-center rounded-full text-lg transition-all',
                  atual ? 'scale-110 bg-white/20 ring-2 ring-amber-300' : escolhido ? 'bg-amber-300/25' : 'bg-white/[0.06] opacity-60 hover:opacity-100')}>
                {escolhido
                  ? <Rosto p={escolhido} className="h-10 w-10 rounded-full text-[11px]" />
                  : <span aria-hidden="true">{c.pergunta.emoji}</span>}
                {escolhido && <span className="absolute -bottom-1 -right-1 text-sm" aria-hidden="true">{c.pergunta.emoji}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );

  const escuro = !fechou;
  const conteudo = (
    <div className={cn('fixed inset-0 z-[95] flex flex-col', escuro ? 'bg-[#0b0f2a] text-white' : 'bg-background text-foreground')}
      role="dialog" aria-modal="true" aria-label={nomeDaVotacao}>
      {escuro && <CeuEstrelado semente={semente} />}

      <header className={cn('relative z-10 flex items-center justify-between gap-3 px-4 py-3 sm:px-6', !escuro && 'border-b')}>
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xl', escuro ? 'bg-amber-300/20' : 'bg-warning/15')} aria-hidden="true">🌟</span>
          <div className="min-w-0">
            <p className={cn('truncate text-[11px] font-semibold uppercase tracking-[0.18em]', escuro ? 'text-amber-300' : 'text-muted-foreground')}>Destaques do Ano</p>
            <p className="truncate text-sm font-bold">{nomeDaVotacao}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {demo && <span className="hidden sm:inline-flex"><SeloDemonstracao /></span>}
          {etapa === 'categoria' && respondidas > 0 && (
            <button type="button" onClick={() => { setCorrigindo(false); setEtapa('cartela'); }}
              className={cn('hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold sm:inline-flex', VIDRO, 'hover:bg-white/10')}>
              <LayoutGrid className="h-3.5 w-3.5" /> Minha cartela · {respondidas}/{cedula.length}
            </button>
          )}
          <button type="button" onClick={onFechar} aria-label={demo ? 'Sair da demonstração' : 'Fechar a votação'}
            className={cn('grid h-9 w-9 place-items-center rounded-full', escuro ? 'hover:bg-white/10' : 'hover:bg-muted')}>
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>
      {trilha}

      <main ref={corpo} className="relative z-10 min-h-0 flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {etapa === 'abertura' && (
            <motion.section key="abertura" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -18 }}
              className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center gap-6 px-6 py-10 text-center">
              {demo && <span className="sm:hidden"><SeloDemonstracao /></span>}
              <motion.span initial={{ scale: 0.3, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 11 }}
                className="text-7xl drop-shadow-[0_0_30px_rgba(252,211,77,0.55)]" aria-hidden="true">🏆</motion.span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-amber-300">Votação do setor</p>
                <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight sm:text-6xl"><TituloComAno texto={tituloPrincipal} /></h1>
                {complemento && (
                  <p className={cn('mx-auto mt-4 w-fit rounded-full px-4 py-1.5 text-base font-bold sm:text-lg', VIDRO)}>{complemento}</p>
                )}
                <p className="mx-auto mt-4 max-w-lg text-base text-white/75 sm:text-lg">
                  Quem brilhou este ano? São <strong className="text-white">{cedula.length} categorias</strong>: em cada uma,
                  escolha o colega que mais combina. Cada categoria terá um vencedor.
                </p>
              </div>

              {rostos.length > 0 && (
                <div className="flex items-center justify-center" aria-hidden="true">
                  {rostos.map((id, n) => (
                    <motion.span key={id} initial={{ opacity: 0, y: 14, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: 0.15 + n * 0.06, type: 'spring', stiffness: 260, damping: 16 }}
                      className="-ml-3 first:ml-0" style={{ zIndex: rostos.length - n }}>
                      <Rosto p={pessoas.get(id)} className="h-12 w-12 rounded-full border-2 border-[#0b0f2a] text-xs sm:h-14 sm:w-14" />
                    </motion.span>
                  ))}
                  {todos.length - (eleitorConcorre ? 1 : 0) > rostos.length && (
                    <span className="-ml-3 grid h-12 w-12 place-items-center rounded-full border-2 border-[#0b0f2a] bg-white/15 text-xs font-bold sm:h-14 sm:w-14">
                      +{todos.length - (eleitorConcorre ? 1 : 0) - rostos.length}
                    </span>
                  )}
                </div>
              )}

              <ul className="grid w-full gap-2 text-left text-sm sm:grid-cols-2">
                {[
                  ['🔒', 'O voto é secreto: ninguém vê em quem você votou.'],
                  ['🔁', 'Pode escolher a mesma pessoa em mais de uma categoria.'],
                  ...(eleitorConcorre ? [['🙅', 'Não vale votar em si mesmo.']] : []),
                  ['✏️', 'Antes de enviar, você revisa e troca o que quiser.'],
                ].map(([e, t]) => (
                  <li key={t} className={cn('flex items-center gap-3 rounded-2xl px-3.5 py-3', VIDRO)}>
                    <span className="text-xl" aria-hidden="true">{e}</span><span className="text-white/85">{t}</span>
                  </li>
                ))}
              </ul>

              <motion.button type="button" onClick={comecar} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                className={cn('mt-1 inline-flex items-center gap-2 rounded-full px-9 py-4 text-lg font-black shadow-[0_10px_40px_-8px_rgba(252,211,77,0.7)]', DOURADO)}>
                {respondidas > 0 ? `Continuar · ${respondidas} de ${cedula.length}` : 'Bora votar'} <span aria-hidden="true">✨</span>
              </motion.button>
            </motion.section>
          )}

          {etapa === 'categoria' && item && (
            <motion.section key={`c-${item.pergunta.id}`} initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}
              transition={{ duration: 0.25 }} className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 pb-6 pt-5 sm:px-6">
              <div className="flex flex-col items-center gap-2 text-center">
                <motion.span key={item.pergunta.id} initial={{ scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 12 }}
                  className="grid h-20 w-20 place-items-center rounded-3xl bg-white/10 text-5xl shadow-[0_0_40px_-6px_rgba(252,211,77,0.5)]" aria-hidden="true">
                  {item.pergunta.emoji}
                </motion.span>
                <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-amber-300">Categoria {i + 1} de {cedula.length}</p>
                <h2 className="max-w-3xl text-2xl font-black leading-tight tracking-tight sm:text-4xl">{item.pergunta.texto}</h2>
              </div>

              {item.candidatos.length > 12 && (
                <div className="relative mx-auto w-full max-w-sm">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-white/60" aria-hidden="true" />
                  <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar colega…" aria-label="Buscar colega pelo nome"
                    className={cn('h-11 w-full rounded-full pl-10 pr-4 text-sm text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-amber-300', VIDRO)} />
                </div>
              )}

              <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 sm:gap-3 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-9">
                {ordem.map((id, n) => {
                  const p = pessoas.get(id);
                  const eu = id === eleitorId;
                  const sel = meus[item.pergunta.id] === id;
                  const outras = vezes.get(id) ?? 0;
                  return (
                    <motion.li key={id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(n, 24) * 0.015 }}>
                      <motion.button type="button" disabled={eu} onClick={() => escolher(id)} aria-pressed={sel}
                        aria-label={eu ? `${p?.nome ?? 'Você'} (você não vota em si mesmo)` : `Escolher ${p?.nome ?? 'colega'} para «${item.pergunta.texto}»`}
                        whileHover={eu ? undefined : { y: -4 }} whileTap={eu ? undefined : { scale: 0.94 }}
                        animate={sel ? { scale: [1, 1.08, 1.03] } : { scale: 1 }}
                        className={cn('relative flex w-full flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-colors',
                          eu ? 'cursor-not-allowed opacity-35 grayscale' : sel ? 'bg-amber-300/20 ring-2 ring-amber-300' : cn(VIDRO, 'hover:bg-white/[0.12]'))}>
                        <span className="relative block w-full">
                          <Rosto p={p} className="aspect-square w-full rounded-xl text-2xl" />
                          {sel && (
                            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}
                              className={cn('absolute -right-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full shadow-lg', DOURADO)}>
                              <Check className="h-4 w-4" strokeWidth={3} />
                            </motion.span>
                          )}
                          {!sel && outras > 0 && (
                            <span className="absolute -right-1 -top-1 rounded-full bg-fuchsia-500 px-1.5 py-px text-[10px] font-bold shadow"
                              title={`Você já escolheu em ${outras} ${outras === 1 ? 'categoria' : 'categorias'}`}>×{outras}</span>
                          )}
                          {eu && <span className="absolute inset-x-0 bottom-1 mx-auto w-fit rounded-full bg-black/60 px-2 py-px text-[10px] font-bold">Você</span>}
                        </span>
                        <span className="line-clamp-2 text-xs font-semibold leading-tight sm:text-[13px]">{p ? nomeCurto(p.nome) : 'Colega'}</span>
                        {sel && faisca?.id === id && <Faiscas key={faisca.n} emoji={item.pergunta.emoji} />}
                      </motion.button>
                    </motion.li>
                  );
                })}
                {ordem.length === 0 && <li className="col-span-full py-8 text-center text-sm text-white/60">Ninguém com esse nome.</li>}
              </ul>

              <div className="sticky bottom-0 -mx-3 mt-1 flex items-center justify-between gap-2 bg-gradient-to-t from-[#0b0f2a] via-[#0b0f2a]/95 to-transparent px-3 pb-1 pt-4 sm:-mx-6 sm:px-6">
                <button type="button" onClick={voltar} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold hover:bg-white/10">
                  <ArrowLeft className="h-4 w-4" /> Voltar
                </button>
                <span className="text-xs text-white/60">{respondidas} de {cedula.length} escolhidas</span>
                <button type="button" onClick={avancar}
                  className={cn('inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold', meus[item.pergunta.id] ? DOURADO : 'hover:bg-white/10')}>
                  {corrigindo || i === cedula.length - 1 ? 'Minha cartela' : meus[item.pergunta.id] ? 'Próxima' : 'Pular'}
                  {meus[item.pergunta.id] ? <ChevronRight className="h-4 w-4" /> : <SkipForward className="h-4 w-4" />}
                </button>
              </div>
            </motion.section>
          )}

          {etapa === 'cartela' && (
            <motion.section key="cartela" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="mx-auto w-full max-w-5xl space-y-5 px-4 py-7 sm:px-6">
              <div className="text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-amber-300">Confira antes de enviar</p>
                <h2 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Sua cartela</h2>
                <p className="mt-1 text-sm text-white/70">
                  {completo ? 'Tudo escolhido! Toque numa categoria para trocar.' : `Faltam ${exigidas - respondidas}: toque numa categoria para escolher.`}
                </p>
              </div>
              <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {cedula.map((c, n) => {
                  const p = meus[c.pergunta.id] ? pessoas.get(meus[c.pergunta.id]) : undefined;
                  return (
                    <motion.li key={c.pergunta.id} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: n * 0.03 }}>
                      <button type="button" onClick={() => { setCorrigindo(true); irPara(n); }}
                        className={cn('flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition-colors',
                          p ? cn(VIDRO, 'hover:bg-white/[0.12]') : 'border border-dashed border-amber-300/60 bg-amber-300/[0.06] hover:bg-amber-300/10')}>
                        <span className="relative shrink-0">
                          {p ? <Rosto p={p} className="h-14 w-14 rounded-xl text-sm" />
                            : <span className="grid h-14 w-14 place-items-center rounded-xl bg-white/[0.06] text-2xl" aria-hidden="true">{c.pergunta.emoji}</span>}
                          {p && <span className="absolute -bottom-1.5 -right-1.5 text-lg" aria-hidden="true">{c.pergunta.emoji}</span>}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12px] leading-snug text-white/70">{c.pergunta.texto}</span>
                          <span className={cn('block truncate text-[15px] font-bold', p ? 'text-white' : 'text-amber-300')}>{p ? p.nome : 'Escolher'}</span>
                        </span>
                      </button>
                    </motion.li>
                  );
                })}
              </ul>
              <div className="flex flex-col items-center gap-2 pt-2">
                <motion.button type="button" disabled={!completo || enviando} onClick={() => { void enviar(); }}
                  whileHover={completo ? { scale: 1.04 } : undefined} whileTap={completo ? { scale: 0.97 } : undefined}
                  className={cn('inline-flex items-center gap-2 rounded-full px-9 py-4 text-lg font-black transition-opacity',
                    DOURADO, completo ? 'shadow-[0_10px_40px_-8px_rgba(252,211,77,0.7)]' : 'cursor-not-allowed opacity-40')}>
                  {enviando ? 'Enviando…' : completo ? 'Enviar meus votos' : `Faltam ${exigidas - respondidas}`} <span aria-hidden="true">🗳️</span>
                </motion.button>
                {erroEnvio && <p className="rounded-xl bg-red-500/15 px-3 py-2 text-center text-sm text-red-200">{erroEnvio}</p>}
              </div>
            </motion.section>
          )}

          {etapa === 'enviado' && (
            <motion.section key="enviado" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              className="mx-auto flex min-h-full max-w-lg flex-col items-center justify-center gap-4 px-6 py-10 text-center">
              <Confete semente={semente} />
              <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 10 }}
                className="text-7xl" aria-hidden="true">🎉</motion.span>
              <h2 className="text-4xl font-black tracking-tight">Votos enviados!</h2>
              <p className="text-white/75">
                Valeu por participar! Quando todo mundo votar, sai a revelação de cada categoria — fica de olho no aviso aqui no canto da tela.
              </p>
              {demo && (
                <p className="rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-xs text-amber-200">
                  Demonstração: os {respondidas} votos ficaram só nesta tela e somem ao fechar.
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={onFechar} className={cn('rounded-full px-6 py-3 font-bold', demo ? 'hover:bg-white/10' : DOURADO)}>Fechar</button>
                {demo && (
                  <button type="button" onClick={() => setEtapa('diretoria')} className={cn('inline-flex items-center gap-1.5 rounded-full px-6 py-3 font-bold', DOURADO)}>
                    Ver a apuração <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </motion.section>
          )}

          {etapa === 'diretoria' && (
            <motion.section key="diretoria" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="min-h-full">
              <VisaoDiretoria resultados={apuracao} pessoas={pessoas} desempates={desempates} umTitulo={umTitulo} tipo="destaques"
                onDesempatar={(pid, id) => setDesempates(d => ({ ...d, [pid]: id }))}
                onLiberar={() => setEtapa('resultado')} />
            </motion.section>
          )}

          {etapa === 'resultado' && (
            <motion.section key="resultado" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-full">
              <ResultadoVotacao cedula={cedula} resultados={finais} pessoas={pessoas} meus={meus} demo tipo="destaques" />
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );

  return createPortal(conteudo, document.body);
}
