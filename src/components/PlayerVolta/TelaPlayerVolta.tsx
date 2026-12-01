/**
 * TelaPlayerVolta — o card «O player vai voltar» (30/11/2026), para a liderança
 * e a gerência: de um lado o aviso e o que a resposta precisa ter para valer;
 * do outro, a busca e as músicas escolhidas (3 a 5).
 *
 * A busca é a do próprio player (`SomAmbiente/youtube.ts`), que toca no YouTube:
 * só dispara no Enter/botão, porque a cota do dia é uma só para todo mundo. Quem
 * não acha (ou pega a cota no fim) cola um link do YouTube ou do Spotify.
 *
 * `onEnviar` ausente = demonstração: nada vai para o banco.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import {
  Check, CheckCircle2, Circle, Clock, Link2, Loader2, Music, Play, Plus, RotateCcw, Search, Send, ShieldCheck, Square, Trash2, X, Zap, type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { enderecoYoutube, lerLink } from '@/components/SomAmbiente/links';
import { liberarSilencio, silenciar } from '@/components/SomAmbiente/motor';
import { ErroBusca, buscaConfigurada, buscarMusicas, type ResultadoYoutube } from '@/components/SomAmbiente/youtube';
import { cn } from '@/lib/utils';
import { MAXIMO, MINIMO, chaveDaMusica, linkDeMusica, mesmaMusica, musicaDaBusca, situacaoDaResposta, textoValido, type Musica } from './musicas';
import './playerVolta.css';

const LETRAS_MIN = 2;
const SILENCIO = 'player-volta';

interface Props {
  /** As músicas já escolhidas (rascunho, ou a resposta devolvida). */
  inicial?: readonly Musica[];
  /** Resposta devolvida: por quê, e o que tinha nela (a mesma não vai de novo). */
  devolvida?: { motivo: string | null; musicas: readonly Musica[] } | null;
  /** Guarda o rascunho de quem fecha para responder depois. */
  onMudar?: (musicas: Musica[]) => void;
  onEnviar?: (musicas: Musica[]) => Promise<void>;
  onFechar: () => void;
  /** Só o laboratório troca: busca de mentira quando o ambiente não tem a chave. */
  buscar?: (termo: string, sinal?: AbortSignal) => Promise<ResultadoYoutube[]>;
  demo?: boolean;
  /** Quem organiza respondendo de verdade para testar. */
  teste?: boolean;
}

const retrato = (l: readonly Musica[]) => l.map(chaveDaMusica).sort().join('#');

const mensagemDaBusca = (e: unknown) => {
  const motivo = e instanceof ErroBusca ? e.motivo : 'outro';
  if (motivo === 'cota') return 'As buscas de hoje acabaram. Cole o link da música ou volte amanhã.';
  if (motivo === 'sem_chave') return 'A busca não está configurada neste ambiente. Cole o link da música.';
  if (motivo === 'rede') return 'Sem conexão com o YouTube. Confira a internet e tente de novo.';
  return 'A busca não respondeu. Tente de novo em instantes, ou cole o link da música.';
};

