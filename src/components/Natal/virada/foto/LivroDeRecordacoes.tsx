import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, Heart, Loader2, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthOpcional } from '@/hooks/useAuth';
import { FotoDaDupla, FotoDaDuplaResolvida } from './modelos';
import { baixarFoto, fotoEmDados, nomeDoArquivo } from './imagem';
import { chaveDaFoto, temCurtidas, useLivro, type FotoDoLivro } from './livro';
import { NOME_DA_ORDEM, contarNoLivro, fotosDoLivro, montarPaginas, procurarNoLivro, setoresDoLivro, type Conteudo, type OrdemDoLivro } from './paginas';
import { useFotosResolvidas } from '../../trem/passageiros';
import { juntarFotosDoBanco, useMinhasFotos, type MinhaFoto } from './minhasFotos';
import { minhasFotosDoBanco } from './umaPorDupla';
import { TelaDaFoto } from './TelaDaFoto';
import './livro.css';

/*
 * O livro de recordações da roda-gigante (Cleber, 01/12/2026: «um mural bem
 * bonito, como um livro de quem passou pela roda e tirou foto junto; vai
 * aparecendo de todo mundo, mais páginas quanto mais foto; uma animação
 * bonitinha; Natal misturado com Ano Novo»).
 *
 * Fechado, é a capa de veludo vermelho com o dourado, a guirlanda de azevinho
 * em volta da roda-gigante, os flocos e os fogos do 2027. Abre virando a capa
 * (o verso dela é a dedicatória), e cada página tem duas fotos em polaroid,
 * com fita e legenda à mão. As páginas viram de verdade (3D, uma folha por
 * vez). No fim, «continua em 2027…».
 *
 * O marcador «Suas fotos» lista as fotos que você tirou (guardadas neste
 * navegador): as que ainda não foram para o livro abrem de novo para mandar.
 *
 * Abre de qualquer lugar com `abrirLivro()`; o `<LivroDeRecordacoes />` mora
 * uma vez na página (na faixa da roda).
 *
 * 02/12/2026, tarde:
 *   • curtidas — o coração em cada foto publicada; passar o mouse mostra quem
 *     curtiu (a lista inteira, com rolagem);
 *   • o livro vai ter MUITAS páginas, então passar página é fácil: a régua
 *     (arrasta e pula direto para a folha), primeira/última, procurar pessoa
 *     ou setor (vai direto para a página da foto e ela pisca), filtrar por
 *     setor, ordem (do livro, mais novas, mais curtidas), arrastar o dedo no
 *     celular e as teclas ← → Home End PageUp PageDown. Uma folha vira em 3D;
 *     um pulo maior troca as páginas de uma vez, sem virar uma por uma.
 */

// ── Abrir de qualquer lugar ──────────────────────────────────────────────────

let livroAberto: 'livro' | 'minhas' | null = null;
const ouvintes = new Set<() => void>();
export function abrirLivro(aba: 'livro' | 'minhas' = 'livro') { livroAberto = aba; for (const f of ouvintes) f(); }
function fecharLivro() { livroAberto = null; for (const f of ouvintes) f(); }
const useLivroAberto = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => livroAberto, (): null => null);

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;
const dataCurta = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const VIRA_MS = 760;

// ── Os enfeites das páginas (Natal + Ano Novo) ───────────────────────────────

function Azevinho({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 60" aria-hidden="true">
      <path d="M8 30 C14 12 30 10 38 22 C30 22 26 30 28 38 C20 32 12 36 8 30 Z" fill="#2E8B57" stroke="#1E5E3A" strokeWidth={1.5} />
      <path d="M40 20 C50 6 68 10 72 26 C64 22 56 28 56 36 C50 28 42 28 40 20 Z" fill="#3BA66A" stroke="#1E5E3A" strokeWidth={1.5} />
      <path d="M14 30 L32 24 M46 22 L66 26" stroke="#1E5E3A" strokeWidth={1} />
      {[[36, 32], [43, 30], [40, 38]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={5} fill="#D7263D" stroke="#8E1B2E" strokeWidth={1.2} /><circle cx={x - 1.6} cy={y - 1.6} r={1.3} fill="#FFFFFF" opacity={0.7} /></g>)}
    </svg>
  );
}

