/**
 * ComandoBatalha.tsx — a batalha aberta, na mão do líder: dá a chance com o
 * motivo, arruma a fila, pausa, embaralha e anota prêmio. Nem ele vê onde estão
 * os barcos: o banco não manda para ninguém.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown, ArrowUp, ChevronsUp, Clock, Gift, Loader2, MonitorOff, MonitorPlay, Pause, Play, Search, Shuffle, Sparkles, Square, Tv, UserPlus, Users, Volume2, VolumeX, X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { NOME_DO_TESOURO } from '../arte/navios';
import { Foto, IconeBarco, PalcoBatalha } from '../PalcoBatalha';
import { acharamTesouro, REGRAS, semAcento, soNaTv } from '../regras';
import {
  ajustar, anotarPremio, darChance, embaralhar, encerrarBatalha, incluirPessoas, lerControle, listarCandidatos, mexerNaFila, ouvirPartida, recomendados, tirarPessoa,
  type AcaoNaFila,
} from '../servico';
import type { CandidatoBatalha, ControleBatalha, Recomendado, VezFeita } from '../tipos';
import { useBatalha } from '../useBatalha';
import { useNoTempo } from '../useNoTempo';
import { SeletorPessoas } from './SeletorPessoas';

const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const DEZESSEIS_POR_NOVE = { width: '100%', aspectRatio: '16 / 9' } as const;
const MOTIVOS = ['Bateu a meta do dia', 'Recebeu o valor combinado', 'Destaque da equipe'];

export function ComandoBatalha({ inicial, semTv, aoEncerrar }: { inicial: ControleBatalha; semTv: string | null; aoEncerrar: () => void }) {
  const id = inicial.partida.id;
  const { estado, mira, noAr, reler, aoAviso } = useBatalha<ControleBatalha>(useCallback(() => lerControle(id), [id]), { inicial, releituraMs: 20_000 });
  // A fila e quem já jogou andam com a TV: o líder também não lê o resultado antes da hora.
  const visto = useNoTempo(estado);
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState<'embaralhar' | 'encerrar' | null>(null);
  // O mar novo: com ou sem o barco do tesouro, e o que ele vale.
  const [tesouro, setTesouro] = useState(false);
  const [premioMaior, setPremioMaior] = useState('');
  const [incluindo, setIncluindo] = useState(false);
  const [pessoasAbertas, setPessoasAbertas] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [busca, setBusca] = useState('');
  const [dicas, setDicas] = useState<Recomendado[]>([]);

  useEffect(() => ouvirPartida(id, aoAviso, () => { reler().catch(() => {}); }), [id, aoAviso, reler]);

  // Outro líder encerrou.
  const acabou = estado?.partida.estado === 'encerrada';
  useEffect(() => { if (acabou) aoEncerrar(); }, [acabou, aoEncerrar]);

  const temValor = inicial.partida.valor_minimo != null;
  const lerDicas = useCallback(() => { if (temValor) recomendados(id).then(setDicas, () => {}); }, [id, temValor]);
  useEffect(() => {
    lerDicas();
    const t = setInterval(() => { if (document.visibilityState === 'visible') lerDicas(); }, 60_000);
    return () => clearInterval(t);
  }, [lerDicas]);

  const fazer = async (acao: () => Promise<unknown>, feito?: string) => {
    if (ocupado) return false;
    setOcupado(true);
    try {
      await acao();
      await reler();
      if (feito) toast.success(feito);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não deu certo. Tente de novo.');
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const pessoas = useMemo(() => visto?.pessoas ?? [], [visto]);
  const achadas = useMemo(() => {
    const t = semAcento(busca.trim());
    return pessoas.filter(p => !t || semAcento(p.nome).includes(t));
  }, [pessoas, busca]);

  if (!estado || !visto) return null;
  const { partida } = estado, { vez, fila, feitas } = visto, soTv = soNaTv(partida);
  const acumulado = partida.valor_modo === 'acumulado';
  const chance = async (p: { id: string; nome: string }, porValor: boolean, texto: string) => {
    if (await fazer(() => darChance(id, [p.id], texto, porValor), `${p.nome} ganhou uma chance.`) && porValor) lerDicas();
  };
  const naFila = (vezId: string, acao: AcaoNaFila) => void fazer(() => mexerNaFila(vezId, acao));
  const regra = REGRAS.find(r => r.id === partida.regra_tiro)!;

  return (
    <div className="space-y-4">
      {(semTv || !partida.na_tv) && (
        <p className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm">{!partida.na_tv ? 'A TV voltou para o rodízio. A batalha segue nos computadores de quem participa.'
          : soTv ? 'Esta batalha é só na TV e nenhuma TV deste painel está ligada: ninguém consegue jogar. Ligue uma TV ou libere o jogo no gestão.' : semTv}</p>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-4">
          <div className="overflow-hidden rounded-xl border">
            <PalcoBatalha estado={estado} modo="espiar" bandeiras="sempre" som={false} miraDeFora={mira} noAr={noAr} style={DEZESSEIS_POR_NOVE} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant={partida.pausada ? 'default' : 'outline'} disabled={ocupado} onClick={() => void fazer(() => ajustar(id, { pausada: !partida.pausada }))}>
              {partida.pausada ? <Play className="mr-2 h-4 w-4" /> : <Pause className="mr-2 h-4 w-4" />}{partida.pausada ? 'Continuar' : 'Pausar'}
            </Button>
            <Button variant="outline" disabled={ocupado} onClick={() => { setTesouro(!!partida.tesouro && !acharamTesouro(estado)); setPremioMaior(partida.premio_especial ?? ''); setConfirmar('embaralhar'); }}><Shuffle className="mr-2 h-4 w-4" />Embaralhar o mar</Button>
            <Button variant="outline" disabled={ocupado} onClick={() => void fazer(() => ajustar(id, { naTv: !partida.na_tv }))}>
              {partida.na_tv ? <MonitorOff className="mr-2 h-4 w-4" /> : <MonitorPlay className="mr-2 h-4 w-4" />}{partida.na_tv ? 'Tirar da TV' : 'Pôr na TV'}
            </Button>
            {partida.na_tv && (
              <Button variant="outline" disabled={ocupado} onClick={() => void fazer(() => ajustar(id, { soNaTv: !soTv }), soTv ? 'Liberado: cada um joga pelo próprio gestão.' : 'Agora se joga só na TV. O gestão avisa quem está na vez.')}>
                {soTv ? <Users className="mr-2 h-4 w-4" /> : <Tv className="mr-2 h-4 w-4" />}{soTv ? 'Liberar no gestão' : 'Jogar só na TV'}
              </Button>
            )}
            <Button variant="outline" disabled={ocupado} onClick={() => void fazer(() => ajustar(id, { som: !partida.som_na_tv }))}>
              {partida.som_na_tv ? <VolumeX className="mr-2 h-4 w-4" /> : <Volume2 className="mr-2 h-4 w-4" />}{partida.som_na_tv ? 'Calar a TV' : 'Som na TV'}
            </Button>
            <Button variant="ghost" className="ml-auto text-destructive hover:text-destructive" disabled={ocupado} onClick={() => setConfirmar('encerrar')}><Square className="mr-2 h-4 w-4" />Encerrar</Button>
          </div>
          <p className="text-sm text-muted-foreground">
            <b className="text-foreground">{regra.nome}.</b> {regra.texto}
            {soTv && ' Só se joga na TV: o gestão avisa quem está na vez.'}
            {partida.tesouro && (acharamTesouro(visto) ? ' O barco do tesouro já foi achado.' : ` O barco do tesouro ainda está escondido${partida.premio_especial ? ` e vale: ${partida.premio_especial}` : ''}.`)}
            {partida.bombas > 0 && (partida.bomba_efeito === 'acertos' ? ' Bomba tira a vez e os acertos.' : ' Bomba só tira a vez.')}
            {partida.valor_minimo != null && (acumulado ? ` A cada ${reais(partida.valor_minimo)} somados, uma chance.` : ` Pagamento de ${reais(partida.valor_minimo)} ou mais, uma chance.`)}
          </p>

          <section className="space-y-2 rounded-xl border p-4">
            <h3 className="flex items-center gap-2 font-semibold"><Gift className="h-4 w-4" />Quem já jogou</h3>
            {feitas.length
              ? <div className="divide-y">{feitas.map(f => <LinhaFeita key={f.id} feita={f} aoAnotar={p => fazer(() => anotarPremio(f.id, p), 'Prêmio anotado.')} />)}</div>
              : <p className="text-sm text-muted-foreground">Ninguém jogou ainda.</p>}
          </section>
        </div>

        <div className="space-y-4">
          <section className="space-y-3 rounded-xl border p-4">
            <h3 className="font-semibold">Fila</h3>
            {vez ? (
              <div className="space-y-2 rounded-lg bg-primary/5 p-3">
                <div className="flex items-center gap-3">
                  <Foto pessoa={vez} tamanho={40} />
                  <div className="min-w-0 flex-1 text-sm"><b>{vez.nome}</b>
                    <span className="block text-xs text-muted-foreground">Na vez agora · {conta(vez.acertos, 'acerto', 'acertos')}{vez.motivo ? ` · ${vez.motivo}` : ''}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {vez.tiros === 0 && fila.length > 0 && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => naFila(vez.id, 'adiar')}><Clock className="mr-1.5 h-3.5 w-3.5" />Mandar para o fim</Button>}
                  <Button size="sm" variant="outline" disabled={ocupado} onClick={() => naFila(vez.id, 'encerrar')}><X className="mr-1.5 h-3.5 w-3.5" />Encerrar a vez</Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{visto.partida.mar_limpo ? 'A frota afundou toda. Embaralhe o mar para continuar.' : 'Ninguém na vez. Dê uma chance aqui embaixo.'}</p>
            )}
            {fila.length > 0 && (
              <ol className="max-h-72 divide-y overflow-y-auto">
                {fila.map((f, i) => (
                  <li key={f.id} className="flex items-center gap-2 py-1.5 text-sm">
                    <span className="w-5 text-center font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                    <span className="min-w-0 flex-1">{f.nome}{f.motivo && <span className="block text-xs text-muted-foreground">{f.motivo}</span>}</span>
                    {i > 1 && <BotaoFila nome={`Pôr ${f.nome} em primeiro`} aoClicar={() => naFila(f.id, 'primeiro')} parado={ocupado}><ChevronsUp className="h-4 w-4" /></BotaoFila>}
                    {i > 0 && <BotaoFila nome={`Subir ${f.nome}`} aoClicar={() => naFila(f.id, 'subir')} parado={ocupado}><ArrowUp className="h-4 w-4" /></BotaoFila>}
                    {i < fila.length - 1 && <BotaoFila nome={`Descer ${f.nome}`} aoClicar={() => naFila(f.id, 'descer')} parado={ocupado}><ArrowDown className="h-4 w-4" /></BotaoFila>}
                    <BotaoFila nome={`Tirar ${f.nome} da fila`} aoClicar={() => naFila(f.id, 'remover')} parado={ocupado}><X className="h-4 w-4" /></BotaoFila>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {temValor && (
            <section className="space-y-2 rounded-xl border p-4">
              <h3 className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4" />Já bateram o valor</h3>
              {dicas.map(d => (
                <div key={d.id} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1">{d.nome}
                    <span className="block text-xs text-muted-foreground">
                      {acumulado ? `Recebeu ${reais(d.recebido)}` : `Maior pagamento ${reais(d.maior)}`} · {conta(d.direito - d.dadas, 'chance', 'chances')} a dar
                    </span>
                  </span>
                  <Button size="sm" variant="outline" disabled={ocupado} onClick={() => void chance(d, true, acumulado ? `Recebeu ${reais(d.recebido)}` : `Pagamento de ${reais(d.maior)}`)}>Dar chance</Button>
                </div>
              ))}
              {!dicas.length && <p className="text-sm text-muted-foreground">Ninguém novo por enquanto. Atualiza quando o Analítico é importado.</p>}
            </section>
          )}

          <section className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">Dar uma chance</h3>
              <Button size="sm" variant="ghost" onClick={() => setPessoasAbertas(true)}>{conta(pessoas.length, 'participante', 'participantes')}</Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="naval-motivo">Motivo (aparece na TV)</Label>
              <Input id="naval-motivo" maxLength={80} value={motivo} placeholder="Ex.: recebeu R$ 1.200 hoje" onChange={e => setMotivo(e.target.value)} />
              <div className="flex flex-wrap gap-1.5">{MOTIVOS.map(m => <button key={m} type="button" className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-accent" onClick={() => setMotivo(m)}>{m}</button>)}</div>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Buscar participante" aria-label="Buscar participante" value={busca} onChange={e => setBusca(e.target.value)} />
            </div>
            <div className="max-h-72 divide-y overflow-y-auto">
              {achadas.map(p => (
                <div key={p.id} className="flex items-center gap-2 py-1.5 text-sm">
                  <span className="min-w-0 flex-1">{p.nome}
                    <span className="block text-xs text-muted-foreground">{[p.setor, p.chances ? `${conta(p.chances, 'chance', 'chances')} até agora` : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Button size="sm" variant="outline" disabled={ocupado} onClick={() => void chance(p, false, motivo)}>Pôr na fila</Button>
                </div>
              ))}
              {!achadas.length && <p className="py-2 text-sm text-muted-foreground">Ninguém com esse nome na batalha.</p>}
            </div>
            <Button variant="outline" className="w-full" onClick={() => setIncluindo(true)}><UserPlus className="mr-2 h-4 w-4" />Incluir mais gente</Button>
          </section>
        </div>
      </div>

      <AlertDialog open={!!confirmar} onOpenChange={o => { if (!o) setConfirmar(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmar === 'encerrar' ? 'Encerrar a batalha?' : 'Embaralhar o mar?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmar === 'encerrar' ? 'A TV volta para o rodízio e o card some da tela de quem participa. Não dá para reabrir.'
                : 'Os barcos e as bombas trocam de lugar por sorteio, o tabuleiro fica limpo e as bandeirinhas saem. A fila e os prêmios continuam.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirmar === 'embaralhar' && (
            <div className="space-y-3 rounded-xl border p-3">
              <label className="flex cursor-pointer items-center gap-3 text-sm">
                <IconeBarco tamanho={1} especial largura={42} />
                <span className="flex-1">{NOME_DO_TESOURO}<span className="block text-xs text-muted-foreground">Esconder um neste mar novo</span></span>
                <Switch checked={tesouro} onCheckedChange={setTesouro} aria-label={NOME_DO_TESOURO} />
              </label>
              {tesouro && <Input maxLength={80} aria-label="Prêmio maior" placeholder="Prêmio maior. Ex.: air fryer" value={premioMaior} onChange={e => setPremioMaior(e.target.value)} />}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (confirmar === 'embaralhar') void fazer(() => embaralhar(id, tesouro, premioMaior), 'Mar embaralhado.');
              else encerrarBatalha(id).then(() => { toast.success('Batalha encerrada.'); aoEncerrar(); }, e => toast.error(e instanceof Error ? e.message : 'Não deu para encerrar.'));
            }}>{confirmar === 'encerrar' ? 'Encerrar' : 'Embaralhar'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={pessoasAbertas} onOpenChange={setPessoasAbertas}>
        <DialogContent>
          <DialogHeader><DialogTitle>Quem participa</DialogTitle><DialogDescription>Tirar alguém também tira as chances que a pessoa tinha na fila.</DialogDescription></DialogHeader>
          <div className="max-h-[60vh] divide-y overflow-y-auto">
            {pessoas.map(p => (
              <div key={p.id} className="flex items-center gap-2 py-1.5 text-sm">
                <span className="min-w-0 flex-1">{p.nome}<span className="block text-xs text-muted-foreground">{p.setor}</span></span>
                <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => void fazer(() => tirarPessoa(id, p.id), `${p.nome} saiu da batalha.`)}>Tirar</Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      {incluindo && (
        <Incluir painelId={partida.painel_id} ja={pessoas.map(p => p.id)} aoFechar={() => setIncluindo(false)}
          aoIncluir={ids => fazer(() => incluirPessoas(id, ids), `${conta(ids.length, 'pessoa incluída', 'pessoas incluídas')}.`)} />
      )}
    </div>
  );
}

function BotaoFila({ nome, aoClicar, parado, children }: { nome: string; aoClicar: () => void; parado: boolean; children: ReactNode }) {
  return <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" title={nome} aria-label={nome} disabled={parado} onClick={aoClicar}>{children}</Button>;
}

function LinhaFeita({ feita, aoAnotar }: { feita: VezFeita; aoAnotar: (premio: string) => Promise<boolean> }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const como = feita.especial ? 'Achou o tesouro' : feita.acertos ? conta(feita.acertos, 'acerto', 'acertos') : feita.fim === 'bomba' ? 'Caiu na bomba' : feita.fim === 'lider' ? 'Vez encerrada' : 'Só água';
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
      <span className="min-w-40 flex-1"><b>{feita.nome}</b>
        <span className="block text-xs text-muted-foreground">
          {como} · {new Date(feita.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}{feita.motivo ? ` · ${feita.motivo}` : ''}
        </span>
      </span>
      {feita.acertos > 0 && (editando ? (
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void aoAnotar(texto).then(ok => { if (ok) setEditando(false); }); }}>
          <Input autoFocus className="h-8 w-44" maxLength={80} aria-label="Prêmio" placeholder="Qual prêmio?" value={texto} onChange={e => setTexto(e.target.value)} />
          <Button size="sm" className="h-8" type="submit">Salvar</Button>
        </form>
      ) : (
        <Button size="sm" variant={feita.premio ? 'ghost' : 'outline'} title={feita.premio ? 'Mudar o prêmio' : undefined} onClick={() => { setTexto(feita.premio ?? ''); setEditando(true); }}>{feita.premio ?? 'Anotar o prêmio'}</Button>
      ))}
    </div>
  );
}

function Incluir({ painelId, ja, aoFechar, aoIncluir }: { painelId: string; ja: string[]; aoFechar: () => void; aoIncluir: (ids: string[]) => Promise<boolean> }) {
  const [todos, setTodos] = useState<CandidatoBatalha[] | null>(null);
  const [escolhidos, setEscolhidos] = useState<Set<string>>(new Set());
  const [indo, setIndo] = useState(false);
  useEffect(() => { listarCandidatos(painelId).then(setTodos, e => { setTodos([]); toast.error(e instanceof Error ? e.message : 'Não deu para listar.'); }); }, [painelId]);
  const novos = todos?.filter(c => !ja.includes(c.id));
  const incluir = async () => {
    setIndo(true);
    const ok = await aoIncluir([...escolhidos]);
    setIndo(false);
    if (ok) aoFechar();
  };
  return (
    <Dialog open onOpenChange={o => { if (!o) aoFechar(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Incluir mais gente</DialogTitle><DialogDescription>Entram na batalha que já está aberta. A chance você dá depois.</DialogDescription></DialogHeader>
        {novos ? <SeletorPessoas candidatos={novos} escolhidos={escolhidos} aoMudar={setEscolhidos} /> : <Loader2 className="h-5 w-5 animate-spin" />}
        <DialogFooter>
          <Button variant="ghost" onClick={aoFechar}>Cancelar</Button>
          <Button disabled={!escolhidos.size || indo} onClick={() => void incluir()}>Incluir {escolhidos.size || ''}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
