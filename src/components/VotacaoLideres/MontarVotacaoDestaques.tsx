/**
 * MontarVotacaoDestaques — Configurações › Votação da Liderança › aba
 * «Destaques do Ano» (15/12/2026, pedido do Play 5).
 *
 * Um SETOR vota entre si, operação e liderança juntas:
 *
 *   1. o setor (normalmente um só): vêm TODOS do setor, pelo cadastro e pelos
 *      clones; toque tira alguém (férias, saiu), e dá para incluir à mão;
 *   2. as categorias (padrão: as 15 positivas da votação do Fabio);
 *   3. as regras, fixas como a gerência pediu: a mesma pessoa pode ser
 *      escolhida em várias categorias, ninguém vota em si mesmo, e cada
 *      pessoa leva UM título — empate e repetido a diretoria decide;
 *   4. ver como fica (demonstração) e «Liberar para o setor».
 *
 * O rascunho fica neste navegador; só vai para o banco ao liberar
 * (`liberarVotacao`, migration 20261215160000).
 */
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Play, Plus, RotateCcw, Search, Send, Trash2, UserPlus, X } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { PERFIL_LABELS } from '@/lib/index';
import { faltaMigration, liberarVotacao, mensagemDoErro } from './banco';
import {
  MIN_PARTICIPANTES_DESTAQUES, MIN_PERGUNTAS_DESTAQUES, PERGUNTAS_PADRAO_DESTAQUES, cedulaComTodos, nomeCurto,
  type Candidato,
} from './cedula';
import { ehDaLideranca, montarDestaques, rascunhoDestaquesPadrao, type RascunhoDestaques } from './destaques';
import { NOME_DO_PRODUTO, type EquipeDaVotacao, type GrupoDaVotacao, type Participante } from './participantes';
import { FotoLider } from './FotoLider';
import { TelaVotacao } from './TelaVotacao';

const CHAVE = 'votacao-destaques:rascunho:v1';
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const listaDeTexto = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');

function lerRascunho(): RascunhoDestaques {
  const base = rascunhoDestaquesPadrao();
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return base;
    const r = JSON.parse(bruto) as Partial<RascunhoDestaques>;
    const lista = (k: 'setores' | 'fora' | 'voltaram' | 'incluidos') => (listaDeTexto(r[k]) ? r[k] : base[k]);
    return {
      titulo: typeof r.titulo === 'string' ? r.titulo : base.titulo,
      setores: lista('setores'), fora: lista('fora'), voltaram: lista('voltaram'), incluidos: lista('incluidos'),
      perguntas: r.versaoPerguntas === base.versaoPerguntas && Array.isArray(r.perguntas) && r.perguntas.length ? r.perguntas : base.perguntas,
      versaoPerguntas: base.versaoPerguntas,
    };
  } catch { return base; }
}

interface Props {
  dados: { pessoas: Participante[]; grupos: GrupoDaVotacao[]; equipes: EquipeDaVotacao[] };
  /** Depois de liberar: o painel das votações lê de novo. */
  onLiberada: () => void;
}

