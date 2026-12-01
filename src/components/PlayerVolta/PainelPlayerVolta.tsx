/**
 * PainelPlayerVolta — Eventos › «O player vai voltar» (30/11/2026, só
 * super_admin): ver o card como a liderança vê, liberar ou recolher, quem já
 * respondeu, testar em si mesmo (01/12/2026: responde de verdade, sem abrir para
 * ninguém e sem contar entre as respostas), as músicas de cada um (devolver a resposta que não vale) e a lista
 * de todas juntas, para montar a playlist.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Copy, ExternalLink, Eye, FlaskConical, Loader2, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { PERFIL_LABELS } from '@/lib/index';
import { buscaConfigurada, type ResultadoYoutube } from '@/components/SomAmbiente/youtube';
import { cn } from '@/lib/utils';
import { faltaMigration, mensagemDoErro, type Painel, type PessoaDoPainel } from './banco';
import { juntarMusicas, type Musica } from './musicas';
import { TelaPlayerVolta } from './TelaPlayerVolta';

export interface FonteDoPainel {
  ler: () => Promise<Painel>;
  liberar: (sim: boolean) => Promise<void>;
  devolver: (perfil: string, motivo: string) => Promise<void>;
  testar: (musicas: readonly Musica[]) => Promise<void>;
  apagarTeste: () => Promise<void>;
  /** Só o laboratório: busca de mentira sem a chave. */
  buscar?: (termo: string) => Promise<ResultadoYoutube[]>;
}

const dataHora = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const MOTIVO_PADRAO = 'Uma das músicas não é válida. Confira o nome e o artista e escolha de novo.';