function Capa({ url, className }: { url: string | null; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  useEffect(() => setFalhou(false), [url]);
  return url && !falhou
    ? <img src={url} alt="" draggable={false} decoding="async" onError={() => setFalhou(true)} className={cn('shrink-0 object-cover', className)} />
    : <span className={cn('grid shrink-0 place-items-center bg-muted text-muted-foreground', className)} aria-hidden="true"><Music className="h-5 w-5" /></span>;
}

/** O toca-discos: o rótulo é a capa da música que está tocando (ou da última escolhida). */
function TocaDiscos({ capa, tocando, className }: { capa: string | null; tocando: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <defs><clipPath id="pv-rotulo"><circle cx="92" cy="104" r="34" /></clipPath></defs>
      <g className={cn('pv-disco', tocando && 'tocando')}>
        <circle cx="92" cy="104" r="88" fill="#131313" />
        {[80, 72, 64, 56, 48, 41].map(r => <circle key={r} cx="92" cy="104" r={r} fill="none" stroke="#fff" strokeOpacity={r === 64 ? 0.2 : 0.09} />)}
        {/* O brilho do vinil: é o que mostra que está girando. */}
        <path d="M92 104 L36 36 A88 88 0 0 1 60 22 Z" fill="#fff" fillOpacity="0.07" />
        <path d="M92 104 L148 172 A88 88 0 0 1 124 186 Z" fill="#fff" fillOpacity="0.07" />
        <circle cx="92" cy="104" r="34" fill="#f4efe6" />
        {capa
          ? <image href={capa} x="58" y="70" width="68" height="68" preserveAspectRatio="xMidYMid slice" clipPath="url(#pv-rotulo)" />
          : (
            <g transform="translate(70 82) scale(1.8)" fill="none" stroke="#131313" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" fill="#131313" /><circle cx="18" cy="16" r="3" fill="#131313" />
            </g>
          )}
        {capa && <circle cx="92" cy="104" r="4" fill="#131313" />}
      </g>
      <g className={cn('pv-braco', tocando && 'tocando')} stroke="#e8e8e8" fill="none" strokeLinecap="round">
        <path d="M176 26 L172 112 L148 142" strokeWidth="4" />
        <path d="M152 137 L142 150" strokeWidth="9" />
        <circle cx="176" cy="26" r="11" fill="#e8e8e8" stroke="#131313" strokeWidth="3" />
      </g>
    </svg>
  );
}

/** `icone`: regra que o card só informa; sem ele, a que o card confere. */
function Regra({ ok, icone, children }: { ok?: boolean; icone?: LucideIcon; children: React.ReactNode }) {
  const Icone = icone ?? (ok ? CheckCircle2 : Circle);
  return (
    <li className="flex items-start gap-2.5 text-[15px] leading-snug">
      <Icone className={cn('mt-0.5 h-5 w-5 shrink-0', !ok && !icone && 'opacity-60')} aria-hidden="true" />
      <span>{children}{!icone && <span className="sr-only">{ok ? ' (feito)' : ' (falta)'}</span>}</span>
    </li>
  );
}

const tocavel = (link: string) => lerLink(link)?.plataforma === 'youtube';

function BotaoOuvir({ musica, tocando, onAlternar }: { musica: Pick<Musica, 'titulo' | 'link'>; tocando: boolean; onAlternar: (link: string) => void }) {
  if (!tocavel(musica.link)) return null;
  return (
    <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => onAlternar(musica.link)}
      aria-label={tocando ? `Parar ${musica.titulo}` : `Ouvir ${musica.titulo}`}>
      {tocando ? <Square className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4" />}
    </Button>
  );
}

/** O vídeo da música que a pessoa está ouvindo (o YouTube exige o player à vista). */
function Video({ musica }: { musica: Pick<Musica, 'titulo' | 'link'> }) {
  const link = lerLink(musica.link);
  if (!link || link.plataforma !== 'youtube') return null;
  return (
    <iframe title={`Tocando ${musica.titulo}`} src={enderecoYoutube(link, window.location.origin)}
      allow="autoplay; encrypted-media" className="aspect-video w-full max-w-md rounded-lg border-0 bg-black" />
  );
}

function ColarLink({ onAdicionar, onCancelar }: { onAdicionar: (m: Musica) => string | null; onCancelar: () => void }) {
  const [titulo, setTitulo] = useState('');
  const [artista, setArtista] = useState('');
  const [link, setLink] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const adicionar = (e: React.FormEvent) => {
    e.preventDefault();
    const url = linkDeMusica(link);
    if (!textoValido(titulo)) { setErro('Escreva o nome da música.'); return; }
    if (!textoValido(artista)) { setErro('Escreva o nome do artista.'); return; }
    if (!url) { setErro('Cole o link de uma música do YouTube ou do Spotify (playlist não vale).'); return; }
    const recusa = onAdicionar({
      titulo: titulo.trim(), artista: artista.trim(), link: url, origem: 'link',
      capa: url.includes('youtube.com') ? `https://i.ytimg.com/vi/${url.split('v=')[1]}/mqdefault.jpg` : null,
    });
    if (recusa) setErro(recusa); else onCancelar();
  };

  return (
    <form onSubmit={adicionar} className="space-y-3 rounded-xl border bg-muted/30 p-3 sm:p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label htmlFor="pv-titulo">Nome da música</Label><Input id="pv-titulo" maxLength={120} value={titulo} onChange={e => setTitulo(e.target.value)} autoFocus /></div>
        <div className="space-y-1"><Label htmlFor="pv-artista">Artista</Label><Input id="pv-artista" maxLength={120} value={artista} onChange={e => setArtista(e.target.value)} /></div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="pv-link">Link do YouTube ou do Spotify</Label>
        <Input id="pv-link" maxLength={400} placeholder="https://" value={link} onChange={e => setLink(e.target.value)} />
      </div>
      {erro && <p role="alert" className="text-sm font-medium text-destructive">{erro}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancelar}>Voltar para a busca</Button>
        <Button type="submit" size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> Adicionar música</Button>
      </div>
    </form>
  );
}

export function TelaPlayerVolta({ inicial = [], devolvida, onMudar, onEnviar, onFechar, buscar = buscarMusicas, demo, teste }: Props) {
  const [escolhidas, setEscolhidas] = useState<Musica[]>(() => [...inicial]);
  const [termo, setTermo] = useState('');
  const [achadas, setAchadas] = useState<Musica[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erroBusca, setErroBusca] = useState<string | null>(null);
  const [tocando, setTocando] = useState<string | null>(null);
  const abortar = useRef<AbortController | null>(null);
  const [colando, setColando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [enviadas, setEnviadas] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const configurada = buscar !== buscarMusicas || buscaConfigurada();

  const s = situacaoDaResposta(escolhidas);
  const igualADevolvida = !!devolvida && retrato(devolvida.musicas) === retrato(escolhidas);
  const podeEnviar = s.ok && !igualADevolvida;
  const cheia = escolhidas.length >= MAXIMO;
  const jaEscolhida = (m: Musica) => escolhidas.some(x => mesmaMusica(x, m));
  const alternar = (link: string) => setTocando(t => (t === link ? null : link));

  const mudar = (lista: Musica[]) => { setEscolhidas(lista); setErro(null); onMudar?.(lista); };

  // Só no Enter/botão: cada busca gasta 1% da cota do dia de todo mundo (`youtube.ts`).
  const buscarAgora = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = termo.trim();
    if (t.length < LETRAS_MIN || !configurada) return;
    abortar.current?.abort();
    const c = new AbortController();
    abortar.current = c;
    setBuscando(true);
    setErroBusca(null);
    setTocando(null);
    try {
      const lista = (await buscar(t, c.signal)).map(musicaDaBusca);
      if (!c.signal.aborted) setAchadas(lista);
    } catch (err) {
      if (c.signal.aborted) return;
      setAchadas(null);
      setErroBusca(mensagemDaBusca(err));
    } finally {
      if (!c.signal.aborted) setBuscando(false);
    }
  };
  const limparBusca = () => { abortar.current?.abort(); setTermo(''); setAchadas(null); setErroBusca(null); setBuscando(false); };
  useEffect(() => () => abortar.current?.abort(), []);

  // Ouvindo uma música aqui, o player do topo fica quieto.
  useEffect(() => {
    if (!tocando) return;
    silenciar(SILENCIO);
    return () => liberarSilencio(SILENCIO);
  }, [tocando]);

  // Esc limpa a busca e, sem busca, fecha; a página de trás não rola.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || enviando) return;
      if (termo) { abortar.current?.abort(); setTermo(''); setAchadas(null); setErroBusca(null); setBuscando(false); } else onFechar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onFechar, enviando, termo]);
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = antes; };
  }, []);

  /** Devolve o motivo quando não dá para adicionar. */
  const adicionar = (m: Musica): string | null => {
    if (cheia) return `São no máximo ${MAXIMO} músicas.`;
    if (jaEscolhida(m)) return 'Você já escolheu esta música.';
    mudar([...escolhidas, m]);
    limparBusca();
    return null;
  };

  const confirmar = async () => {
    if (!podeEnviar || enviando) return;
    setEnviando(true);
    setErro(null);
    setTocando(null);
    try {
      if (onEnviar) await onEnviar(escolhidas);
      setEnviadas(true);
    } catch (e) {
      setErro(e instanceof Error && e.message ? e.message : 'Não deu para enviar. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  };

  const noAr = tocando ? [...escolhidas, ...(achadas ?? [])].find(m => m.link === tocando) : undefined;
  const capaDoDisco = noAr?.capa ?? [...escolhidas].reverse().find(m => m.capa)?.capa ?? null;
  // Sempre 3 lugares; escolhidas as 3, abre mais um (opcional) até o máximo.
  const lugares = Math.min(MAXIMO, Math.max(MINIMO, escolhidas.length + (escolhidas.length >= MINIMO ? 1 : 0)));

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="pv-titulo-card"
      className="fixed inset-0 z-[95] flex items-stretch justify-center bg-black/60 print:hidden sm:items-center sm:p-6">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}
        className="relative flex w-full flex-col overflow-y-auto bg-card text-card-foreground shadow-2xl sm:max-h-[min(46rem,100%)] sm:max-w-5xl sm:rounded-2xl lg:flex-row lg:overflow-hidden">

        {/* O aviso */}
        <section className="relative shrink-0 overflow-hidden bg-primary p-6 text-primary-foreground sm:p-8 lg:flex lg:w-[23rem] lg:flex-col lg:overflow-y-auto">
          <p className="pr-24 text-sm font-semibold opacity-90 lg:pr-0">Para a liderança e a gerência{demo ? ' (demonstração)' : teste ? ' (teste)' : ''}</p>
          <h1 id="pv-titulo-card" className="mt-1 max-w-[12ch] text-[2rem] font-extrabold leading-[1.05] tracking-tight sm:text-[2.6rem]">
            O player vai voltar!
          </h1>
          <TocaDiscos capa={capaDoDisco} tocando={!!noAr}
            className="absolute -right-10 -top-6 h-40 w-40 lg:static lg:mx-auto lg:my-5 lg:h-auto lg:max-h-[13rem] lg:w-full" />
          <p className="mt-4 text-[15px] leading-relaxed lg:mt-0">
            As músicas de vocês vão ser a base da nova playlist. Escolha <strong>pelo menos 3</strong>, as que você mais gosta.
          </p>
          <h2 className="mt-5 text-sm font-bold">Para a resposta valer</h2>
          <ul className="mt-2 space-y-2.5">
            <Regra ok={s.faltam === 0}>Pelo menos <strong>3 músicas</strong> diferentes</Regra>
            <Regra icone={Zap}>Pelo menos <strong>1 delas precisa ser animada</strong></Regra>
            <Regra icone={ShieldCheck}>
              <strong>Resposta válida:</strong> músicas de verdade, com nome e artista certos. Resposta inválida volta para você escolher de novo.
            </Regra>
          </ul>
        </section>

        {/* A escolha */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
            <h2 className="text-lg font-bold">{enviadas ? 'Músicas enviadas' : 'As suas músicas'}</h2>
            <Button variant="ghost" size="sm" onClick={onFechar} disabled={enviando} className="gap-1.5">
              {enviadas ? <><X className="h-4 w-4" /> Fechar</> : <><Clock className="h-4 w-4" /> Responder depois</>}
            </Button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 px-4 pb-5 pt-3 sm:px-6 lg:overflow-y-auto">
            {enviadas ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-6 text-center">
                <CheckCircle2 className="h-12 w-12 text-success" />
                <p className="text-xl font-bold">Recebemos as suas músicas!</p>
                <p className="max-w-sm text-[15px] text-muted-foreground">Elas entram na base da nova playlist do player. Obrigado por participar.</p>
              </div>
            ) : (
              <>
                {devolvida && (
                  <div role="alert" className="flex items-start gap-3 rounded-xl border border-warning/50 bg-warning/10 p-3 text-[15px]">
                    <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                    <p><strong>A sua resposta voltou.</strong> {devolvida.motivo || 'Ela não foi considerada válida.'} Ajuste e envie de novo.</p>
                  </div>
                )}

                {colando ? <ColarLink onAdicionar={adicionar} onCancelar={() => setColando(false)} /> : (
                  <div>
                    <form onSubmit={e => { void buscarAgora(e); }} className="flex gap-2">
                      <div className="relative min-w-0 flex-1">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                        <Input ref={campo} value={termo} disabled={cheia || !configurada} maxLength={100}
                          onChange={e => { if (e.target.value) { setTermo(e.target.value); setErroBusca(null); } else limparBusca(); }}
                          aria-label="Buscar música pelo nome ou artista" autoComplete="off" enterKeyHint="search"
                          placeholder={cheia ? `Você já escolheu ${MAXIMO} músicas` : 'Música ou artista'}
                          className="h-12 pl-11 text-base" />
                      </div>
                      <Button type="submit" className="h-12 shrink-0 gap-2 px-5 text-base" disabled={cheia || !configurada || buscando || termo.trim().length < LETRAS_MIN}>
                        {buscando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5 sm:hidden" />}
                        <span className="sr-only sm:not-sr-only">Buscar</span>
                      </Button>
                    </form>

                    {!configurada && <p className="mt-2 text-sm text-muted-foreground">A busca não está configurada neste ambiente. Cole o link da música.</p>}
                    {erroBusca && <p role="alert" className="mt-2 text-sm text-destructive">{erroBusca}</p>}
                    {achadas && achadas.length === 0 && !buscando && (
                      <p className="mt-2 text-sm text-muted-foreground">Nenhuma música encontrada. Confira o nome, ou cole um link do YouTube ou do Spotify.</p>
                    )}
                    {achadas && achadas.length > 0 && (
                      <ul aria-label="Resultados da busca" className="mt-2 max-h-72 divide-y overflow-y-auto rounded-xl border">
                        {achadas.map(m => {
                          const ja = jaEscolhida(m);
                          const toca = tocando === m.link;
                          return (
                            <li key={m.link} className="hover:bg-muted/50">
                              <div className="flex items-center gap-1 pr-2">
                              <button type="button" disabled={ja} className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left disabled:opacity-60"
                                onClick={() => { adicionar(m); campo.current?.focus(); }}>
                                <Capa url={m.capa} className="h-11 w-11 rounded-md" />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[15px] font-semibold">{m.titulo}</span>
                                  <span className="block truncate text-sm text-muted-foreground">{m.artista}</span>
                                </span>
                                <span className={cn('flex shrink-0 items-center gap-1 text-sm font-semibold', ja ? 'text-muted-foreground' : 'text-primary')}>
                                  {ja ? <><Check className="h-4 w-4" /> Escolhida</> : <><Plus className="h-4 w-4" /> Escolher</>}
                                </span>
                              </button>
                              <BotaoOuvir musica={m} tocando={toca} onAlternar={alternar} />
                              </div>
                              {toca && !ja && <div className="px-2 pb-2"><Video musica={m} /></div>}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {!cheia && (
                      <button type="button" onClick={() => { limparBusca(); setColando(true); }}
                        className="mt-2 inline-flex items-center gap-1.5 text-left text-sm font-medium text-primary hover:underline">
                        <Link2 className="h-4 w-4 shrink-0" /> Não achou? Cole um link do YouTube ou do Spotify
                      </button>
                    )}
                  </div>
                )}
              </>
            )}

            <ol className="space-y-2">
              {Array.from({ length: enviadas ? escolhidas.length : lugares }, (_, i) => {
                const m = escolhidas[i];
                if (!m) {
                  return (
                    <li key={`vazio-${i}`} className="flex h-[4.25rem] items-center gap-3 rounded-xl border border-dashed px-3 text-[15px] text-muted-foreground">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-muted text-base font-bold tabular-nums">{i + 1}</span>
                      {i < MINIMO ? `Escolha a ${i + 1}ª música` : 'Quer mais uma? (opcional)'}
                    </li>
                  );
                }
                const toca = tocando === m.link;
                return (
                  <motion.li key={chaveDaMusica(m)} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border p-2.5">
                    <Capa url={m.capa} className="h-11 w-11 rounded-md" />
                    <div className="min-w-[8rem] flex-1">
                      <p className="flex items-center gap-2 text-[15px] font-semibold">
                        <span className="truncate">{m.titulo}</span>
                        {toca && <span className="pv-barras shrink-0 text-primary" aria-hidden="true"><i /><i /><i /></span>}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">{m.artista}</p>
                    </div>
                    <div className="ml-auto flex items-center gap-1">
                      <BotaoOuvir musica={m} tocando={toca} onAlternar={alternar} />
                      {!enviadas && (
                        <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-destructive"
                          aria-label={`Tirar ${m.titulo}`} onClick={() => { if (toca) setTocando(null); mudar(escolhidas.filter((_, j) => j !== i)); }}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    {toca && <div className="w-full"><Video musica={m} /></div>}
                  </motion.li>
                );
              })}
            </ol>
          </div>

          <footer className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t bg-card px-4 py-3 sm:px-6"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}>
            {enviadas ? <Button size="lg" className="ml-auto h-12 min-w-[10rem] text-base" onClick={onFechar}>Fechar</Button> : (
              <>
                <p aria-live="polite" className={cn('min-w-0 text-[15px]', erro ? 'font-medium text-destructive' : podeEnviar ? 'font-semibold text-success' : 'text-muted-foreground')}>
                  {erro ?? (s.ok && igualADevolvida ? 'Mude o que não valeu para enviar de novo' : s.frase)}
                </p>
                <Button size="lg" className="h-12 w-full gap-2 text-base sm:w-auto sm:min-w-[13rem]" disabled={!podeEnviar || enviando} onClick={() => { void confirmar(); }}>
                  {enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />} Enviar minhas músicas
                </Button>
              </>
            )}
          </footer>
        </section>
      </motion.div>
    </div>,
    document.body,
  );
}