function Fogos({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 80" aria-hidden="true">
      {[[40, 36, 22, '#E6B422'], [62, 18, 11, '#D7263D'], [18, 16, 9, '#3B7DD8']].map(([x, y, r, c], k) => (
        <g key={k} stroke={String(c)} strokeWidth={2} strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2, X = Number(x), Y = Number(y), R = Number(r);
            return <path key={i} d={`M${X + Math.cos(a) * R * 0.35} ${Y + Math.sin(a) * R * 0.35} L${X + Math.cos(a) * R} ${Y + Math.sin(a) * R}`} />;
          })}
        </g>
      ))}
    </svg>
  );
}

function Floco({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-12 -12 24 24" aria-hidden="true">
      {[0, 60, 120].map(a => (
        <g key={a} transform={`rotate(${a})`} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
          <path d="M0 -10 V10" /><path d="M-3 -7 L0 -4 L3 -7 M-3 7 L0 4 L3 7" fill="none" />
        </g>
      ))}
    </svg>
  );
}

/** A roda-gigante dourada dentro da guirlanda (o brasão da capa). */
function Brasao() {
  return (
    <svg className="lv-brasao" viewBox="-60 -60 120 120" aria-hidden="true">
      {/* a guirlanda */}
      {Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2;
        return <ellipse key={i} cx={Math.cos(a) * 50} cy={Math.sin(a) * 50} rx={9} ry={5} fill={i % 2 ? '#2E8B57' : '#3BA66A'} stroke="#1E5E3A" strokeWidth={1} transform={`rotate(${(a * 180) / Math.PI + 60} ${Math.cos(a) * 50} ${Math.sin(a) * 50})`} />;
      })}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        return <circle key={i} cx={Math.cos(a) * 52} cy={Math.sin(a) * 52} r={3.6} fill="#D7263D" stroke="#7A1022" strokeWidth={0.8} />;
      })}
      {/* a roda */}
      <circle r={34} fill="none" stroke="#F2D27A" strokeWidth={3} />
      <circle r={28} fill="none" stroke="#E6B422" strokeWidth={1.2} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <g key={i}><path d={`M0 0 L${Math.sin(a) * 34} ${-Math.cos(a) * 34}`} stroke="#E6B422" strokeWidth={1.3} /><rect x={Math.sin(a) * 34 - 4} y={-Math.cos(a) * 34} width={8} height={6} rx={2} fill="#F2D27A" /></g>;
      })}
      <circle r={5} fill="#F2D27A" />
      <path d="M-16 46 L0 30 L16 46" stroke="#E6B422" strokeWidth={2.4} fill="none" />
      {/* o laço */}
      <path d="M0 -50 C-14 -62 -22 -50 -8 -46 Z M0 -50 C14 -62 22 -50 8 -46 Z" fill="#D7263D" stroke="#7A1022" strokeWidth={1} />
      <circle cy={-49} r={3.4} fill="#B3162F" />
    </svg>
  );
}

// ── As páginas ───────────────────────────────────────────────────────────────

function Pagina({ lado, numero, children, className }: { lado: 'esq' | 'dir'; numero?: number; children: ReactNode; className?: string }) {
  return (
    <div className={cn('lv-pagina', lado, className)}>
      {lado === 'esq' ? <Azevinho className="lv-canto esq" /> : <Fogos className="lv-canto dir" />}
      <div className="lv-pagina-miolo">{children}</div>
      {numero !== undefined && <span className="lv-numero"><Floco className="lv-floco" /> {numero}</span>}
    </div>
  );
}

// ── A curtida ────────────────────────────────────────────────────────────────

type AoCurtir = (f: FotoDoLivro, sim: boolean) => void;

const iniciais = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).map(p => p[0] ?? '').join('').toUpperCase();

/**
 * A lista de quem curtiu, com a foto de perfil pequena de cada um. Só monta
 * com o mouse em cima (as fotos de perfil são buscadas nessa hora, não para
 * todas as fotos da página).
 */
