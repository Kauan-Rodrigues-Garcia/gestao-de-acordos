/**
 * AvisoPlayerVolta — o card «O player vai voltar» chamando a liderança e a
 * gerência (30/11/2026).
 *
 * Montado no `Layout` e nas telas do app do celular. Só líder e gerência
 * perguntam ao banco (`fn_player_musicas_minha`). Card liberado e sem resposta
 * (ou com a resposta devolvida):
 *   - o card abre sozinho, uma vez por sessão do navegador;
 *   - fica a PÍLULA no pé da tela até enviar.
 * Quem fecha no meio não perde o que escolheu (rascunho nesta aba).
 *
 * Mesmo cuidado com o banco dos outros avisos: a cada 5 min com folga sorteada,
 * nada com a aba escondida. Banco sem a migration: nada aparece e não pergunta
 * de novo até recarregar. O card só baixa quando vai abrir.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Music } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { comNovaTentativa } from '@/lib/sobDemanda';
import { enviar, faltaMigration, lerMinha, mensagemDoErro, type MeuCard } from './banco';
import { recebeOCard, type Musica } from './musicas';

const TelaPlayerVolta = lazy(() => comNovaTentativa(() => import('./TelaPlayerVolta'))().then(m => ({ default: m.TelaPlayerVolta })));

const INTERVALO_MS = 5 * 60_000;
const FOLGA_MS = 60_000;
const VOLTA_MS = 20_000;
const RECENTE_MS = 2 * 60_000;
const ESPERA_JANELA_MS = 3_000;

const chaveAbriu = (id: string) => `player-volta:abriu:${id}`;
const jaAbriu = (id: string) => { try { return sessionStorage.getItem(chaveAbriu(id)) === '1'; } catch { return false; } };
const marcarAbriu = (id: string) => { try { sessionStorage.setItem(chaveAbriu(id), '1'); } catch { /* sem armazenamento */ } };

/** Outra janela modal aberta por cima da tela? */
const temJanelaAberta = () => !!document.querySelector('[role="dialog"][aria-modal="true"], [role="alertdialog"]');

export function PilulaPlayerVolta({ devolvida, onAbrir, acimaDoRodape }: { devolvida?: boolean; onAbrir: () => void; acimaDoRodape?: number }) {
  return (
    // No meio do pé, um degrau acima da pílula da votação: as duas podem estar no ar.
    <div className="pointer-events-none fixed inset-x-0 z-[45] flex justify-center print:hidden"
      style={{ bottom: acimaDoRodape !== undefined ? `calc(env(safe-area-inset-bottom) + ${72 + acimaDoRodape}px)` : 72 }}>
      <button type="button" onClick={onAbrir}
        className="pointer-events-auto flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-full border border-primary/50 bg-card py-2 pl-2.5 pr-4 text-[15px] font-semibold shadow-xl hover:border-primary">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Music className="h-4 w-4" /></span>
        <span className="min-w-0 truncate">{devolvida ? 'Sua resposta voltou' : 'O player vai voltar!'}</span>
        <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">Escolher músicas</span>
      </button>
    </div>
  );
}

export function AvisoPlayerVolta({ acimaDoRodape }: { acimaDoRodape?: number }) {
  const { perfil } = useAuth();
  const eu = perfil && recebeOCard(perfil.perfil) ? perfil.id : null;
  const [card, setCard] = useState<MeuCard | null>(null);
  const [aberto, setAberto] = useState(false);
  const rascunho = useRef<Musica[] | null>(null);
  const semMigration = useRef(false);
  const ultimaLeitura = useRef(0);

  const carregar = useCallback(async (forcar = false) => {
    if (!eu || semMigration.current) return;
    if (!forcar && Date.now() - ultimaLeitura.current < RECENTE_MS) return;
    ultimaLeitura.current = Date.now();
    try {
      setCard(await lerMinha());
    } catch (e) {
      if (faltaMigration(e)) semMigration.current = true;
    }
  }, [eu]);

  useEffect(() => {
    setCard(null);
    setAberto(false);
    rascunho.current = null;
    if (!eu) return;
    void carregar(true);
    let timer = 0;
    const agendar = () => {
      timer = window.setTimeout(() => {
        if (document.visibilityState === 'visible') void carregar();
        agendar();
      }, INTERVALO_MS + Math.random() * FOLGA_MS);
    };
    agendar();
    let volta = 0;
    const visivel = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(volta);
      volta = window.setTimeout(() => { void carregar(); }, Math.random() * VOLTA_MS);
    };
    document.addEventListener('visibilitychange', visivel);
    return () => { window.clearTimeout(timer); window.clearTimeout(volta); document.removeEventListener('visibilitychange', visivel); };
  }, [eu, carregar]);

  const resposta = card?.resposta ?? null;
  const devolvidaEm = resposta?.devolvida_em ?? null;
  const pendente = !!eu && !!card && (!resposta || !!devolvidaEm);
  // Devolvida conta como novidade: abre de novo, uma vez.
  const vez = eu && pendente ? `${eu}:${devolvidaEm ?? card?.liberado_em}` : null;

  useEffect(() => {
    if (!vez || aberto || jaAbriu(vez)) return;
    let t = 0;
    const tentar = () => {
      if (document.visibilityState === 'visible' && !temJanelaAberta()) { marcarAbriu(vez); setAberto(true); }
      else t = window.setTimeout(tentar, ESPERA_JANELA_MS);
    };
    t = window.setTimeout(tentar, 1_200);
    return () => window.clearTimeout(t);
  }, [vez, aberto]);

  if (!eu || (!pendente && !aberto)) return null;
  if (!aberto) return <PilulaPlayerVolta devolvida={!!devolvidaEm} acimaDoRodape={acimaDoRodape} onAbrir={() => setAberto(true)} />;
  return (
    <Suspense fallback={null}>
      <TelaPlayerVolta inicial={rascunho.current ?? resposta?.musicas ?? []}
        devolvida={devolvidaEm ? { motivo: resposta?.motivo ?? null, musicas: resposta?.musicas ?? [] } : null}
        onMudar={l => { rascunho.current = l; }}
        onEnviar={async musicas => {
          try { await enviar(musicas); }
          catch (e) { throw new Error(mensagemDoErro(e)); }
          rascunho.current = null;
          setCard(c => (c ? { ...c, resposta: { musicas, enviada_em: new Date().toISOString(), devolvida_em: null, motivo: null } } : c));
        }}
        onFechar={() => { setAberto(false); void carregar(true); }} />
    </Suspense>
  );
}
