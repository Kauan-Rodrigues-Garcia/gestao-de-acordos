import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, Download, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FotoDaDupla, FotoDaDuplaResolvida, type DadosDaFoto } from './modelos';
import { baixarFoto, fotoEmDados, nomeDoArquivo } from './imagem';
import { useLivro, type FotoDoLivro } from './livro';
import { useFotosResolvidas } from '../../trem/passageiros';
import { useMinhasFotos, type MinhaFoto } from './minhasFotos';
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
 */

// ── Abrir de qualquer lugar ──────────────────────────────────────────────────

let livroAberto: 'livro' | 'minhas' | null = null;
const ouvintes = new Set<() => void>();
export function abrirLivro(aba: 'livro' | 'minhas' = 'livro') { livroAberto = aba; for (const f of ouvintes) f(); }
function fecharLivro() { livroAberto = null; for (const f of ouvintes) f(); }
const useLivroAberto = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => livroAberto, (): null => null);

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;
const dataCurta = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const FOTOS_POR_PAGINA = 2;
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

function Polaroid({ f, k, aoVer }: { f: FotoDoLivro; k: number; aoVer: (f: FotoDoLivro) => void }) {
  const [a, b] = f.pessoas;
  return (
    <button type="button" className={cn('lv-polaroid', k % 2 ? 'direita' : 'esquerda')} onClick={() => aoVer(f)} title="Ver a foto grande">
      <i className={cn('lv-fita', k % 2 && 'outra')} />
      <FotoDaDuplaResolvida dados={f} prefixo={`l${f.chave}${f.cabine}${f.semente}`} className="lv-imagem" />
      <span className="lv-legenda">{primeiroNome(a.nome)} & {primeiroNome(b.nome)}</span>
      <span className="lv-legenda-pe">cabine {f.cabine + 1}{a.setor ? ` · ${a.setor}` : ''} · {dataCurta(f.publicadaEm ?? f.quando)}</span>
      {f.publicadaEm === null && <span className="lv-falta">só você vê: falta o par enviar</span>}
    </button>
  );
}

type Conteudo = { tipo: 'verso' } | { tipo: 'abertura' } | { tipo: 'fotos'; fotos: FotoDoLivro[]; n: number } | { tipo: 'fim' } | { tipo: 'branco' };

