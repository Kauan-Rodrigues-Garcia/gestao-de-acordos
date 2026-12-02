import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Check, Download, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFotoResolvida } from '@/components/Chat/useFotoResolvida';
import { useFotosResolvidas } from '../../trem/passageiros';
import { Confete } from '../../presente/Confete';
import { FotoDaDupla, NOME_DO_MODELO, escolhaDaFoto, variacoesDaFoto, type DadosDaFoto, type PessoaDaFoto } from './modelos';
import { baixarFoto, fotoEmDados, nomeDoArquivo } from './imagem';
import { enviarParaOLivro, estadoDoEnvio, type EstadoDoEnvio } from './livro';
import { marcarEnviada } from './minhasFotos';
import { somDaCamera, somDoBip, somDoCarimbo } from './som';
import './foto.css';

/*
 * A tela da foto da cabine (Cleber, 01/12/2026): «uma animaçãozinha tirando a
 * foto das duas pessoas ao mesmo tempo, com sonzinho de foto e um brilhinho;
 * aparece na tela a foto com as duas, como um wallpaper; dá para baixar ou
 * fechar». E o livro: «enviar para o livro de recordações — só vai se as duas
 * clicarem, e tem que deixar claro que são as duas».
 *
 *   contagem → o visor da câmera com 3, 2, 1 e «Sorriam!» (bip a cada número);
 *   flash    → o clarão branco, o obturador fechando e abrindo e o clique;
 *   pronta   → a foto revelando (de borrada e clarinha até nítida), o confete,
 *              e embaixo: baixar, mandar para o livro (com quem já mandou) e fechar.
 *
 * Aberta de novo pelo livro («suas fotos»), começa direto em `pronta`.
 */

type Fase = 'contagem' | 'flash' | 'pronta';
const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

function Avatar({ pessoa }: { pessoa: PessoaDaFoto }) {
  const src = useFotoResolvida(pessoa.foto);
  return (
    <span className="fc-avatar">
      {src ? <img src={src} alt="" draggable={false} /> : <b>{pessoa.nome.trim()[0]?.toUpperCase()}</b>}
    </span>
  );
}