function LinhaMusica({ m, extra }: { m: Musica; extra?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2 text-sm">
      {m.capa && <img src={m.capa} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded object-cover" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate"><strong className="font-semibold">{m.titulo}</strong> <span className="text-muted-foreground">· {m.artista}</span></span>
        {extra && <span className="block truncate text-xs text-muted-foreground">{extra}</span>}
      </span>
      {m.link && (
        <a href={m.link} target="_blank" rel="noreferrer" aria-label={`Abrir ${m.titulo}`} className="shrink-0 text-muted-foreground hover:text-primary">
          <ExternalLink className="h-4 w-4" />
        </a>
      )}
    </span>
  );
}

export function PainelPlayerVolta({ fonte }: { fonte: FonteDoPainel }) {
  const [painel, setPainel] = useState<Painel | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const [vendo, setVendo] = useState(false);
  const [testando, setTestando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [aDevolver, setADevolver] = useState<Pick<PessoaDoPainel, 'id' | 'nome'> | null>(null);
  const [motivo, setMotivo] = useState(MOTIVO_PADRAO);
  const [gravando, setGravando] = useState(false);

  const ler = useCallback(async () => {
    setLendo(true);
    try { setPainel(await fonte.ler()); setErro(null); }
    catch (e) { setErro(faltaMigration(e) ? 'Falta aplicar a migration 20261130163000 no banco. Até lá, dá para ver o card, mas não liberar.' : mensagemDoErro(e)); }
    finally { setLendo(false); }
  }, [fonte]);
  useEffect(() => { void ler(); }, [ler]);

  const grupos = useMemo(() => {
    const p = painel?.pessoas ?? [];
    const respondeu = p.filter(x => x.enviada_em && !x.devolvida_em);
    return { total: p.length, respondeu, devolvidas: p.filter(x => x.devolvida_em), faltam: p.filter(x => !x.enviada_em) };
  }, [painel]);
  const juntas = useMemo(() => juntarMusicas(grupos.respondeu), [grupos]);
  const noAr = !!painel?.liberado_em;
  const teste = painel?.teste ?? null;

  async function gravar(acao: () => Promise<void>, feito: string, fechar: () => void) {
    setGravando(true);
    try { await acao(); toast.success(feito); fechar(); await ler(); }
    catch (e) { toast.error(mensagemDoErro(e)); }
    finally { setGravando(false); }
  }

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(juntas.map(m => `${m.titulo} - ${m.artista}${m.link ? ` ${m.link}` : ''}`).join('\n'));
      toast.success('Lista copiada.');
    } catch { toast.error('Não deu para copiar.'); }
  };

  return (
    <div className="space-y-5 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold">O player vai voltar</h3>
          <p className="mt-0.5 max-w-prose text-sm text-muted-foreground">
            O card abre para líderes e gerência, no computador e no app do celular. Cada um escolhe de 3 a 5 músicas, e o card avisa que pelo menos 1 precisa ser animada.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setVendo(true)}><Eye className="h-4 w-4" /> Ver o card</Button>
          <Button variant="outline" size="sm" className="gap-1.5" disabled={!painel} onClick={() => setTestando(true)}><FlaskConical className="h-4 w-4" /> Testar em mim</Button>
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => { void ler(); }} disabled={lendo}><RefreshCw className={cn('h-4 w-4', lendo && 'animate-spin')} /> Atualizar</Button>
        </div>
      </div>

      {!buscaConfigurada() && (
        <p className="rounded-lg border border-warning/50 bg-warning/10 p-2.5 text-sm">
          A busca do YouTube não está configurada neste ambiente (falta a chave do player). Sem ela, o card só aceita link colado.
        </p>
      )}
      {erro && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-sm text-destructive">{erro}</p>}
      {!painel && !erro && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Lendo…</p>}

      {painel && (
        <>
          <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3', noAr ? 'border-success/40 bg-success/10' : 'bg-muted/40')}>
            <p className="text-sm">
              {noAr ? <><strong className="text-success">Liberado</strong> desde {dataHora(painel.liberado_em as string)}.</> : <><strong>Recolhido.</strong> Ninguém está vendo o card.</>}
            </p>
            <Button size="sm" variant={noAr ? 'outline' : 'default'} onClick={() => setConfirmando(true)}>
              {noAr ? 'Recolher' : `Liberar para ${grupos.total} pessoas`}
            </Button>
          </div>

          {teste && (
            <section className="rounded-lg border border-dashed border-primary/50 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm"><strong className="font-semibold">O seu teste</strong> <span className="text-muted-foreground">· {dataHora(teste.enviada_em)} · só você vê, não conta nas respostas</span></p>
                <div className="flex flex-wrap gap-1">
                  {teste.devolvida_em
                    ? <span className="self-center rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold">Devolvida: teste em mim de novo</span>
                    : (
                      <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => { setMotivo(MOTIVO_PADRAO); setADevolver({ id: teste.id, nome: 'teste' }); }}>
                        <RotateCcw className="h-3.5 w-3.5" /> Não é válida, devolver
                      </Button>
                    )}
                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" disabled={gravando} onClick={() => { void gravar(fonte.apagarTeste, 'Teste apagado.', () => {}); }}>
                    <Trash2 className="h-3.5 w-3.5" /> Apagar teste
                  </Button>
                </div>
              </div>
              <ul className={cn('space-y-1.5', teste.devolvida_em && 'opacity-60')}>{teste.musicas.map(m => <li key={m.link + m.titulo}><LinhaMusica m={m} /></li>)}</ul>
            </section>
          )}

          <section className="space-y-2">
            <h4 className="text-sm font-semibold">
              Respostas: {grupos.respondeu.length} de {grupos.total}
              {grupos.devolvidas.length > 0 && <span className="font-normal text-muted-foreground"> · {grupos.devolvidas.length} devolvida{grupos.devolvidas.length > 1 ? 's' : ''}</span>}
            </h4>
            <ul className="space-y-2">
              {[...grupos.devolvidas, ...grupos.respondeu].map(p => (
                <li key={p.id} className="rounded-lg border p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm"><strong className="font-semibold">{p.nome}</strong> <span className="text-muted-foreground">· {PERFIL_LABELS[p.cargo as keyof typeof PERFIL_LABELS] ?? p.cargo}{p.setor ? ` · ${p.setor}` : ''}{p.enviada_em ? ` · ${dataHora(p.enviada_em)}` : ''}</span></p>
                    {p.devolvida_em
                      ? <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold">Devolvida, aguardando nova resposta</span>
                      : (
                        <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => { setMotivo(MOTIVO_PADRAO); setADevolver(p); }}>
                          <RotateCcw className="h-3.5 w-3.5" /> Não é válida, devolver
                        </Button>
                      )}
                  </div>
                  <ul className={cn('space-y-1.5', p.devolvida_em && 'opacity-60')}>{p.musicas.map(m => <li key={m.link + m.titulo}><LinhaMusica m={m} /></li>)}</ul>
                </li>
              ))}
            </ul>
            {grupos.faltam.length > 0 && (
              <p className="text-sm text-muted-foreground"><strong className="text-foreground">Faltam {grupos.faltam.length}:</strong> {grupos.faltam.map(p => p.nome).join(', ')}</p>
            )}
          </section>

          {juntas.length > 0 && (
            <section className="space-y-2 border-t pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold">Todas as músicas ({juntas.length})</h4>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" onClick={() => { void copiar(); }}><Copy className="h-3.5 w-3.5" /> Copiar lista</Button>
                </div>
              </div>
              <ul className="divide-y rounded-lg border">
                {juntas.map(m => <li key={m.link + m.titulo} className="px-3 py-2"><LinhaMusica m={m} extra={`${m.por.length > 1 ? `${m.por.length} pedidos: ` : ''}${m.por.join(', ')}`} /></li>)}
              </ul>
            </section>
          )}
        </>
      )}

      {vendo && <TelaPlayerVolta demo onFechar={() => setVendo(false)} />}
      {testando && (
        <TelaPlayerVolta teste inicial={teste?.devolvida_em ? teste.musicas : []} buscar={fonte.buscar}
          devolvida={teste?.devolvida_em ? { motivo: teste.motivo, musicas: teste.musicas } : null}
          onEnviar={async musicas => {
            try { await fonte.testar(musicas); }
            catch (e) { throw new Error(mensagemDoErro(e)); }
          }}
          onFechar={() => { setTestando(false); void ler(); }} />
      )}

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{noAr ? 'Recolher o card?' : 'Liberar o card?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {noAr ? 'O card sai da tela de todos. As respostas já enviadas continuam guardadas.'
                : `O card abre sozinho na tela de ${grupos.total} pessoas (líderes e gerência) e fica uma chamada no pé da tela até cada uma responder.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={gravando}>Voltar</AlertDialogCancel>
            <AlertDialogAction disabled={gravando} onClick={e => {
              e.preventDefault();
              void gravar(() => fonte.liberar(!noAr), noAr ? 'Card recolhido.' : 'Card liberado para a liderança e a gerência.', () => setConfirmando(false));
            }}>
              {gravando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {noAr ? 'Recolher' : 'Liberar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!aDevolver} onOpenChange={o => { if (!o) setADevolver(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Devolver a resposta de {aDevolver?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>O card volta a abrir para a pessoa, com este motivo e as músicas que ela tinha escolhido.</AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea value={motivo} maxLength={300} rows={3} aria-label="Motivo" onChange={e => setMotivo(e.target.value)} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={gravando}>Voltar</AlertDialogCancel>
            <AlertDialogAction disabled={gravando || !motivo.trim()} onClick={e => {
              e.preventDefault();
              const p = aDevolver;
              if (p) void gravar(() => fonte.devolver(p.id, motivo), `Resposta de ${p.nome} devolvida.`, () => setADevolver(null));
            }}>
              {gravando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Devolver
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