function ConteudoDaPagina({ c, lado, total, pessoas, aoVer }: { c: Conteudo; lado: 'esq' | 'dir'; total: number; pessoas: number; aoVer: (f: FotoDoLivro) => void }) {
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
    return (
      <Pagina lado={lado} numero={1} className="lv-abertura">
        <p className="lv-sobre">Roda-Gigante da Virada</p>
        <h3 className="lv-h">Quem passou pela roda</h3>
        <p className="lv-texto">Duplas do mesmo setor, sorteadas da fila, que deram uma volta lá no alto e guardaram a foto aqui.</p>
        <div className="lv-numeros">
          <span><b>{total}</b>{total === 1 ? 'foto' : 'fotos'}</span>
          <span><b>{pessoas}</b>{pessoas === 1 ? 'pessoa' : 'pessoas'}</span>
        </div>
        <svg className="lv-abertura-roda" viewBox="0 0 160 120" aria-hidden="true">
          <circle cx={80} cy={56} r={46} fill="none" stroke="#C9A24A" strokeWidth={3} />
          {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <g key={i}><path d={`M80 56 L${80 + Math.sin(a) * 46} ${56 - Math.cos(a) * 46}`} stroke="#C9A24A" strokeWidth={1.4} /><rect x={80 + Math.sin(a) * 46 - 7} y={56 - Math.cos(a) * 46} width={14} height={11} rx={3} fill={['#E0464B', '#2F8FD8', '#F2B544', '#8E5BD6'][i % 4]} /></g>; })}
          <path d="M60 116 L80 56 L100 116" stroke="#8D6A1F" strokeWidth={3} fill="none" />
        </svg>
        {total === 0 && <p className="lv-texto vazio">Ainda não tem foto. Entra na fila da roda, tira a foto com a sua dupla e manda pra cá!</p>}
      </Pagina>
    );
  }
  if (c.tipo === 'fotos') {
    return (
      <Pagina lado={lado} numero={c.n}>
        <div className="lv-fotos">{c.fotos.map((f, k) => <Polaroid key={`${f.chave}-${f.cabine}-${f.semente}`} f={f} k={k} aoVer={aoVer} />)}</div>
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

function VerFoto({ f, aoFechar }: { f: DadosDaFoto; aoFechar: () => void }) {
  const [hrefs, setHrefs] = useState<[string | null, string | null]>([null, null]);
  const diretas = useFotosResolvidas([f.pessoas[0].foto, f.pessoas[1].foto]);
  const [baixando, setBaixando] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let vivo = true;
    void Promise.all(f.pessoas.map(p => fotoEmDados(p.foto))).then(([a, b]) => { if (vivo) setHrefs([a, b]); });
    return () => { vivo = false; };
  }, [f]);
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
      {minhas.map(f => {
        const l = doLivro?.find(x => x.chave === f.chave && x.cabine === f.cabine && x.semente === f.semente);
        const par = f.pessoas.find(p => p.id !== meuId) ?? f.pessoas[1];
        const status = l?.publicadaEm ? 'no-livro' : l?.envieiEu || f.enviei ? 'falta-par' : 'nao-enviada';
        return (
          <button key={`${f.chave}-${f.cabine}-${f.semente}`} type="button" className="lv-minha" onClick={() => aoAbrir(f)}>
            <FotoDaDuplaResolvida dados={f} prefixo={`m${f.semente}`} className="lv-imagem" />
            <span className="lv-minha-nomes">{f.pessoas.map(p => primeiroNome(p.nome)).join(' & ')} · {dataCurta(f.quando)}</span>
            <span className={cn('lv-minha-status', status)}>
              {status === 'no-livro' ? '✓ No livro' : status === 'falta-par' ? `Falta ${primeiroNome(par.nome)} enviar` : 'Ainda não enviada · abrir para enviar'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ── O livro ──────────────────────────────────────────────────────────────────

export function LivroDeRecordacoes({ meuId }: { meuId: string | null }) {
  const aba = useLivroAberto();
  const aberto = aba !== null;
  const { fotos } = useLivro(aberto);
  const minhas = useMinhasFotos();
  const [capaAberta, setCapaAberta] = useState(false);
  /** A capa terminou de virar: sai de cena (o verso dela é igual à página da esquerda, e ela taparia as folhas virando). */
  const [capaGuardada, setCapaGuardada] = useState(false);
  const [folha, setFolha] = useState(0);
  const [virando, setVirando] = useState<'prox' | 'ant' | null>(null);
  const [vendo, setVendo] = useState<DadosDaFoto | null>(null);
  const [reabrindo, setReabrindo] = useState<MinhaFoto | null>(null);

  useEffect(() => { if (!aberto) { setCapaAberta(false); setCapaGuardada(false); setFolha(0); setVendo(null); setReabrindo(null); } }, [aberto]);
  // Abriu o livro: a capa vira sozinha logo depois.
  useEffect(() => {
    if (aba !== 'livro' || capaAberta) return;
    const id = window.setTimeout(() => setCapaAberta(true), 650);
    return () => window.clearTimeout(id);
  }, [aba, capaAberta]);

  // As páginas: a abertura, as fotos de duas em duas, o fim (e uma em branco para fechar o par).
  const paginas = useMemo<Conteudo[]>(() => {
    const publicadas = (fotos ?? []).filter(f => f.publicadaEm !== null);
    const minhasFaltando = (fotos ?? []).filter(f => f.publicadaEm === null);
    const todas = [...publicadas, ...minhasFaltando];
    const ps: Conteudo[] = [{ tipo: 'abertura' }];
    for (let i = 0; i < todas.length; i += FOTOS_POR_PAGINA) ps.push({ tipo: 'fotos', fotos: todas.slice(i, i + FOTOS_POR_PAGINA), n: ps.length + 1 });
    // o verso da capa conta como página da esquerda: o fim tem de cair na direita
    if (ps.length % 2 === 0) ps.push({ tipo: 'branco' });
    ps.push({ tipo: 'fim' });
    return ps;
  }, [fotos]);
  const totalPublicadas = (fotos ?? []).filter(f => f.publicadaEm !== null).length;
  const pessoas = useMemo(() => new Set((fotos ?? []).filter(f => f.publicadaEm !== null).flatMap(f => f.pessoas.map(p => p.id))).size, [fotos]);
  // Folha `s`: à esquerda, o verso da capa (s = 0) ou a página 2s−1; à direita, a página 2s.
  const folhas = Math.ceil(paginas.length / 2);
  const esq = (s: number): Conteudo => (s === 0 ? { tipo: 'verso' } : paginas[2 * s - 1] ?? { tipo: 'branco' });
  const dir = (s: number): Conteudo => paginas[2 * s] ?? { tipo: 'branco' };

  const virar = useCallback((para: 'prox' | 'ant') => {
    if (virando) return;
    if (para === 'prox' && folha >= folhas - 1) return;
    if (para === 'ant' && folha <= 0) return;
    setVirando(para);
    window.setTimeout(() => { setFolha(f => f + (para === 'prox' ? 1 : -1)); setVirando(null); }, VIRA_MS);
  }, [virando, folha, folhas]);

  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (vendo || reabrindo) return;
      if (e.key === 'Escape') fecharLivro();
      if (e.key === 'ArrowRight') virar('prox');
      if (e.key === 'ArrowLeft') virar('ant');
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aberto, virar, vendo, reabrindo]);

  if (!aberto) return null;
  const pag = (c: Conteudo, lado: 'esq' | 'dir') => <ConteudoDaPagina c={c} lado={lado} total={totalPublicadas} pessoas={pessoas} aoVer={setVendo} />;
  const estaticaEsq = virando === 'ant' ? esq(folha - 1) : esq(folha);
  const estaticaDir = virando === 'prox' ? dir(folha + 1) : dir(folha);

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
          <div className={cn('lv-livro', capaAberta && 'aberto')}>
            <div className="lv-miolo">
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
              <button type="button" className="lv-seta" onClick={() => virar('ant')} disabled={folha === 0 || !!virando} aria-label="Página anterior"><ChevronLeft className="h-6 w-6" /></button>
              <span className="lv-onde">{folha === 0 ? 'Abertura' : `Páginas ${2 * folha}–${2 * folha + 1}`} · {folhas} {folhas === 1 ? 'folha' : 'folhas'}</span>
              <button type="button" className="lv-seta" onClick={() => virar('prox')} disabled={folha >= folhas - 1 || !!virando} aria-label="Próxima página"><ChevronRight className="h-6 w-6" /></button>
            </div>
          )}
          {!fotos && <p className="lv-carregando"><Loader2 className="h-4 w-4 animate-spin" /> abrindo o livro…</p>}
        </>
      )}
      {vendo && <VerFoto f={vendo} aoFechar={() => setVendo(null)} />}
      {reabrindo && meuId && (
        <TelaDaFoto dados={reabrindo} meuId={meuId} comDisparo={false} aoFechar={() => setReabrindo(null)}
          aoAbrirLivro={() => { setReabrindo(null); abrirLivro('livro'); }} />
      )}
    </div>,
    document.body,
  );
}
