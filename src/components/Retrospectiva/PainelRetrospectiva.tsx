/**
 * PainelRetrospectiva — Configurações › Eventos e gincanas › Retrospectiva 2026
 * (só super_admin), em três passos (18/12/2026):
 *   1. enviar o vídeo;
 *   2. carregar nos computadores do público, aos poucos, vendo quem já tem;
 *   3. lançar agora ou com hora marcada (e recolher).
 * Embaixo, quem abriu, quem viu até o fim e o que escreveram para 2027.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Eye, Loader2, RefreshCw, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { comNovaTentativa } from '@/lib/sobDemanda';
import { cn } from '@/lib/utils';
import {
  carregarNosPcs, faltaMigration, lerPainel, liberar, mensagemDoErro, primeiroNome, responder,
  type ErroDaCarga, type PainelRetro, type VideoDaRetro,
} from './banco';
import { montarVideo, queFaltam, redeEstimadaMbps } from './cargaDoVideo';
import { avisoDePeso, enviarVideo, lerDadosDoVideo } from './enviarVideo';

const PlayerRetrospectiva = lazy(() => comNovaTentativa(() => import('./PlayerRetrospectiva'))().then(m => ({ default: m.PlayerRetrospectiva })));

const ATUALIZAR_MS = 30_000;
const JANELAS: ReadonlyArray<[number, string]> = [[15, '15 min'], [30, '30 min'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas']];
const ERROS: Record<ErroDaCarga, string> = {
  sem_espaco: 'sem espaço no disco', sem_guarda: 'o navegador não guarda', rede: 'a internet falhou',
};

const data = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const pct = (a: number, b: number) => (b ? `${Math.floor((a / b) * 100)}%` : '—');
const mb = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;

export interface AcoesDoPainel {
  atualizar: () => Promise<void>;
  assistir: () => void;
  enviar: (arquivo: File, aoAndar: (f: number) => void) => Promise<void>;
  carregar: (ligar: boolean, janelaMin: number, setores: string[] | null) => Promise<void>;
  liberar: (sim: boolean, quando: string | null) => Promise<void>;
}

function Passo({ n, titulo, feito, children }: { n: number; titulo: string; feito: boolean; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <span className={cn('grid h-6 w-6 place-items-center rounded-full text-xs tabular-nums', feito ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground')}>
          {feito ? <CheckCircle2 className="h-4 w-4" /> : n}
        </span>
        {titulo}
      </h3>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

/** O painel inteiro; o laboratório usa com dados e ações de mentira. */
export function PainelRetrospectivaVisual({ painel, acoes }: { painel: PainelRetro; acoes: AcoesDoPainel }) {
  const { video } = painel;
  const carregando = !!painel.carregar_desde;
  const lancado = !!painel.liberado_em;
  const noAr = lancado && Date.parse(painel.liberado_em ?? '') <= Date.parse(painel.agora);

  const [ocupado, setOcupado] = useState<string | null>(null);
  const [envio, setEnvio] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [janela, setJanela] = useState(painel.janela_min);
  const [todos, setTodos] = useState(!painel.setores_marcados);
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set(painel.setores_marcados ?? []));
  const [quando, setQuando] = useState('');
  const [verFaltam, setVerFaltam] = useState(false);
  const campo = useRef<HTMLInputElement>(null);

  const fazer = async (nome: string, acao: () => Promise<void>, deuCerto: string) => {
    setOcupado(nome);
    try { await acao(); toast.success(deuCerto); await acoes.atualizar(); }
    catch (e) { toast.error(mensagemDoErro(e)); }
    finally { setOcupado(null); }
  };
  const girando = (nome: string) => ocupado === nome && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />;

  const escolher = async (arquivo: File | undefined) => {
    if (campo.current) campo.current.value = '';
    if (!arquivo) return;
    setAviso(null);
    let peso: string | null;
    try { peso = avisoDePeso(arquivo.size, await lerDadosDoVideo(arquivo)); }
    catch (e) { toast.error(mensagemDoErro(e)); return; }
    if (peso && !window.confirm(`${peso}\n\nEnviar assim mesmo?`)) { setAviso(peso); return; }
    setEnvio(0);
    await fazer('enviar', () => acoes.enviar(arquivo, setEnvio), 'Vídeo enviado. Confira em «Assistir» e depois carregue nos computadores.');
    setEnvio(null);
  };

  const setoresEscolhidos = todos ? null : [...marcados];
  const semSetor = !todos && marcados.size === 0;
  const mudouPublico = todos !== !painel.setores_marcados
    || (!todos && (marcados.size !== painel.setores_marcados?.length || painel.setores_marcados.some(s => !marcados.has(s))));
  const semSinal = painel.publico - painel.prontos - painel.carregando - painel.com_erro;
  const mbps = video ? redeEstimadaMbps(video.bytes, painel.publico, janela) : 0;
  const faltam = painel.publico - painel.prontos;

  const lancar = () => {
    const iso = quando ? new Date(quando).toISOString() : null;
    if (iso && Date.parse(iso) <= Date.now()) { toast.error('Esse horário já passou.'); return; }
    const recado = `${painel.prontos} de ${painel.publico} pessoas já têm o vídeo no computador.`
      + (faltam > 0 ? ` Para as outras ${faltam}, ele abre assim que terminar de carregar.` : '');
    if (!window.confirm(`Lançar a Retrospectiva ${iso ? `em ${data(iso)}` : 'agora'}?\n\n${recado}`)) return;
    void fazer('lancar', () => acoes.liberar(true, iso), iso ? `Lançamento marcado para ${data(iso)}.` : 'Lançada. Aparece nas telas em até 3 minutos.');
  };

  const cartoes: Array<[string, number]> = [['Abriram', painel.abriram], ['Assistiram até o fim', painel.ate_o_fim], ['Escreveram para 2027', painel.respostas.length]];
  const opcao = (ligada: boolean) => cn('rounded-md border px-3 py-1.5 text-sm transition-colors',
    ligada ? 'border-primary bg-primary/10 font-medium text-foreground' : 'border-border text-muted-foreground hover:bg-muted');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          O vídeo carrega no computador de cada pessoa antes, sem aparecer nada. No lançamento ele abre do próprio computador:
          a pessoa pode minimizar para o canto e continuar trabalhando, mas só fecha depois de assistir até o fim.
        </p>
        <Button variant="ghost" onClick={() => void acoes.atualizar()} aria-label="Atualizar"><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <Passo n={1} titulo="Enviar o vídeo" feito={!!video}>
        {video && (
          <p className="text-sm text-foreground">
            {video.arquivo || 'Vídeo'} <span className="text-muted-foreground">
              · {mb(video.bytes)}{video.duracao_s ? ` · ${Math.floor(video.duracao_s / 60)}min${String(Math.round(video.duracao_s % 60)).padStart(2, '0')}` : ''} · enviado em {data(video.enviado_em)}
            </span>
          </p>
        )}
        <input ref={campo} type="file" accept="video/mp4" className="hidden" aria-label="Arquivo do vídeo" onChange={e => void escolher(e.target.files?.[0])} />
        {envio !== null ? (
          <div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${envio * 100}%` }} /></div>
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">Enviando {Math.floor(envio * 100)}%. Não feche esta página.</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant={video ? 'outline' : 'default'} onClick={() => campo.current?.click()} disabled={lancado || !!ocupado}>
              <Upload className="mr-1.5 h-4 w-4" /> {video ? 'Trocar o vídeo' : 'Escolher o MP4'}
            </Button>
            {video && <Button variant="outline" onClick={acoes.assistir}><Eye className="mr-1.5 h-4 w-4" /> Assistir como vai aparecer</Button>}
          </div>
        )}
        {video && lancado && <p className="text-xs text-muted-foreground">Para trocar o vídeo, recolha o lançamento.</p>}
        {aviso && <p className="text-xs text-warning">{aviso}</p>}
      </Passo>

      <Passo n={2} titulo="Carregar nos computadores" feito={painel.publico > 0 && painel.prontos === painel.publico}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Para quem</span>
          <button type="button" aria-pressed={todos} className={opcao(todos)} onClick={() => setTodos(true)}>Todo mundo</button>
          <button type="button" aria-pressed={!todos} className={opcao(!todos)} onClick={() => setTodos(false)}>Setores escolhidos</button>
        </div>
        {!todos && (
          <div className="flex flex-wrap gap-1.5">
            {painel.setores.map(s => (
              <button key={s.id} type="button" aria-pressed={marcados.has(s.id)} className={opcao(marcados.has(s.id))}
                onClick={() => setMarcados(m => { const n = new Set(m); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })}>
                {s.nome}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Espalhar em</span>
          {JANELAS.map(([min, rotulo]) => (
            <button key={min} type="button" aria-pressed={janela === min} className={opcao(janela === min)} onClick={() => setJanela(min)}>{rotulo}</button>
          ))}
        </div>
        {video && !mudouPublico && (
          <p className="text-xs text-muted-foreground">
            {painel.publico} pessoas × {mb(video.bytes)} em {JANELAS.find(([m]) => m === janela)?.[1] ?? `${janela} min`} = cerca de {Math.ceil(mbps)} Mbps
            da internet se todas estiverem com o Gestão aberto. Mais tempo pesa menos.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {(!carregando || mudouPublico || janela !== painel.janela_min) && (
            <Button disabled={!video || semSetor || !!ocupado}
              onClick={() => void fazer('carregar', () => acoes.carregar(true, janela, setoresEscolhidos), carregando ? 'Carregamento atualizado.' : 'Carregando nos computadores.')}>
              {girando('carregar')}{carregando ? 'Salvar a mudança' : 'Começar a carregar'}
            </Button>
          )}
          {carregando && !lancado && (
            <Button variant="outline" disabled={!!ocupado} onClick={() => void fazer('parar', () => acoes.carregar(false, janela, null), 'Carregamento parado. Os computadores apagam o vídeo.')}>
              {girando('parar')}Parar
            </Button>
          )}
        </div>
        {carregando && (
          <div>
            <p className="text-2xl font-semibold tabular-nums text-foreground">
              {painel.prontos} <span className="text-sm font-normal text-muted-foreground">de {painel.publico} pessoas com o vídeo no computador ({pct(painel.prontos, painel.publico)})</span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-success" style={{ width: pct(painel.prontos, painel.publico) }} /></div>
            <p className="mt-2 text-xs text-muted-foreground">
              {painel.carregando} carregando · {semSinal} ainda sem sinal (não abriram o Gestão, ou a página está na versão antiga e precisa de F5)
              {painel.com_erro > 0 && ` · ${painel.com_erro} com problema`} · desde {data(painel.carregar_desde)}
            </p>
            {painel.faltam.length > 0 && (
              <>
                <button type="button" className="mt-2 text-xs font-medium text-primary hover:underline" onClick={() => setVerFaltam(v => !v)}>
                  {verFaltam ? 'Esconder' : `Ver quem falta (${painel.faltam.length})`}
                </button>
                {verFaltam && (
                  <ul className="mt-2 max-h-72 divide-y divide-border overflow-y-auto rounded-md border border-border text-xs">
                    {painel.faltam.map((f, i) => (
                      <li key={i} className="flex gap-2 px-3 py-1.5">
                        <span className="flex-1 text-foreground">{f.nome ?? 'Sem nome'}{f.setor && <span className="text-muted-foreground"> · {f.setor}</span>}</span>
                        <span className={f.erro ? 'text-warning' : 'text-muted-foreground'}>
                          {f.erro ? ERROS[f.erro] : f.partes === null ? 'sem sinal' : pct(f.partes, video?.partes ?? 0)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </Passo>

      <Passo n={3} titulo="Lançar" feito={noAr}>
        {lancado ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-sm font-medium text-success">{noAr ? `No ar desde ${data(painel.liberado_em)}` : `Marcado para ${data(painel.liberado_em)}`}</p>
            <Button variant="outline" disabled={!!ocupado}
              onClick={() => void fazer('recolher', () => acoes.liberar(false, null), 'Recolhida. Some das telas em alguns minutos.')}>
              {girando('recolher')}{noAr ? 'Recolher' : 'Cancelar o horário'}
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-sm text-muted-foreground" htmlFor="retro-quando">Horário</label>
              <input id="retro-quando" type="datetime-local" value={quando} onChange={e => setQuando(e.target.value)}
                className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground" />
              <Button disabled={!carregando || !!ocupado} onClick={lancar}>{girando('lancar')}{quando ? 'Marcar o lançamento' : 'Lançar agora'}</Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {carregando ? 'Com horário marcado abre em todas as telas ao mesmo tempo (marque com uns 10 minutos de antecedência). Sem horário, aparece em até 3 minutos.'
                : 'Primeiro carregue o vídeo nos computadores.'}
            </p>
          </>
        )}
      </Passo>

      <div className="grid gap-2 sm:grid-cols-3">
        {cartoes.map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-lg border border-border bg-card px-3 py-2.5">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{rotulo}</p>
            <p className="text-xl font-semibold tabular-nums text-foreground">{valor} <span className="text-xs font-normal text-muted-foreground">{pct(valor, painel.publico)}</span></p>
          </div>
        ))}
      </div>
      <section className="rounded-lg border border-border bg-card p-4">
        <h4 className="text-sm font-semibold text-foreground">O que querem ver em 2027 ({painel.respostas.length})</h4>
        {painel.respostas.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">Ninguém escreveu ainda.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {painel.respostas.map((x, i) => (
              <li key={i} className="py-2.5">
                <p className="whitespace-pre-wrap text-sm text-foreground">{x.texto}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{x.nome ?? 'Sem nome'}{x.setor ? ` · ${x.setor}` : ''} · {data(x.em)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function PainelRetrospectiva() {
  const { perfil } = useAuth();
  const [painel, setPainel] = useState<PainelRetro | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [assistindo, setAssistindo] = useState<{ video: VideoDaRetro; jaCarregado: boolean } | null>(null);

  const ler = useCallback(async () => {
    try { setPainel(await lerPainel()); setErro(null); }
    catch (e) {
      setErro(faltaMigration(e)
        ? 'Falta a migration 20261218150000_retrospectiva_2026.sql no banco. Cole no SQL Editor e recarregue.'
        : mensagemDoErro(e));
    }
  }, []);
  useEffect(() => { void ler(); }, [ler]);

  // Carregando ou no ar: o contador anda sozinho.
  const anda = !!painel?.carregar_desde;
  useEffect(() => {
    if (!anda) return;
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void ler(); }, ATUALIZAR_MS);
    return () => window.clearInterval(t);
  }, [anda, ler]);

  const video = painel?.video ?? null;
  const acoes = useMemo<AcoesDoPainel>(() => ({
    atualizar: ler,
    assistir: () => {
      if (video) void queFaltam(video).then(f => setAssistindo({ video, jaCarregado: f.length === 0 }));
    },
    enviar: async (arquivo, aoAndar) => {
      const d = await lerDadosDoVideo(arquivo);
      await enviarVideo(arquivo, d.duracaoS, video?.versao ?? null, aoAndar);
    },
    carregar: carregarNosPcs,
    liberar,
  }), [ler, video]);

  const vendo = assistindo?.video;
  const montar = useCallback((aoAndar: (f: number) => void) => (vendo ? montarVideo(vendo, aoAndar) : Promise.reject(new Error('sem vídeo'))), [vendo]);

  // O painel já na tela não some por causa de uma releitura que falhou.
  if (erro && !painel) return <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground">{erro}</p>;
  if (!painel) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>;

  return (
    <>
      {erro && <p className="mb-4 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground">Não atualizou: {erro}</p>}
      <PainelRetrospectivaVisual painel={painel} acoes={acoes} />
      {assistindo && (
        <Suspense fallback={null}>
          {/* Aqui dá para fechar antes do fim: é conferência de quem organiza. */}
          <PlayerRetrospectiva
            nome={primeiroNome(perfil?.nome)} montar={montar} jaCarregado={assistindo.jaCarregado} podeFechar
            onEnviar={async t => { try { await responder(t); } catch (e) { throw new Error(mensagemDoErro(e)); } void ler(); }}
            onFechar={() => setAssistindo(null)}
          />
        </Suspense>
      )}
    </>
  );
}
