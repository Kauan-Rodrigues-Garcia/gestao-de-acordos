/**
 * RegressivaValores.tsx — onde o líder mexe nos números da «Contagem manual»
 * (30/11/2026): o valor de partida e os lançamentos (−R$ 5.000,00).
 *
 * Diferente das outras opções, isto não espera «Publicar na TV»: com a tela já
 * publicada, cada lançamento vai para a parede na hora. É baixa de valor, não
 * edição do painel. Tela nova ainda não publicada guarda tudo no rascunho.
 */
import { useState, type FormEvent } from 'react';
import { Check, Loader2, Minus, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { TelaDoPainel } from './tipos';
import { moedaTv } from './numeros';
import {
  MAX_LANCAMENTOS, MAX_NOTA, definirInicial, editarLancamento, estadoRegressiva, excluirLancamento, lancar,
  lerValorDigitado, novoLancamento, recomecar, valorParaDigitar, type Lancamento, type MudancaRegressiva,
} from './regressiva';

const comSinal = (v: number) => `${v < 0 ? '−' : '+'}${moedaTv(Math.abs(v))}`;

function quando(em: string): string {
  const d = new Date(em);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString()
    ? `hoje ${hora}`
    : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
}

export function RegressivaValores({ tela, publicada, aoMudar }: {
  tela: TelaDoPainel;
  /** Publicada = cada mudança vai para a TV na hora. */
  publicada: boolean;
  /** Aplica a mudança (na TV ou no rascunho). `false` quando não deu. */
  aoMudar: (m: MudancaRegressiva) => Promise<boolean>;
}) {
  const e = estadoRegressiva(tela);
  const [ocupado, setOcupado] = useState(false);
  const [inicialTexto, setInicialTexto] = useState<string | null>(null);
  const [valor, setValor] = useState('');
  const [nota, setNota] = useState('');
  const [editando, setEditando] = useState<{ id: string; valor: string; sentido: 'abater' | 'somar'; nota: string } | null>(null);
  const [confirmarRecomeco, setConfirmarRecomeco] = useState(false);

  const aplicar = async (m: MudancaRegressiva) => {
    setOcupado(true);
    try { return await aoMudar(m); } finally { setOcupado(false); }
  };

  // O campo mostra o valor gravado até o líder começar a digitar.
  const textoInicial = inicialTexto ?? valorParaDigitar(e.inicial);
  const novoInicial = lerValorDigitado(textoInicial);
  const inicialMudou = inicialTexto != null && novoInicial != null && novoInicial !== e.inicial;

  const salvarInicial = async () => {
    if (novoInicial == null) return;
    if (await aplicar(definirInicial(novoInicial))) setInicialTexto(null);
  };

  const valorLido = lerValorDigitado(valor);
  const cheio = e.lancamentos.length >= MAX_LANCAMENTOS;

  const lancarAgora = async (sentido: 'abater' | 'somar', ev?: FormEvent) => {
    ev?.preventDefault();
    if (valorLido == null || e.inicial == null || cheio) return;
    if (await aplicar(lancar(novoLancamento(valorLido, sentido, nota)))) {
      setValor('');
      setNota('');
    }
  };

  const salvarEdicao = async () => {
    if (!editando) return;
    const v = lerValorDigitado(editando.valor);
    if (v == null) return;
    const ok = await aplicar(editarLancamento(editando.id, {
      valor: editando.sentido === 'abater' ? -v : v, nota: editando.nota,
    }));
    if (ok) setEditando(null);
  };

  const editar = (l: Lancamento) => setEditando({
    id: l.id, valor: valorParaDigitar(Math.abs(l.valor)), sentido: l.valor < 0 ? 'abater' : 'somar', nota: l.nota,
  });

  const recomecarAgora = async () => {
    // O valor digitado no campo (se mudou) vira a nova partida junto.
    if (await aplicar(recomecar(inicialMudou ? novoInicial! : undefined))) {
      setConfirmarRecomeco(false);
      setInicialTexto(null);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border bg-muted/30 p-3">
      {/* Onde a contagem está */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground">Na contagem agora</div>
          <div className={`text-2xl font-bold tabular-nums ${e.zerou ? 'text-emerald-600' : ''}`}>
            {e.inicial == null ? '—' : moedaTv(Math.max(0, e.atual))}
          </div>
        </div>
        {e.inicial != null && (
          <div className="text-right text-xs text-muted-foreground">
            já saiu <b className="text-foreground tabular-nums">{moedaTv(Math.max(0, e.abatido))}</b>
            <br />{e.lancamentos.length} {e.lancamentos.length === 1 ? 'lançamento' : 'lançamentos'}
          </div>
        )}
      </div>

      <p className={`text-xs ${publicada ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
        {publicada
          ? 'Cada mudança aqui vai para a TV na hora, sem precisar publicar.'
          : 'Tela nova: os valores ficam no rascunho até «Publicar na TV». Depois disso, cada lançamento vai na hora.'}
      </p>

      {/* Valor de partida */}
      <div className="space-y-1.5">
        <Label htmlFor={`partida-${tela.id}`}>Valor de partida (R$)</Label>
        <div className="flex gap-2">
          <Input id={`partida-${tela.id}`} inputMode="decimal" placeholder="Ex.: 60.000,00" value={textoInicial}
            onChange={ev => setInicialTexto(ev.target.value)}
            onKeyDown={ev => { if (ev.key === 'Enter') { ev.preventDefault(); void salvarInicial(); } }} />
          <Button type="button" variant={inicialMudou || e.inicial == null ? 'default' : 'outline'}
            disabled={ocupado || novoInicial == null || (!inicialMudou && e.inicial != null)} onClick={() => void salvarInicial()}>
            Salvar
          </Button>
        </div>
        {inicialTexto != null && inicialTexto.trim() !== '' && novoInicial == null && (
          <p className="text-xs text-destructive">Valor inválido. Ex.: 60.000,00</p>
        )}
      </div>

      {/* Lançar */}
      <form className="space-y-2" onSubmit={ev => void lancarAgora('abater', ev)}>
        <Label htmlFor={`lancar-${tela.id}`}>Lançar</Label>
        <div className="flex gap-2">
          <Input id={`lancar-${tela.id}`} inputMode="decimal" placeholder="Ex.: 5.000,00" value={valor}
            disabled={e.inicial == null} onChange={ev => setValor(ev.target.value)} className="tabular-nums" />
          <Input placeholder="Observação (opcional)" value={nota} maxLength={MAX_NOTA}
            disabled={e.inicial == null} onChange={ev => setNota(ev.target.value)} />
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={ocupado || valorLido == null || e.inicial == null || cheio}>
            {ocupado ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Minus className="h-4 w-4 mr-1.5" />}
            Abater{valorLido != null ? ` ${moedaTv(valorLido)}` : ''}
          </Button>
          <Button type="button" variant="outline" disabled={ocupado || valorLido == null || e.inicial == null || cheio}
            title="Devolve o valor para a contagem (correção)"
            onClick={() => void lancarAgora('somar')}>
            <Plus className="h-4 w-4 mr-1" />Somar
          </Button>
        </div>
        {e.inicial == null && <p className="text-xs text-muted-foreground">Salve o valor de partida para começar a lançar.</p>}
        {valor.trim() !== '' && valorLido == null && <p className="text-xs text-destructive">Valor inválido. Ex.: 5.000,00</p>}
        {cheio && (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Chegou ao limite de {MAX_LANCAMENTOS} lançamentos. Use «Recomeçar» com o valor atual como nova partida.
          </p>
        )}
      </form>

      {/* Os lançamentos, do mais novo ao mais antigo */}
      {e.lancamentos.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-muted-foreground">Lançamentos</div>
          <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
            {[...e.lancamentos].reverse().map(l => (editando?.id === l.id ? (
              <div key={l.id} className="space-y-2 rounded-lg border bg-background p-2">
                <div className="flex gap-2">
                  <select className="h-9 rounded-md border bg-background px-2 text-sm" value={editando.sentido}
                    onChange={ev => setEditando({ ...editando, sentido: ev.target.value as 'abater' | 'somar' })}>
                    <option value="abater">− Abater</option>
                    <option value="somar">+ Somar</option>
                  </select>
                  <Input inputMode="decimal" value={editando.valor} className="tabular-nums"
                    onChange={ev => setEditando({ ...editando, valor: ev.target.value })} />
                </div>
                <Input placeholder="Observação (opcional)" value={editando.nota} maxLength={MAX_NOTA}
                  onChange={ev => setEditando({ ...editando, nota: ev.target.value })} />
                <div className="flex justify-end gap-2">
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditando(null)}>
                    <X className="h-4 w-4 mr-1" />Cancelar
                  </Button>
                  <Button type="button" size="sm" disabled={ocupado || lerValorDigitado(editando.valor) == null}
                    onClick={() => void salvarEdicao()}>
                    <Check className="h-4 w-4 mr-1" />Salvar
                  </Button>
                </div>
              </div>
            ) : (
              <div key={l.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-background">
                <span className={`font-semibold tabular-nums ${l.valor < 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                  {comSinal(l.valor)}
                </span>
                <span className="flex-1 min-w-0 truncate text-muted-foreground">{l.nota}</span>
                <span className="text-xs text-muted-foreground whitespace-nowrap">{quando(l.em)}</span>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={ocupado}
                  onClick={() => editar(l)} aria-label="Editar lançamento">
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" disabled={ocupado}
                  onClick={() => void aplicar(excluirLancamento(l.id))} aria-label="Excluir lançamento">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )))}
          </div>
        </div>
      )}

      {/* Recomeçar */}
      {e.lancamentos.length > 0 && (confirmarRecomeco ? (
        <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-sm">
          <p>
            Apagar os {e.lancamentos.length} lançamentos e voltar a contagem para{' '}
            <b>{moedaTv(inicialMudou ? novoInicial! : e.inicial ?? 0)}</b>?
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmarRecomeco(false)}>Cancelar</Button>
            <Button type="button" size="sm" variant="destructive" disabled={ocupado} onClick={() => void recomecarAgora()}>
              Sim, recomeçar
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConfirmarRecomeco(true)}>
          <RotateCcw className="h-4 w-4 mr-1.5" />Recomeçar a contagem
        </Button>
      ))}
    </div>
  );
}