const titulo3 = 'text-sm font-semibold';
const chip = (ativo: boolean) => cn('rounded-full border px-2.5 py-0.5 text-xs transition-colors', ativo ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/60');
const dica = (p: Participante) => `${p.nome} — ${PERFIL_LABELS[p.perfil] ?? p.perfil} · ${p.setor}${p.empresa ? ` · ${p.empresa}` : ''}`;

export function MontarVotacaoDestaques({ dados, onLiberada }: Props) {
  const { perfil } = useAuth();
  const [r, setR] = useState<RascunhoDestaques>(lerRascunho);
  useEffect(() => { try { localStorage.setItem(CHAVE, JSON.stringify(r)); } catch { /* sem armazenamento: só na tela */ } }, [r]);
  const mudar = (parcial: Partial<RascunhoDestaques>) => setR(atual => ({ ...atual, ...parcial }));
  const alternar = (k: 'fora' | 'voltaram' | 'setores', id: string) => mudar({ [k]: r[k].includes(id) ? r[k].filter(x => x !== id) : [...r[k], id] });

  const m = useMemo(() => montarDestaques(dados, r), [dados, r]);
  const [busca, setBusca] = useState('');
  const [demo, setDemo] = useState<number | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [liberando, setLiberando] = useState(false);

  const nomeDoSetor = useMemo(() => new Map(dados.grupos.flatMap(g => g.setores.map(s => [s.id, s.nome] as const))), [dados.grupos]);
  const perguntas = useMemo(() => r.perguntas.filter(p => p.texto.trim()), [r.perguntas]);
  const ids = useMemo(() => new Set(m.participantes.map(p => p.id)), [m.participantes]);
  const pessoasDaCedula = useMemo(() => new Map<string, Candidato>(m.participantes.map(p => [p.id, p])), [m.participantes]);
  const cedula = useMemo(() => cedulaComTodos(perguntas, m.participantes), [perguntas, m.participantes]);
  // Votar como: eu, se estou na votação; senão o primeiro da lista.
  const eleitorDemo = perfil?.id && ids.has(perfil.id) ? perfil.id : m.participantes[0]?.id ?? null;

  const achados = useMemo(() => {
    const termo = semAcento(busca.trim());
    if (termo.length < 2) return [];
    return dados.pessoas.filter(p => !ids.has(p.id) && semAcento(p.nome).includes(termo)).slice(0, 8);
  }, [busca, dados.pessoas, ids]);

  const problemas: string[] = [];
  if (m.marcados.size === 0) problemas.push('Escolha o setor que vota.');
  if (m.misturaOperacao) problemas.push('Os setores marcados são de operações diferentes: escolha setores de uma operação só.');
  if (m.marcados.size > 0 && m.participantes.length < MIN_PARTICIPANTES_DESTAQUES) problemas.push(`Precisa de pelo menos ${MIN_PARTICIPANTES_DESTAQUES} pessoas.`);
  if (perguntas.length < MIN_PERGUNTAS_DESTAQUES) problemas.push(`São ${perguntas.length} categorias; o mínimo é ${MIN_PERGUNTAS_DESTAQUES}.`);
  if (new Set(perguntas.map(p => p.id)).size !== perguntas.length) problemas.push('Há categorias repetidas.');
  const tituloLimpo = r.titulo.trim();
  const paraLiberar = [...problemas, ...(tituloLimpo ? [] : ['Dê um título para a votação.'])];
  const setoresDoTitulo = [...m.marcados].map(id => nomeDoSetor.get(id) ?? '').filter(Boolean).join(' e ');

  const liberar = async () => {
    if (!m.produto) return;
    setLiberando(true);
    try {
      await liberarVotacao({
        tipo: 'destaques', titulo: tituloLimpo.slice(0, 120), produto: m.produto,
        setorIds: [...m.marcados], equipeIds: [], cargos: [], cargosEleitores: [],
        perguntas, participantes: m.participantes.map(p => p.id), eleitores: [],
        // Pedido da gerência: a mesma pessoa em várias categorias; um título por pessoa.
        umPorCandidato: false, umTitulo: true,
      });
      toast.success('Destaques do Ano liberado', { description: `${m.participantes.length} pessoas já podem votar pelo card no canto da tela.` });
      setConfirmando(false);
      onLiberada();
    } catch (e) {
      toast.error('Não deu para liberar', {
        description: faltaMigration(e) || /Tipo de votação desconhecido|vl_tipo/.test(mensagemDoErro(e))
          ? 'O banco ainda não tem os Destaques do Ano (migration 20261215160000).' : mensagemDoErro(e),
      });
    } finally {
      setLiberando(false);
    }
  };

  // Quem participa, em dois blocos: liderança e operação.
  const blocos = useMemo(() => {
    const ehConta = new Set(m.contas.map(c => c.p.id));
    const doSetor = m.doSetor.filter(p => !ehConta.has(p.id));
    return [
      { rotulo: 'Liderança', gente: doSetor.filter(ehDaLideranca) },
      { rotulo: 'Operação', gente: doSetor.filter(p => !ehDaLideranca(p)) },
    ].filter(b => b.gente.length);
  }, [m.doSetor, m.contas]);
  const incluidos = m.participantes.filter(p => m.origem.get(p.id) === 'mao');
  const clones = m.participantes.filter(p => m.origem.get(p.id) === 'clone').length;
  const fora = r.fora.filter(id => m.doSetor.some(p => p.id === id)).length;

  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs">
        🌟 <strong>Destaques do Ano</strong>: o setor vota entre si — operação e liderança juntas — em categorias positivas.
        Cada categoria tem um vencedor, e cada pessoa leva no máximo um título.
      </p>

      {/* 1. Setor */}
      <section className="space-y-2.5">
        <h3 className={titulo3}>1. Setor que vota <span className="font-normal text-muted-foreground">· o número é quantas pessoas (cadastro + clones)</span></h3>
        <div className="space-y-2.5 rounded-lg border p-2.5">
          {dados.grupos.map(g => (
            <div key={g.chave}>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {g.rotulo}{g.produto ? ` · ${NOME_DO_PRODUTO[g.produto]}` : ''}
              </p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Setores de ${g.rotulo}`}>
                {g.setores.filter(s => (m.porSetor.get(s.id) ?? 0) > 0).map(s => {
                  const ativo = m.marcados.has(s.id);
                  return (
                    <button key={s.id} type="button" className={chip(ativo)} aria-pressed={ativo}
                      onClick={() => {
                        const setores = ativo ? [...m.marcados].filter(x => x !== s.id) : [...m.marcados, s.id];
                        // Primeiro setor marcado com o título padrão: o título ganha o nome dele.
                        const comNome = !ativo && m.marcados.size === 0 && r.titulo === rascunhoDestaquesPadrao().titulo;
                        mudar({ setores, ...(comNome ? { titulo: `${r.titulo} · ${s.nome}` } : {}) });
                      }}>
                      {s.nome} <span className="opacity-70">{m.porSetor.get(s.id) ?? 0}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Quem participa */}
      {m.marcados.size > 0 && (
        <section className="space-y-2.5">
          <h3 className={titulo3}>
            2. Quem participa <span className="font-normal text-muted-foreground">
              · {m.participantes.length} pessoas{clones ? ` · ${clones} por clone` : ''}{fora ? ` · ${fora} tiradas` : ''}
            </span>
          </h3>
          <p className="text-xs text-muted-foreground">Todo mundo concorre e todo mundo vota. Toque numa pessoa para tirar (férias, saiu) ou colocar de volta.</p>
          <div className="space-y-2.5 rounded-lg border p-2.5">
            {blocos.map(b => (
              <div key={b.rotulo}>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{b.rotulo} · {b.gente.length}</p>
                <div className="flex flex-wrap gap-1.5">
                  {b.gente.map(p => {
                    const tirado = r.fora.includes(p.id);
                    const clone = m.origem.get(p.id) === 'clone';
                    return (
                      <button key={p.id} type="button" onClick={() => alternar('fora', p.id)} aria-pressed={!tirado}
                        title={`${dica(p)}${clone ? ' · clone neste setor' : ''}${tirado ? ' (fora: toque para colocar de volta)' : ''}`}
                        className={cn('flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs transition-colors',
                          tirado ? 'border-dashed text-muted-foreground line-through opacity-60' : 'bg-card hover:border-primary/60')}>
                        <FotoLider lider={p} className="h-5 w-5 text-[8px]" /> {nomeCurto(p.nome)}
                        {b.rotulo === 'Liderança' && <span className="text-[10px] text-muted-foreground">· {PERFIL_LABELS[p.perfil] ?? p.perfil}</span>}
                        {clone && <span className="rounded bg-primary/10 px-1 text-[9px] font-semibold uppercase text-primary">clone</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {m.contas.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-dashed p-2.5 text-xs">
              <span className="text-muted-foreground">Contas que não parecem pessoa (ficam fora):</span>
              {m.contas.map(({ p, motivo }) => {
                const voltou = r.voltaram.includes(p.id);
                return (
                  <button key={p.id} type="button" onClick={() => alternar('voltaram', p.id)} aria-pressed={voltou} title={`${dica(p)} · ${motivo}`}
                    className={cn('rounded-full border px-2 py-0.5', voltou ? 'border-primary bg-primary/10' : 'text-muted-foreground line-through opacity-70 hover:opacity-100')}>
                    {p.nome}
                  </button>
                );
              })}
            </div>
          )}
          <p className="text-xs font-medium">Incluir à mão <span className="font-normal text-muted-foreground">· alguém de outro setor que também deve participar</span></p>
          <div className="space-y-1.5">
            <div className="relative max-w-md">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar pelo nome (2 letras ou mais)" className="h-9 pl-8 text-sm" aria-label="Buscar pessoa para incluir" />
            </div>
            {busca.trim().length >= 2 && (
              <ul className="max-w-md divide-y overflow-hidden rounded-lg border">
                {achados.length === 0 && <li className="px-3 py-2.5 text-xs text-muted-foreground">Ninguém com esse nome fora da lista.</li>}
                {achados.map(p => (
                  <li key={p.id}>
                    <button type="button" onClick={() => { mudar({ incluidos: [...r.incluidos.filter(x => x !== p.id), p.id], fora: r.fora.filter(x => x !== p.id) }); setBusca(''); }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-muted/50">
                      <FotoLider lider={p} className="h-7 w-7 text-[10px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.nome}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{PERFIL_LABELS[p.perfil] ?? p.perfil} · {p.setor}</span>
                      </span>
                      <UserPlus className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {incluidos.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="Incluídos à mão">
                {incluidos.map(p => (
                  <span key={p.id} className="flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/10 py-0.5 pl-0.5 pr-1 text-xs" title={dica(p)}>
                    <FotoLider lider={p} className="h-5 w-5 text-[8px]" /> {nomeCurto(p.nome)}
                    <span className="text-[10px] text-muted-foreground">· {p.setor}</span>
                    <button type="button" onClick={() => mudar({ incluidos: r.incluidos.filter(x => x !== p.id) })} aria-label={`Tirar ${p.nome}`}
                      className="rounded-full p-0.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"><X className="h-3 w-3" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3. Categorias */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className={titulo3}>3. Categorias <span className={cn('font-normal', perguntas.length < MIN_PERGUNTAS_DESTAQUES ? 'text-warning' : 'text-muted-foreground')}>· {perguntas.length} = {perguntas.length} ganhadores</span></h3>
          <div className="flex gap-1.5">
            <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs"
              onClick={() => mudar({ perguntas: [...r.perguntas, { id: `nova-${Date.now()}`, emoji: '⭐', texto: '' }] })}>
              <Plus className="h-3 w-3" /> Categoria
            </Button>
            <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 text-xs"
              onClick={() => mudar({ perguntas: PERGUNTAS_PADRAO_DESTAQUES.map(p => ({ ...p })) })}>
              <RotateCcw className="h-3 w-3" /> Padrão
            </Button>
          </div>
        </div>
        <ol className="grid gap-1.5 sm:grid-cols-2">
          {r.perguntas.map((p, n) => (
            <li key={p.id} className="flex items-center gap-1.5">
              <span className="w-5 text-right text-[11px] tabular-nums text-muted-foreground">{n + 1}</span>
              <Input value={p.emoji} onChange={e => mudar({ perguntas: r.perguntas.map((q, i) => (i === n ? { ...q, emoji: e.target.value } : q)) })}
                className="h-8 w-11 px-1 text-center" aria-label={`Emoji da categoria ${n + 1}`} maxLength={4} />
              <Input value={p.texto} onChange={e => mudar({ perguntas: r.perguntas.map((q, i) => (i === n ? { ...q, texto: e.target.value } : q)) })}
                placeholder="Quem mais …?" className="h-8 flex-1 text-sm" aria-label={`Categoria ${n + 1}`} />
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label={`Apagar a categoria ${n + 1}`}
                onClick={() => mudar({ perguntas: r.perguntas.filter((_, i) => i !== n) })}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ol>
      </section>

      {/* 4. Regras */}
      <section className="space-y-1.5">
        <h3 className={titulo3}>4. Regras</h3>
        <ul className="grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
          <li className="rounded-md border px-2.5 py-1.5">🔁 A mesma pessoa pode ser escolhida em várias categorias (o voto não trava ninguém).</li>
          <li className="rounded-md border px-2.5 py-1.5">🙅 Ninguém vota em si mesmo. O voto é secreto.</li>
          <li className="rounded-md border px-2.5 py-1.5">🏆 Cada pessoa leva um título só: {perguntas.length} categorias, {perguntas.length} ganhadores diferentes.</li>
          <li className="rounded-md border px-2.5 py-1.5">⚖️ Empate, ou a mesma pessoa em 1º em mais de uma, a diretoria decide na apuração, antes de liberar.</li>
        </ul>
      </section>

      {/* 5. Ver e liberar */}
      <section className="space-y-3 rounded-lg border bg-muted/30 p-3">
        <h3 className={titulo3}>5. Ver como fica e liberar</h3>
        <div className="flex flex-wrap items-end gap-2 rounded-md border border-primary/30 bg-background p-2.5">
          <div className="grid min-w-[220px] flex-1 gap-1">
            <label htmlFor="vd-titulo" className="text-xs text-muted-foreground">Título que o setor vê (o ano fica em dourado)</label>
            <Input id="vd-titulo" value={r.titulo} maxLength={120} onChange={e => mudar({ titulo: e.target.value })} className="h-9 text-sm" />
          </div>
          <Button type="button" variant="outline" className="gap-2" disabled={problemas.length > 0} onClick={() => setDemo(Math.floor(Math.random() * 2 ** 31))}>
            <Play className="h-4 w-4" /> Abrir a demonstração
          </Button>
          <Button type="button" className="gap-2" disabled={paraLiberar.length > 0 || liberando} onClick={() => setConfirmando(true)}>
            <Send className="h-4 w-4" /> Liberar para o setor
          </Button>
        </div>
        {paraLiberar.length > 0
          ? <ul className="space-y-0.5 text-xs text-warning">{paraLiberar.map(p => <li key={p}>• {p}</li>)}</ul>
          : <p className="text-xs text-muted-foreground">
              A demonstração mostra a votação como o setor vai ver (nada é gravado; os votos dos outros são sorteados), a apuração e a revelação.
              «Liberar» grava e abre para as {m.participantes.length} pessoas; cada uma vê o card «Destaques do Ano» no canto da tela.
            </p>}
      </section>

      <AlertDialog open={confirmando} onOpenChange={o => { if (!liberando) setConfirmando(o); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Liberar «{tituloLimpo}» para o setor?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  <strong className="text-foreground">{m.participantes.length} pessoas</strong> de {setoresDoTitulo || 'setor'} votam entre si ·{' '}
                  {perguntas.length} categorias{m.produto ? ` · ${NOME_DO_PRODUTO[m.produto]}` : ''}.
                </p>
                <p>A mesma pessoa pode ser escolhida em várias categorias; cada uma leva um título só. Depois de liberada, quem participa e as categorias não mudam.</p>
                <p className="max-h-32 overflow-y-auto rounded-md bg-muted px-2.5 py-1.5 text-xs"><strong>Participam:</strong> {m.participantes.map(p => p.nome).join(', ')}</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={liberando}>Voltar</AlertDialogCancel>
            <AlertDialogAction disabled={liberando} onClick={e => { e.preventDefault(); void liberar(); }} className="gap-2">
              {liberando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Liberar agora
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {demo !== null && (
        <TelaVotacao cedula={cedula} pessoas={pessoasDaCedula} eleitorId={eleitorDemo} semente={demo} tipo="destaques"
          umPorCandidato={false} umTitulo titulo={tituloLimpo || undefined} onFechar={() => setDemo(null)} />
      )}
    </div>
  );
}