export function TelaDaFoto({ dados, meuId, comDisparo, parEnviouAoVivo = false, aoEnviar, aoFechar, aoAbrirLivro }: {
  dados: DadosDaFoto;
  meuId: string;
  /** Acabou de sair: passa pela contagem e pelo flash. */
  comDisparo: boolean;
  /** O par avisou pelo canal que mandou para o livro. */
  parEnviouAoVivo?: boolean;
  aoEnviar?: (semente: number) => void;
  aoFechar: () => void;
  aoAbrirLivro?: () => void;
}) {
  const [fase, setFase] = useState<Fase>(comDisparo ? 'contagem' : 'pronta');
  const [numero, setNumero] = useState(3);
  const [hrefs, setHrefs] = useState<[string | null, string | null]>([null, null]);
  /** Enquanto (ou se não) viram `data:`, a foto vai pela URL mesmo. */
  const diretas = useFotosResolvidas([dados.pessoas[0].foto, dados.pessoas[1].foto]);
  const [envio, setEnvio] = useState<EstadoDoEnvio | null>(null);
  const [mandando, setMandando] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [festa, setFesta] = useState(0);
  /** De onde sai o confete (fixo: o confete recomeça se a origem mudar). */
  const [centro] = useState(() => ({ x: window.innerWidth / 2, y: window.innerHeight * 0.4 }));
  const svg = useRef<HTMLDivElement>(null);
  const eu = dados.pessoas.find(p => p.id === meuId) ?? dados.pessoas[0];
  const par = dados.pessoas.find(p => p.id !== eu.id) ?? dados.pessoas[1];
  const modelo = escolhaDaFoto(dados.semente, variacoesDaFoto(dados.quando)).modelo;

  // As fotos de perfil viram `data:` (para o download sair igual à tela).
  useEffect(() => {
    let vivo = true;
    void Promise.all(dados.pessoas.map(p => fotoEmDados(p.foto))).then(([a, b]) => {
      if (vivo) setHrefs([a, b]);
    });
    return () => { vivo = false; };
  }, [dados]);

  // A contagem e o disparo.
  useEffect(() => {
    if (fase === 'contagem') {
      if (numero > 0) {
        somDoBip(numero === 1);
        const id = window.setTimeout(() => setNumero(n => n - 1), 700);
        return () => window.clearTimeout(id);
      }
      const id = window.setTimeout(() => { somDaCamera(); setFase('flash'); }, 550);
      return () => window.clearTimeout(id);
    }
    if (fase === 'flash') {
      const id = window.setTimeout(() => { setFase('pronta'); setFesta(f => f + 1); }, 650);
      return () => window.clearTimeout(id);
    }
  }, [fase, numero]);

  // Quem já mandou para o livro (e, mandado só o meu lado, confere de vez em quando se o par mandou).
  useEffect(() => {
    let vivo = true;
    void estadoDoEnvio(dados, meuId).then(e => { if (vivo) setEnvio(e); });
    return () => { vivo = false; };
  }, [dados, meuId]);
  const esperandoPar = !!envio?.envieiEu && !envio.enviouPar;
  useEffect(() => {
    if (!esperandoPar) return;
    let vezes = 0;
    const id = window.setInterval(() => {
      if (++vezes > 60) { window.clearInterval(id); return; }
      void estadoDoEnvio(dados, meuId).then(e => {
        setEnvio(v => (v && v.enviouPar === e.enviouPar ? v : e));
        if (e.enviouPar) { somDoCarimbo(); setFesta(f => f + 1); }
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [esperandoPar, dados, meuId]);
  useEffect(() => {
    if (!parEnviouAoVivo) return;
    setEnvio(v => {
      if (!v || v.enviouPar) return v;
      if (v.envieiEu) { somDoCarimbo(); setFesta(f => f + 1); }
      return { ...v, enviouPar: true };
    });
  }, [parEnviouAoVivo]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFechar]);

  const enviar = async () => {
    setMandando(true);
    try {
      const e = await enviarParaOLivro(dados, meuId);
      setEnvio(e);
      marcarEnviada(dados.semente);
      aoEnviar?.(dados.semente);
      somDoCarimbo();
      if (e.enviouPar) setFesta(f => f + 1);
    } catch (e) {
      if (e instanceof Error && /JA_TEM_FOTO/.test(e.message)) toast.info(`Você e ${primeiroNome(par.nome)} já têm a foto de vocês no livro: é uma por dupla.`);
      else toast.error('Não deu para mandar para o livro agora. Tente de novo.');
    } finally {
      setMandando(false);
    }
  };

  const baixar = async () => {
    const el = svg.current?.querySelector('svg');
    if (!el) return;
    setBaixando(true);
    try { await baixarFoto(el, nomeDoArquivo(dados.pessoas.map(p => p.nome), dados.quando)); }
    catch { toast.error('Não deu para baixar a foto. Tente de novo.'); }
    finally { setBaixando(false); }
  };

  const noLivro = !!envio?.envieiEu && !!envio.enviouPar;

  return createPortal(
    <div className="fc-tela" role="dialog" aria-modal="true" aria-label="Foto da cabine">
      {fase === 'contagem' && (
        <div className="fc-visor">
          <i className="fc-canto a" /><i className="fc-canto b" /><i className="fc-canto c" /><i className="fc-canto d" />
          <span className="fc-rec"><i /> REC</span>
          <div className="fc-visor-dupla">
            <Avatar pessoa={dados.pessoas[0]} /><span className="fc-visor-e">&</span><Avatar pessoa={dados.pessoas[1]} />
          </div>
          <div key={numero} className={cn('fc-numero', numero === 0 && 'sorriam')}>{numero > 0 ? numero : 'Sorriam!'}</div>
          <p className="fc-visor-dica">Cabine {dados.cabine + 1} · foto ao mesmo tempo nas duas telas</p>
        </div>
      )}
      {fase === 'flash' && (
        <>
          <div className="fc-flash" />
          <svg className="fc-obturador" viewBox="-50 -50 100 100" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <path key={i} d="M0 0 L60 -8 L60 60 L-8 60 Z" fill="#141026" transform={`rotate(${i * 60})`} />
            ))}
          </svg>
        </>
      )}
      {fase === 'pronta' && (
        <div className="fc-moldura">
          <button type="button" className="fc-fechar" onClick={aoFechar} aria-label="Fechar"><X className="h-5 w-5" /></button>
          <div ref={svg} className={cn('fc-polaroid', comDisparo && 'revelando')}>
            <FotoDaDupla dados={dados} hrefs={[hrefs[0] ?? diretas[0], hrefs[1] ?? diretas[1]]} prefixo={`t${dados.semente}`} className="fc-imagem" />
            <span className="fc-selo">{NOME_DO_MODELO[modelo]}</span>
          </div>
          <div className="fc-barra">
            <div className="min-w-0">
              <p className="fc-titulo">Você e {primeiroNome(par.nome)} na cabine {dados.cabine + 1}! 🎡</p>
              <p className="fc-sub">É a foto de vocês: uma por dupla, então guarde bem!</p>
              <div className="fc-botoes">
                <button type="button" className="fc-btn" onClick={() => void baixar()} disabled={baixando}>
                  {baixando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Baixar a foto
                </button>
                <button type="button" className="fc-btn claro" onClick={aoFechar}>Fechar</button>
              </div>
            </div>
            <div className={cn('fc-livro', noLivro && 'pronto')}>
              <p className="fc-livro-titulo">📖 Livro de recordações</p>
              <p className="fc-livro-regra">Só entra no livro se <b>vocês dois</b> enviarem.</p>
              <div className="fc-livro-dupla">
                {[{ p: eu, ok: !!envio?.envieiEu, quem: 'Você' }, { p: par, ok: !!envio?.enviouPar, quem: primeiroNome(par.nome) }].map(({ p, ok, quem }) => (
                  <span key={p.id} className={cn('fc-livro-pessoa', ok && 'ok')}>
                    <Avatar pessoa={p} />
                    <span><b>{quem}</b><small>{ok ? 'enviou' : 'ainda não enviou'}</small></span>
                    <i aria-hidden="true">{ok ? <Check className="h-3.5 w-3.5" /> : '…'}</i>
                  </span>
                ))}
              </div>
              {noLivro ? (
                <div className="fc-livro-fim">
                  <span key={festa} className="fc-carimbo">NO LIVRO!</span>
                  {aoAbrirLivro && <button type="button" className="fc-btn ouro" onClick={aoAbrirLivro}>Ver o livro</button>}
                </div>
              ) : envio?.envieiEu ? (
                <p className="fc-livro-espera"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Enviado! Agora falta {primeiroNome(par.nome)} enviar.</p>
              ) : (
                <button type="button" className="fc-btn ouro largo" onClick={() => void enviar()} disabled={mandando || !envio}>
                  {mandando ? <Loader2 className="h-4 w-4 animate-spin" /> : '📖'} Enviar para o livro
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {festa > 0 && <Confete key={festa} origem={centro} quantidade={110} forca={0.7} className="fc-confete" />}
    </div>,
    document.body,
  );
}