function QuemCurtiu({ curtidas, meuId }: { curtidas: FotoDoLivro['curtidas']; meuId: string | null }) {
  // eu primeiro; o resto na ordem em que curtiu
  const lista = [...curtidas].sort((a, b) => Number(b.id === meuId) - Number(a.id === meuId));
  const fotos = useFotosResolvidas(lista.map(c => c.foto ?? null));
  const n = lista.length;
  return (
    <div className="lv-quem" role="tooltip">
      <div className="lv-quem-caixa">
        {n === 0 ? <p className="lv-quem-vazio">Ninguém curtiu ainda. Seja o primeiro!</p> : (
          <>
            <p className="lv-quem-titulo"><Heart className="h-3 w-3" fill="currentColor" /> {n === 1 ? '1 curtida' : `${n} curtidas`}</p>
            <ul>
              {lista.map((c, i) => (
                <li key={c.id}>
                  <span className="lv-quem-foto">
                    {fotos[i] ? <img src={fotos[i] ?? undefined} alt="" loading="lazy" /> : <span>{iniciais(c.nome)}</span>}
                  </span>
                  <span className="lv-quem-nome">{c.id === meuId ? 'Você' : c.nome}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/** O coração da foto: clicar curte (ou tira); passar o mouse mostra quem curtiu. */
function Curtir({ f, meuId, aoCurtir, claro }: { f: FotoDoLivro; meuId: string | null; aoCurtir: AoCurtir | null; claro?: boolean }) {
  const [vendo, setVendo] = useState(false);
  if (f.publicadaEm === null || !aoCurtir) return null;
  const curti = !!meuId && f.curtidas.some(c => c.id === meuId);
  const n = f.curtidas.length;
  return (
    <div className={cn('lv-curtir', claro && 'claro')} onClick={e => e.stopPropagation()}
      onMouseEnter={() => setVendo(true)} onMouseLeave={() => setVendo(false)}
      onFocus={() => setVendo(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setVendo(false); }}>
      <button type="button" className={cn('lv-coracao', curti && 'curti')} aria-pressed={curti} disabled={!meuId}
        aria-label={curti ? 'Tirar a curtida' : 'Curtir a foto'} onClick={() => aoCurtir(f, !curti)}>
        <Heart className="lv-coracao-icone" fill={curti ? 'currentColor' : 'none'} strokeWidth={2.4} />
        <span>{n}</span>
      </button>
      {vendo && <QuemCurtiu curtidas={f.curtidas} meuId={meuId} />}
    </div>
  );
}

// ── As fotos nas páginas ─────────────────────────────────────────────────────

function Polaroid({ f, k, aoVer, meuId, aoCurtir, destaque }: {
  f: FotoDoLivro; k: number; aoVer: (f: FotoDoLivro) => void; meuId: string | null; aoCurtir: AoCurtir | null; destaque: boolean;
}) {
  const [a, b] = f.pessoas;
  return (
    <div className={cn('lv-polaroid', k % 2 ? 'direita' : 'esquerda', destaque && 'destaque')}>
      <i className={cn('lv-fita', k % 2 && 'outra')} />
      <button type="button" className="lv-polaroid-ver" onClick={() => aoVer(f)} title="Ver a foto grande">
        <FotoDaDuplaResolvida dados={f} prefixo={`l${f.chave}${f.cabine}${f.semente}`} className="lv-imagem" />
        <span className="lv-legenda">{primeiroNome(a.nome)} & {primeiroNome(b.nome)}</span>
        <span className="lv-legenda-pe">cabine {f.cabine + 1}{a.setor ? ` · ${a.setor}` : ''} · {dataCurta(f.publicadaEm ?? f.quando)}</span>
        {f.publicadaEm === null && <span className="lv-falta">{f.envieiEu ? 'só você vê: falta o par enviar' : 'só você vê: falta você enviar (em «Suas fotos»)'}</span>}
      </button>
      <Curtir f={f} meuId={meuId} aoCurtir={aoCurtir} />
    </div>
  );
}

interface Contexto {
  numeros: { fotos: number; pessoas: number };
  filtrado: boolean;
  aoVer: (f: FotoDoLivro) => void;
  meuId: string | null;
  aoCurtir: AoCurtir | null;
  destaque: string | null;
}

function ConteudoDaPagina({ c, lado, ctx }: { c: Conteudo; lado: 'esq' | 'dir'; ctx: Contexto }) {
  if (c.tipo === 'verso') {
    return (
      <div className="lv-verso">
        <div className="lv-verso-papel">
          <p className="lv-mao">Este livro é de todo mundo que girou junto na roda-gigante da virada.</p>
          <p className="lv-mao menor">Cada foto aqui foi mandada pelas DUAS pessoas da cabine. Que 2027 venha com muitas voltas assim!</p>
          <p className="lv-assina">— Natal de 2026 &nbsp;★&nbsp; Ano Novo de 2027</p>
        </div>
      </div>
    );
  }
  if (c.tipo === 'abertura') {
    const { fotos, pessoas } = ctx.numeros;
    return (
      <Pagina lado={lado} numero={1} className="lv-abertura">
        <p className="lv-sobre">Roda-Gigante da Virada</p>
        <h3 className="lv-h">Quem passou pela roda</h3>
        <p className="lv-texto">Duplas do mesmo setor, sorteadas da fila, que deram uma volta lá no alto e guardaram a foto aqui.</p>
        <div className="lv-numeros">
          <span><b>{fotos}</b>{fotos === 1 ? 'foto' : 'fotos'}</span>
          <span><b>{pessoas}</b>{pessoas === 1 ? 'pessoa' : 'pessoas'}</span>
        </div>
        <svg className="lv-abertura-roda" viewBox="0 0 160 120" aria-hidden="true">
          <circle cx={80} cy={56} r={46} fill="none" stroke="#C9A24A" strokeWidth={3} />
          {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <g key={i}><path d={`M80 56 L${80 + Math.sin(a) * 46} ${56 - Math.cos(a) * 46}`} stroke="#C9A24A" strokeWidth={1.4} /><rect x={80 + Math.sin(a) * 46 - 7} y={56 - Math.cos(a) * 46} width={14} height={11} rx={3} fill={['#E0464B', '#2F8FD8', '#F2B544', '#8E5BD6'][i % 4]} /></g>; })}
          <path d="M60 116 L80 56 L100 116" stroke="#8D6A1F" strokeWidth={3} fill="none" />
        </svg>
        {fotos === 0 && <p className="lv-texto vazio">Ainda não tem foto. Entra na fila da roda, tira a foto com a sua dupla e manda pra cá!</p>}
        {fotos > 0 && ctx.filtrado && <p className="lv-texto vazio">Mostrando só as fotos do filtro escolhido.</p>}
      </Pagina>
    );
  }
  if (c.tipo === 'fotos') {
    return (
      <Pagina lado={lado} numero={c.n}>
        <div className="lv-fotos">
          {c.fotos.map((f, k) => (
            <Polaroid key={chaveDaFoto(f)} f={f} k={k} aoVer={ctx.aoVer} meuId={ctx.meuId} aoCurtir={ctx.aoCurtir} destaque={ctx.destaque === chaveDaFoto(f)} />
          ))}
        </div>
      </Pagina>
    );
  }
  if (c.tipo === 'fim') {
    return (
      <Pagina lado={lado} className="lv-fim">
        <Fogos className="lv-fim-fogos" />
        <p className="lv-mao grande">Continua em 2027…</p>
        <p className="lv-texto">Tem espaço para muito mais. Entra na fila da roda-gigante e tira a sua com a sua dupla!</p>
        <Azevinho className="lv-fim-azevinho" />
      </Pagina>
    );
  }
  return <Pagina lado={lado}><p className="lv-mao menor apagado">(espaço para a próxima dupla)</p></Pagina>;
}

// ── A foto grande (de qualquer um) ───────────────────────────────────────────

function VerFoto({ f, aoFechar, meuId, aoCurtir }: { f: FotoDoLivro; aoFechar: () => void; meuId: string | null; aoCurtir: AoCurtir | null }) {
  const [hrefs, setHrefs] = useState<[string | null, string | null]>([null, null]);
  const diretas = useFotosResolvidas([f.pessoas[0].foto, f.pessoas[1].foto]);
  const [baixando, setBaixando] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const fotoA = f.pessoas[0].foto, fotoB = f.pessoas[1].foto;
  useEffect(() => {
    let vivo = true;
    void Promise.all([fotoEmDados(fotoA), fotoEmDados(fotoB)]).then(([a, b]) => { if (vivo) setHrefs([a, b]); });
    return () => { vivo = false; };
  }, [fotoA, fotoB]);
  const baixar = async () => {
    const el = caixa.current?.querySelector('svg');
    if (!el) return;
    setBaixando(true);
    try { await baixarFoto(el, nomeDoArquivo(f.pessoas.map(p => p.nome), f.quando)); } catch { toast.error('Não deu para baixar a foto.'); } finally { setBaixando(false); }
  };
  return (
    <div className="lv-ver" onClick={aoFechar}>
      <div className="lv-ver-caixa" onClick={e => e.stopPropagation()}>
        <div ref={caixa} className="fc-polaroid"><FotoDaDupla dados={f} hrefs={[hrefs[0] ?? diretas[0], hrefs[1] ?? diretas[1]]} prefixo={`g${f.semente}`} className="fc-imagem" /></div>
        <div className="lv-ver-botoes">
          <Curtir f={f} meuId={meuId} aoCurtir={aoCurtir} claro />
          <button type="button" className="fc-btn" onClick={() => void baixar()} disabled={baixando}>
            {baixando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Baixar
          </button>
          <button type="button" className="fc-btn claro" onClick={aoFechar}>Voltar para o livro</button>
        </div>
      </div>
    </div>
  );
}

// ── Suas fotos ───────────────────────────────────────────────────────────────

function SuasFotos({ minhas, doLivro, meuId, aoAbrir }: { minhas: readonly MinhaFoto[]; doLivro: FotoDoLivro[] | null; meuId: string | null; aoAbrir: (f: MinhaFoto) => void }) {
  if (!minhas.length) {
    return <div className="lv-minhas-vazio"><p className="lv-mao">Você ainda não tirou foto na roda.</p><p className="lv-texto">Quando estiver numa cabine com a sua dupla, clica na câmera dela. As fotos que você tirar ficam guardadas aqui.</p></div>;
  }
  return (
    <div className="lv-minhas">
      {minhas.map(m => {
        const l = doLivro?.find(x => chaveDaFoto(x) === chaveDaFoto(m));
        // o número da foto vem do banco: o desenho fica igual ao do livro
        const f: MinhaFoto = l?.numero && !m.numero ? { ...m, numero: l.numero } : m;
        const par = f.pessoas.find(p => p.id !== meuId) ?? f.pessoas[1];
        const status = l?.publicadaEm ? 'no-livro' : l?.envieiEu || f.enviei ? 'falta-par' : 'nao-enviada';
        return (
          <button key={chaveDaFoto(f)} type="button" className="lv-minha" onClick={() => aoAbrir(f)}>
            <FotoDaDuplaResolvida dados={f} prefixo={`m${f.semente}`} className="lv-imagem" />
            <span className="lv-minha-nomes">{f.pessoas.map(p => primeiroNome(p.nome)).join(' & ')} · {dataCurta(f.quando)}</span>
            <span className={cn('lv-minha-status', status)}>
              {status === 'no-livro' ? `✓ No livro${l && l.curtidas.length ? ` · ♥ ${l.curtidas.length}` : ''}` : status === 'falta-par' ? `Falta ${primeiroNome(par.nome)} enviar` : 'Ainda não enviada · abrir para enviar'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ── Procurar e filtrar ───────────────────────────────────────────────────────

function Procurar({ lista, aoIr }: { lista: readonly FotoDoLivro[]; aoIr: (folha: number, f: FotoDoLivro) => void }) {
  const [termo, setTermo] = useState('');
  const [aberto, setAberto] = useState(false);
  const achados = useMemo(() => procurarNoLivro(lista, termo), [lista, termo]);
  const ir = (i: number) => {
    const a = achados[i];
    if (!a) return;
    aoIr(a.folha, a.foto);
    setAberto(false);
  };
  return (
    <div className="lv-procura" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAberto(false); }}>
      <Search className="lv-procura-lupa" aria-hidden="true" />
      <input value={termo} onChange={e => { setTermo(e.target.value); setAberto(true); }} onFocus={() => setAberto(true)}
        onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter') ir(0); if (e.key === 'Escape') { setTermo(''); setAberto(false); } }}
        placeholder="Procurar pessoa ou setor…" aria-label="Procurar pessoa ou setor no livro" />
      {termo && <button type="button" className="lv-procura-limpar" onClick={() => setTermo('')} aria-label="Limpar a busca"><X className="h-3.5 w-3.5" /></button>}
      {aberto && termo.trim().length >= 2 && (
        <ul className="lv-procura-lista">
          {achados.length === 0 && <li className="lv-procura-nada">Ninguém com esse nome no livro.</li>}
          {achados.map((a, i) => (
            <li key={chaveDaFoto(a.foto)}>
              <button type="button" onClick={() => ir(i)}>
                <b>{a.foto.pessoas.map(p => primeiroNome(p.nome)).join(' & ')}</b>
                <span>{a.foto.pessoas[0].setor ?? 'sem setor'} · pág. {a.pagina + 1}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── O livro ──────────────────────────────────────────────────────────────────

export function LivroDeRecordacoes({ meuId }: { meuId: string | null }) {
  const aba = useLivroAberto();
  const aberto = aba !== null;
  const auth = useAuthOpcional();
  const eu = auth?.perfil as { nome?: string | null; foto_url?: string | null } | null | undefined;
  const { fotos, curtir } = useLivro(aberto, { id: meuId, nome: eu?.nome ?? 'Você', foto: eu?.foto_url ?? null });
  const minhas = useMinhasFotos();
  const [capaAberta, setCapaAberta] = useState(false);
  /** A capa terminou de virar: sai de cena (o verso dela é igual à página da esquerda, e ela taparia as folhas virando). */
  const [capaGuardada, setCapaGuardada] = useState(false);
  const [folha, setFolha] = useState(0);
  const [virando, setVirando] = useState<'prox' | 'ant' | null>(null);
  /** Um pulo de mais de uma folha: troca as páginas de uma vez (com um efeito rápido), sem virar uma por uma. */
  const [pulo, setPulo] = useState(0);
  const [vendo, setVendo] = useState<string | null>(null);
  const [reabrindo, setReabrindo] = useState<MinhaFoto | null>(null);
  const [ordem, setOrdem] = useState<OrdemDoLivro>('livro');
  const [setor, setSetor] = useState<string | null>(null);
  /** A foto que a busca achou: pisca na página. */
  const [destaque, setDestaque] = useState<string | null>(null);
  const toque = useRef<{ x: number; y: number } | null>(null);

  // Abriu o livro: traz do banco as fotos das minhas duplas (de qualquer
  // computador), para nenhuma sumir de «Suas fotos» por estar só em outro navegador.
  useEffect(() => {
    if (!aberto || !meuId) return;
    let vivo = true;
    void minhasFotosDoBanco().then(f => { if (vivo) juntarFotosDoBanco(f); });
    return () => { vivo = false; };
  }, [aberto, meuId]);

  useEffect(() => {
    if (aberto) return;
    setCapaAberta(false); setCapaGuardada(false); setFolha(0); setVendo(null); setReabrindo(null); setDestaque(null);
  }, [aberto]);
  // Abriu o livro: a capa vira sozinha logo depois.
  useEffect(() => {
    if (aba !== 'livro' || capaAberta) return;
    const id = window.setTimeout(() => setCapaAberta(true), 650);
    return () => window.clearTimeout(id);
  }, [aba, capaAberta]);
  useEffect(() => {
    if (!destaque) return;
    const id = window.setTimeout(() => setDestaque(null), 2600);
    return () => window.clearTimeout(id);
  }, [destaque]);

  const lista = useMemo(() => fotosDoLivro(fotos ?? [], ordem, setor), [fotos, ordem, setor]);
  const paginas = useMemo(() => montarPaginas(lista), [lista]);
  const numeros = useMemo(() => contarNoLivro(fotos ?? []), [fotos]);
  const setores = useMemo(() => setoresDoLivro(fotos ?? []), [fotos]);
  // Folha `s`: à esquerda, o verso da capa (s = 0) ou a página 2s−1; à direita, a página 2s.
  const folhas = Math.ceil(paginas.length / 2);
  const ultima = folhas - 1;
  // o filtro encolheu o livro: não fica numa folha que não existe mais
  useEffect(() => { if (folha > ultima) setFolha(Math.max(0, ultima)); }, [folha, ultima]);
  const esq = (s: number): Conteudo => (s === 0 ? { tipo: 'verso' } : paginas[2 * s - 1] ?? { tipo: 'branco' });
  const dir = (s: number): Conteudo => paginas[2 * s] ?? { tipo: 'branco' };

  const virar = useCallback((para: 'prox' | 'ant') => {
    if (virando) return;
    if (para === 'prox' && folha >= ultima) return;
    if (para === 'ant' && folha <= 0) return;
    setVirando(para);
    window.setTimeout(() => { setFolha(f => f + (para === 'prox' ? 1 : -1)); setVirando(null); }, VIRA_MS);
  }, [virando, folha, ultima]);

  /** Vai para a folha `alvo`: a do lado vira em 3D; mais longe, troca de uma vez. */
  const irPara = useCallback((alvo: number) => {
    const s = Math.max(0, Math.min(ultima, Math.round(alvo)));
    if (virando || s === folha) return;
    if (Math.abs(s - folha) === 1) { virar(s > folha ? 'prox' : 'ant'); return; }
    setFolha(s);
    setPulo(p => p + 1);
  }, [ultima, virando, folha, virar]);

  const mudarFiltro = (novaOrdem: OrdemDoLivro, novoSetor: string | null) => {
    setOrdem(novaOrdem);
    setSetor(novoSetor);
    // as fotos da escolha começam logo na primeira folha de fotos
    setFolha(f => (f === 0 ? 0 : 1));
    setPulo(p => p + 1);
  };

  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (vendo || reabrindo) return;
      if ((e.target as HTMLElement | null)?.closest('input, select, textarea')) return;
      if (e.key === 'Escape') fecharLivro();
      if (e.key === 'ArrowRight') virar('prox');
      if (e.key === 'ArrowLeft') virar('ant');
      if (e.key === 'PageDown') irPara(folha + 5);
      if (e.key === 'PageUp') irPara(folha - 5);
      if (e.key === 'Home') irPara(0);
      if (e.key === 'End') irPara(ultima);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aberto, virar, irPara, folha, ultima, vendo, reabrindo]);

  if (!aberto) return null;
  const vista = vendo ? (fotos ?? []).find(f => chaveDaFoto(f) === vendo) ?? null : null;
  const aoCurtir: AoCurtir | null = meuId && temCurtidas()
    ? (f, sim) => { void curtir(f, sim).then(ok => { if (!ok) toast.error('Não deu para curtir agora. Tenta de novo.'); }); }
    : null;
  const ctx: Contexto = { numeros, filtrado: !!setor, aoVer: f => setVendo(chaveDaFoto(f)), meuId, aoCurtir, destaque };
  const pag = (c: Conteudo, lado: 'esq' | 'dir') => <ConteudoDaPagina c={c} lado={lado} ctx={ctx} />;
  const estaticaEsq = virando === 'ant' ? esq(folha - 1) : esq(folha);
  const estaticaDir = virando === 'prox' ? dir(folha + 1) : dir(folha);
  const totalPaginas = paginas.length;
  const onde = folha === 0 ? 'Abertura' : `Páginas ${2 * folha}–${Math.min(2 * folha + 1, totalPaginas)}`;

  return createPortal(
    <div className="lv-tela" role="dialog" aria-modal="true" aria-label="Livro de recordações da roda-gigante">
      <div className="lv-ceu" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 7) * -0.6}s` }} />)}</div>
      <div className="lv-topo">
        <div className="lv-marcadores">
          <button type="button" className={cn('lv-marcador', aba === 'livro' && 'ativo')} onClick={() => abrirLivro('livro')}>📖 O livro</button>
          <button type="button" className={cn('lv-marcador', aba === 'minhas' && 'ativo')} onClick={() => abrirLivro('minhas')}>📸 Suas fotos{minhas.length ? ` (${minhas.length})` : ''}</button>
        </div>
        <button type="button" className="fc-fechar lv-fechar" onClick={fecharLivro} aria-label="Fechar o livro"><X className="h-5 w-5" /></button>
      </div>

      {aba === 'minhas' ? (
        <div className="lv-minhas-caixa">
          <h3 className="lv-h claro">Suas fotos na roda-gigante</h3>
          <p className="lv-texto claro">Ficam guardadas neste computador. Para entrar no livro, você e a sua dupla precisam enviar — cada um do seu lado.</p>
          <SuasFotos minhas={minhas} doLivro={fotos} meuId={meuId} aoAbrir={setReabrindo} />
        </div>
      ) : (
        <>
          {capaAberta && numeros.fotos > 0 && (
            <div className="lv-ferramentas">
              <Procurar lista={lista} aoIr={(s, f) => { irPara(s); setDestaque(chaveDaFoto(f)); }} />
              <select className="lv-escolha" value={setor ?? ''} onChange={e => mudarFiltro(ordem, e.target.value || null)} aria-label="Filtrar por setor">
                <option value="">Todos os setores</option>
                {setores.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <select className="lv-escolha" value={ordem} onChange={e => mudarFiltro(e.target.value as OrdemDoLivro, setor)} aria-label="Ordem das fotos">
                {(Object.keys(NOME_DA_ORDEM) as OrdemDoLivro[]).map(o => <option key={o} value={o}>{NOME_DA_ORDEM[o]}</option>)}
              </select>
            </div>
          )}
          <div className={cn('lv-livro', capaAberta && 'aberto')}
            onPointerDown={e => { if (e.pointerType !== 'mouse') toque.current = { x: e.clientX, y: e.clientY }; }}
            onPointerUp={e => {
              const t = toque.current;
              toque.current = null;
              if (!t || !capaAberta) return;
              const dx = e.clientX - t.x, dy = e.clientY - t.y;
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) virar(dx < 0 ? 'prox' : 'ant');
            }}
            onPointerCancel={() => { toque.current = null; }}>
            <div key={pulo} className={cn('lv-miolo', pulo > 0 && 'pulou')}>
              <div className="lv-lado esq">{capaAberta && pag(estaticaEsq, 'esq')}</div>
              <div className="lv-lado dir">{pag(estaticaDir, 'dir')}</div>
              <div className="lv-lombada" aria-hidden="true" />
              {virando === 'prox' && (
                <div className="lv-folha prox">
                  <div className="lv-face frente">{pag(dir(folha), 'dir')}</div>
                  <div className="lv-face verso">{pag(esq(folha + 1), 'esq')}</div>
                </div>
              )}
              {virando === 'ant' && (
                <div className="lv-folha ant">
                  <div className="lv-face frente">{pag(esq(folha), 'esq')}</div>
                  <div className="lv-face verso">{pag(dir(folha - 1), 'dir')}</div>
                </div>
              )}
            </div>
            {/* a capa: fechada em cima da página da direita; abrindo, vira para a esquerda */}
            {!capaGuardada && <div className={cn('lv-capa', capaAberta && 'virada')} onClick={() => setCapaAberta(true)}
              onTransitionEnd={e => { if (e.target === e.currentTarget && capaAberta) setCapaGuardada(true); }}>
              <div className="lv-face frente lv-capa-frente">
                <Floco className="lv-capa-floco a" /><Floco className="lv-capa-floco b" /><Floco className="lv-capa-floco c" />
                <Fogos className="lv-capa-fogos" />
                <p className="lv-capa-sobre">Roda-Gigante da Virada</p>
                <h2 className="lv-capa-titulo">Livro de<br />Recordações</h2>
                <Brasao />
                <p className="lv-capa-ano">Natal 2026 <span>✦</span> 2027</p>
                <span className="lv-fita-marcador" />
              </div>
              <div className="lv-face verso">{pag({ tipo: 'verso' }, 'esq')}</div>
            </div>}
          </div>
          {capaAberta && (
            <div className="lv-navega">
              <button type="button" className="lv-seta pequena" onClick={() => irPara(0)} disabled={folha === 0 || !!virando} aria-label="Primeira página" title="Primeira página (Home)"><ChevronsLeft className="h-5 w-5" /></button>
              <button type="button" className="lv-seta" onClick={() => virar('ant')} disabled={folha === 0 || !!virando} aria-label="Página anterior" title="Página anterior (←)"><ChevronLeft className="h-6 w-6" /></button>
              <div className="lv-regua">
                <span className="lv-onde">{onde} <small>de {totalPaginas}</small></span>
                {folhas > 2 && (
                  <input type="range" min={0} max={ultima} step={1} value={folha} disabled={!!virando}
                    onChange={e => irPara(Number(e.target.value))} aria-label="Ir para a folha" aria-valuetext={onde} />
                )}
              </div>
              <button type="button" className="lv-seta" onClick={() => virar('prox')} disabled={folha >= ultima || !!virando} aria-label="Próxima página" title="Próxima página (→)"><ChevronRight className="h-6 w-6" /></button>
              <button type="button" className="lv-seta pequena" onClick={() => irPara(ultima)} disabled={folha >= ultima || !!virando} aria-label="Última página" title="Última página (End)"><ChevronsRight className="h-5 w-5" /></button>
            </div>
          )}
          {!fotos && <p className="lv-carregando"><Loader2 className="h-4 w-4 animate-spin" /> abrindo o livro…</p>}
        </>
      )}
      {vista && <VerFoto f={vista} aoFechar={() => setVendo(null)} meuId={meuId} aoCurtir={aoCurtir} />}
      {reabrindo && meuId && (
        <TelaDaFoto dados={reabrindo} meuId={meuId} comDisparo={false} aoFechar={() => setReabrindo(null)}
          aoAbrirLivro={() => { setReabrindo(null); abrirLivro('livro'); }} />
      )}
    </div>,
    document.body,
  );
}
