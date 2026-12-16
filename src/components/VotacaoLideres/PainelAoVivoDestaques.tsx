/**
 * PainelAoVivoDestaques — a gerente acompanha os Destaques do Ano AO VIVO
 * (16/12/2026, pedido do Cleber para a gerente do Play 5: «uma tela focada
 * para ela acompanhar como está indo a votação em tempo real»).
 *
 * Abre do card «Acompanhar» (`AvisoVotacao`), só para quem administra a
 * votação (`fn_vl_administra`: o gerente do setor e a diretoria). Lê
 * `fn_votacao_lideranca_apuracao` — nos destaques ela manda a contagem também
 * com a votação aberta (20261216150000) — a cada 20 s com a aba à vista.
 * Nunca mostra em quem cada um votou: só quantos votos cada pessoa tem.
 *
 *   Categorias        cada categoria com quem está na frente, os seguintes e
 *                     as barras; «+N» quando chegou voto desde a última leitura
 *   Se acabasse agora quem levaria cada uma, e onde a regra de um título por
 *                     pessoa (ou um empate) vai pedir decisão no fim
 *   Mais votados      o ranking geral do setor
 *
 * Mais: quantos já votaram, «Quem falta» (com copiar para o chat), «Esconder»
 * (borra nomes e números para abrir numa reunião) e «Encerrar a votação».
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Copy, Crown, Eye, EyeOff, Loader2, Lock, RefreshCw, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { nomeCurto, situacaoDasDecisoes, type Candidato, type ResultadoDaPergunta } from './cedula';
import { lerApuracao, mensagemDoErro, regrasDoRetrato, type ApuracaoDaVotacao } from './banco';
import { montarAcompanhamento, textoDeQuemFalta } from './acompanhamento';
import { CeuEstrelado, Rosto } from './TelaDestaques';

const A_CADA_MS = 20_000;
const DOURADO = 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-900';
const VIDRO = 'border border-white/10 bg-white/[0.06] backdrop-blur-sm';

type Aba = 'categorias' | 'agora' | 'ranking';

interface Props {
  votacaoId: string;
  titulo: string;
  onFechar: () => void;
  /** Com o botão «Encerrar a votação». Quem chama fecha a tela depois. */
  onEncerrar?: () => Promise<void>;
  /** Só o laboratório: de onde vêm os dados (padrão: o banco). */
  ler?: () => Promise<ApuracaoDaVotacao>;
}

const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
const ha = (d: Date | null, agora: number) => {
  if (!d) return '';
  const s = Math.max(0, Math.round((agora - d.getTime()) / 1000));
  return s < 10 ? 'agora mesmo' : s < 60 ? `há ${s} s` : `há ${Math.floor(s / 60)} min`;
};

export function PainelAoVivoDestaques({ votacaoId, titulo, onFechar, onEncerrar, ler }: Props) {
  const [retrato, setRetrato] = useState<ApuracaoDaVotacao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const [lidoEm, setLidoEm] = useState<Date | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [aba, setAba] = useState<Aba>('categorias');
  const [verFaltam, setVerFaltam] = useState(false);
  const [oculto, setOculto] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  /** Votos novos por categoria desde a leitura anterior (some depois de uns segundos). */
  const [novos, setNovos] = useState<Record<string, number>>({});
  const [chegaram, setChegaram] = useState(0);
  const antes = useRef<{ totais: Map<string, number>; votaram: number } | null>(null);

  const carregar = useCallback(async () => {
    setLendo(true);
    try {
      setRetrato(await (ler ? ler() : lerApuracao(votacaoId)));
      setErro(null);
      setLidoEm(new Date());
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setLendo(false);
    }
  }, [votacaoId, ler]);

  useEffect(() => { void carregar(); }, [carregar]);
  useEffect(() => {
    const relogio = window.setInterval(() => { if (document.visibilityState === 'visible') void carregar(); }, A_CADA_MS);
    const ponteiro = window.setInterval(() => setAgora(Date.now()), 5_000);
    return () => { window.clearInterval(relogio); window.clearInterval(ponteiro); };
  }, [carregar]);

  useEffect(() => {
    const corpo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    window.addEventListener('keydown', tecla);
    return () => { document.body.style.overflow = corpo; window.removeEventListener('keydown', tecla); };
  }, [onFechar]);

  const a = useMemo(() => (retrato ? montarAcompanhamento(retrato) : null), [retrato]);
  const umTitulo = retrato ? regrasDoRetrato(retrato).umTitulo : true;
  const situacao = useMemo(() => (a?.parcial ? situacaoDasDecisoes(a.parcial, {}, { umTitulo }) : null), [a, umTitulo]);

  // O que chegou desde a leitura anterior: «+N» na categoria e o aviso no topo.
  useEffect(() => {
    if (!a?.parcial) return undefined;
    const totais = new Map(a.parcial.map(r => [r.pergunta.id, r.total]));
    const anterior = antes.current;
    antes.current = { totais, votaram: a.resumo.votaram };
    if (!anterior) return undefined;
    const delta: Record<string, number> = {};
    for (const [id, t] of totais) { const d = t - (anterior.totais.get(id) ?? 0); if (d > 0) delta[id] = d; }
    const pessoas = a.resumo.votaram - anterior.votaram;
    if (!Object.keys(delta).length && pessoas <= 0) return undefined;
    setNovos(delta);
    setChegaram(Math.max(0, pessoas));
    const t = window.setTimeout(() => { setNovos({}); setChegaram(0); }, 8_000);
    return () => window.clearTimeout(t);
  }, [a]);

  const nome = (id: string) => { const p = a?.pessoasPorId.get(id); return p ? nomeCurto(p.nome) : 'Colega'; };
  const borrar = oculto ? 'blur-md select-none' : '';
  const faltam = a ? a.pessoas.filter(p => !p.votou) : [];

  const encerrar = async () => {
    if (!onEncerrar || encerrando || !a) return;
    const aviso = a.resumo.faltam
      ? `Encerrar «${titulo}»? ${a.resumo.faltam} ${a.resumo.faltam === 1 ? 'pessoa ainda não votou e não vai' : 'pessoas ainda não votaram e não vão'} poder votar. Depois vem a apuração.`
      : `Encerrar «${titulo}»? Todo mundo já votou. Depois vem a apuração.`;
    if (!window.confirm(aviso)) return;
    setEncerrando(true);
    try { await onEncerrar(); } catch (e) { toast.error('Não deu para encerrar', { description: mensagemDoErro(e) }); } finally { setEncerrando(false); }
  };

  const copiarQuemFalta = async () => {
    if (!a) return;
    try {
      await navigator.clipboard.writeText(textoDeQuemFalta(titulo, a.pessoas));
      toast.success(a.resumo.faltam ? `Copiado: ${a.resumo.faltam} que faltam` : 'Copiado: todos já votaram');
    } catch {
      toast.error('Não deu para copiar', { description: 'O navegador não deixou usar a área de transferência.' });
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[95] flex flex-col overflow-hidden bg-[#0b0f2a] text-white" role="dialog" aria-modal="true" aria-label={`Ao vivo: ${titulo}`}>
      <CeuEstrelado semente={3} />

      <header className="relative z-10 flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-70" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              <span className="mr-2 rounded bg-rose-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-widest">Ao vivo</span>
              {titulo}
            </p>
            <p className="truncate text-[11px] text-white/60">
              {lidoEm ? `Atualizado ${ha(lidoEm, agora)} · atualiza sozinho a cada 20 s` : 'Lendo…'} · os votos de cada um continuam secretos
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => setOculto(o => !o)} aria-pressed={oculto}
            className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-white/80 hover:bg-white/10">
            {oculto ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}<span className="hidden sm:inline">{oculto ? 'Mostrar' : 'Esconder'}</span>
          </button>
          <button type="button" onClick={() => void carregar()} disabled={lendo} aria-label="Atualizar"
            className="grid h-9 w-9 place-items-center rounded-lg text-white/80 hover:bg-white/10 disabled:opacity-50">
            <RefreshCw className={cn('h-4 w-4', lendo && 'animate-spin')} />
          </button>
          {onEncerrar && (
            <button type="button" onClick={() => void encerrar()} disabled={encerrando || !a}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/20 px-2.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-50">
              {encerrando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Encerrar<span className="hidden sm:inline"> a votação</span>
            </button>
          )}
          <button type="button" onClick={onFechar} aria-label="Fechar o painel ao vivo" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="relative z-10 min-h-0 flex-1 overflow-y-auto">
        {erro && !a && (
          <div className="mx-auto mt-12 max-w-md space-y-3 rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 text-sm">
            <p>Não deu para abrir o painel: {erro}</p>
            <button type="button" onClick={() => void carregar()} className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10">Tentar de novo</button>
          </div>
        )}
        {!erro && !a && <p className="mt-12 flex items-center justify-center gap-2 text-sm text-white/70"><Loader2 className="h-4 w-4 animate-spin" /> Lendo a votação…</p>}

        {a && (
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 pb-16 pt-5 sm:px-6">
            {/* Participação: o número grande e a barra. */}
            <section className={cn('grid gap-3 rounded-3xl p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5', VIDRO)} aria-label="Participação">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-200/80">Participação</p>
                <p className="mt-1 text-4xl font-black tabular-nums sm:text-5xl">
                  {a.resumo.votaram}<span className="text-2xl font-bold text-white/50 sm:text-3xl"> de {a.resumo.participantes} votaram</span>
                </p>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                  <motion.div className={cn('h-full rounded-full', DOURADO)} initial={false} animate={{ width: `${a.resumo.pct}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} />
                </div>
                <p className="mt-2 text-xs text-white/60">
                  {a.resumo.pct}% do setor{a.resumo.ultimoVoto ? ` · último voto às ${hora(a.resumo.ultimoVoto)}` : ' · ninguém votou ainda'}
                </p>
              </div>
              <button type="button" onClick={() => setVerFaltam(v => !v)} aria-expanded={verFaltam}
                className={cn('flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition', a.resumo.faltam ? 'bg-white/10 hover:bg-white/15' : 'bg-emerald-400/20 text-emerald-200')}>
                <Users className="h-4 w-4" /> {a.resumo.faltam ? `Faltam ${a.resumo.faltam}` : 'Todo mundo votou! 🎉'}
              </button>
            </section>

            <AnimatePresence>
              {chegaram > 0 && (
                <motion.p key="chegou" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="mx-auto rounded-full bg-emerald-400/20 px-4 py-1.5 text-sm font-semibold text-emerald-200">
                  🎉 {chegaram === 1 ? 'Chegou 1 voto novo' : `Chegaram ${chegaram} votos novos`}
                </motion.p>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {verFaltam && (
                <motion.section key="faltam" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                  className={cn('overflow-hidden rounded-3xl', VIDRO)} aria-label="Quem falta votar">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-2">
                    <h3 className="font-bold">Quem falta votar ({faltam.length})</h3>
                    <button type="button" onClick={() => void copiarQuemFalta()} className="flex items-center gap-1.5 rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/10">
                      <Copy className="h-3.5 w-3.5" /> Copiar para o chat
                    </button>
                  </div>
                  <ul className={cn('flex flex-wrap gap-2 p-4 pt-1', borrar)}>
                    {faltam.length === 0 && <li className="text-sm text-white/60">Ninguém: todo mundo já votou.</li>}
                    {faltam.map(p => (
                      <li key={p.id} className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm">
                        <Rosto p={p.lider} className="h-7 w-7 rounded-full text-[10px]" /> {nomeCurto(p.lider.nome)}
                      </li>
                    ))}
                  </ul>
                </motion.section>
              )}
            </AnimatePresence>

            <div role="tablist" aria-label="Ver" className="mx-auto flex w-fit gap-1 rounded-full bg-white/[0.06] p-1 text-sm">
              {([['categorias', 'Categorias'], ['agora', 'Se acabasse agora'], ['ranking', 'Mais votados']] as const).map(([v, t]) => (
                <button key={v} type="button" role="tab" aria-selected={aba === v} onClick={() => setAba(v)}
                  className={cn('rounded-full px-4 py-1.5 font-semibold transition', aba === v ? DOURADO : 'text-white/70 hover:text-white')}>{t}</button>
              ))}
            </div>

            {!a.parcial && (
              <p className="rounded-2xl border border-dashed border-white/20 p-6 text-center text-sm text-white/60">
                A contagem ainda não chegou para esta votação. Tente atualizar daqui a pouco.
              </p>
            )}

            {a.parcial && aba === 'categorias' && (
              <ul className={cn('grid gap-3 sm:grid-cols-2 xl:grid-cols-3', borrar)}>
                {a.parcial.map(r => <CartaoDaCategoria key={r.pergunta.id} r={r} pessoas={a.pessoasPorId} novos={novos[r.pergunta.id] ?? 0} />)}
              </ul>
            )}

            {a.parcial && situacao && aba === 'agora' && (
              <section className="space-y-3" aria-label="Se acabasse agora">
                <p className="text-center text-sm text-white/70">
                  {umTitulo
                    ? 'Cada pessoa leva um título só. Onde alguém está na frente em mais de uma categoria, ou deu empate, você decide no fim, na apuração.'
                    : 'Onde deu empate, você decide no fim, na apuração.'}
                  {situacao.pendentes > 0 && <strong className="text-amber-200"> Hoje: {situacao.pendentes} {situacao.pendentes === 1 ? 'categoria pediria' : 'categorias pediriam'} decisão.</strong>}
                </p>
                <ul className={cn('grid gap-2 sm:grid-cols-2 xl:grid-cols-3', borrar)}>
                  {a.parcial.map(r => {
                    const s = situacao.porPergunta.get(r.pergunta.id)!;
                    const lider = r.vencedores.length === 1 ? a.pessoasPorId.get(r.vencedores[0]) : undefined;
                    return (
                      <li key={r.pergunta.id} className={cn('flex items-center gap-3 rounded-2xl p-3', VIDRO, s.pendente && 'border-amber-300/50')}>
                        <span className="text-2xl" aria-hidden="true">{r.pergunta.emoji}</span>
                        {lider ? <Rosto p={lider} className="h-11 w-11 shrink-0 rounded-xl text-sm" /> : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-lg">{r.vencedores.length ? '⚖️' : '…'}</span>}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs text-white/60">{r.pergunta.texto}</p>
                          <p className="truncate font-bold">
                            {r.vencedores.length === 0 ? 'Sem votos ainda' : r.vencedores.length === 1 ? nome(r.vencedores[0]) : `Empate: ${r.vencedores.map(nome).join(' × ')}`}
                          </p>
                          {s.repetidos.length > 0 && (
                            <p className="truncate text-[11px] text-amber-200">
                              {s.repetidos.map(x => `${nome(x.id)} também lidera ${x.outras.map(p => p.emoji).join(' ')}`).join(' · ')}
                            </p>
                          )}
                        </div>
                        {s.pendente && <span className="shrink-0 rounded-full bg-amber-300/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">decidir</span>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {a.parcial && aba === 'ranking' && (
              <ol className={cn('mx-auto w-full max-w-2xl space-y-2', borrar)} aria-label="Mais votados">
                {a.destaques.length === 0 && <li className="text-center text-sm text-white/60">Ninguém tem voto ainda.</li>}
                {a.destaques.slice(0, 15).map((d, n) => {
                  const p = a.pessoasPorId.get(d.id);
                  const max = a.destaques[0]?.votos || 1;
                  return (
                    <motion.li layout key={d.id} className={cn('flex items-center gap-3 rounded-2xl p-2.5 pr-4', VIDRO, n === 0 && 'border-amber-300/50')}>
                      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-black', n < 3 ? DOURADO : 'bg-white/10')}>{n + 1}</span>
                      <Rosto p={p} className="h-11 w-11 shrink-0 rounded-xl text-sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{p ? nomeCurto(p.nome) : 'Colega'}</p>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                          <div className="h-full rounded-full bg-amber-300" style={{ width: `${(d.votos / max) * 100}%` }} />
                        </div>
                      </div>
                      <div className="shrink-0 text-right text-xs leading-tight">
                        <p className="text-base font-black tabular-nums">{d.votos}</p>
                        <p className="text-white/60">{d.naFrente ? `lidera ${d.naFrente}` : 'votos'}</p>
                      </div>
                    </motion.li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </main>
    </div>,
    document.body,
  );
}

/** Uma categoria: quem está na frente em destaque, os seguintes com barra. */
function CartaoDaCategoria({ r, pessoas, novos }: { r: ResultadoDaPergunta; pessoas: ReadonlyMap<string, Candidato>; novos: number }) {
  const comVoto = r.linhas.filter(l => l.votos > 0);
  const empate = r.vencedores.length > 1;
  const lider = comVoto[0];
  const p = lider ? pessoas.get(lider.id) : undefined;
  return (
    <li className={cn('relative flex flex-col gap-3 rounded-3xl p-4 transition-colors', VIDRO, novos > 0 && 'border-emerald-300/60 bg-emerald-400/[0.08]')}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold leading-snug"><span className="mr-1.5 text-2xl align-middle" aria-hidden="true">{r.pergunta.emoji}</span>{r.pergunta.texto}</p>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums">{r.total} {r.total === 1 ? 'voto' : 'votos'}</span>
          <AnimatePresence>
            {novos > 0 && (
              <motion.span key="novo" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}
                className="rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-black text-slate-900">+{novos}</motion.span>
            )}
          </AnimatePresence>
        </span>
      </div>

      {!lider ? (
        <p className="rounded-2xl bg-white/5 py-6 text-center text-sm text-white/50">Ainda sem votos</p>
      ) : (
        <div className={cn('flex items-center gap-3 rounded-2xl p-2.5', empate ? 'bg-white/5' : 'bg-amber-300/10')}>
          <span className="relative shrink-0">
            <Rosto p={p} className="h-16 w-16 rounded-2xl text-xl" />
            {!empate && <Crown className="absolute -right-2 -top-2 h-6 w-6 rotate-12 fill-amber-300 text-amber-300 drop-shadow" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/80">{empate ? `Empate · ${r.vencedores.length} com ${lider.votos}` : 'Na frente'}</p>
            <p className="truncate text-lg font-black">{empate ? r.vencedores.map(id => nomeCurto(pessoas.get(id)?.nome ?? 'Colega')).join(' × ') : nomeCurto(p?.nome ?? 'Colega')}</p>
            <p className="text-xs text-white/60 tabular-nums">{lider.votos} {lider.votos === 1 ? 'voto' : 'votos'} · {lider.pct.toLocaleString('pt-BR')}%</p>
          </div>
        </div>
      )}

      {comVoto.length > 1 && (
        <ul className="space-y-1.5">
          {comVoto.slice(1, 4).map((l, n) => {
            const q = pessoas.get(l.id);
            return (
              <motion.li layout key={l.id} className="flex items-center gap-2 text-sm">
                <span className="w-5 text-right text-xs tabular-nums text-white/50">{n + 2}º</span>
                <Rosto p={q} className="h-7 w-7 shrink-0 rounded-lg text-[10px]" />
                <span className="min-w-0 flex-1 truncate">{q ? nomeCurto(q.nome) : 'Colega'}</span>
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                  <span className="block h-full rounded-full bg-white/50" style={{ width: `${lider ? (l.votos / lider.votos) * 100 : 0}%` }} />
                </span>
                <span className="w-6 text-right text-xs font-semibold tabular-nums">{l.votos}</span>
              </motion.li>
            );
          })}
          {comVoto.length > 4 && <li className="pl-7 text-[11px] text-white/50">+ {comVoto.length - 4} com voto</li>}
        </ul>
      )}
    </li>
  );
}
