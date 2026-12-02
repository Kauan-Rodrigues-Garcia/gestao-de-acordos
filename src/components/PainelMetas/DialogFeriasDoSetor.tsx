/**
 * DialogFeriasDoSetor.tsx — as férias do setor no mês (02/12/2026, ticket 21).
 *
 * Em dezembro cada setor para num dia (Marília trabalha até 18/12). Antes, o
 * jeito era pôr cada dia de folga como feriado do setor, um por um. Aqui:
 *
 *   - «Último dia de trabalho» (e, para quem volta de férias no meio do mês,
 *     «Trabalha a partir de»): um clique monta o mês;
 *   - o calendário, para tirar ou pôr um dia solto (clique no dia);
 *   - para a gestão, «Aplicar também a»: os setores marcados ficam com o
 *     MESMO calendário. Resolve todos os setores de uma cidade de uma vez.
 *
 * Grava como exceção do setor (`metas_config_setor_mes`): os dias de segunda a
 * sexta em que o setor não trabalha viram feriados dele. Ver
 * `feriadosPelosDiasTrabalhados` e `feriasDoSetor` em `lib/diasUteisDoSetor.ts`.
 */
import { useEffect, useMemo, useState } from 'react';
import { Loader2, Palmtree } from 'lucide-react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { listarDiasUteis } from '@/lib/diasUteis';
import { cn } from '@/lib/utils';

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export interface SetorParaFerias {
  id: string;
  nome: string;
  cidade: string | null;
}

export interface DialogFeriasDoSetorProps {
  aberto: boolean;
  setorNome: string;
  /** Título no lugar de «Férias do setor …» (a régua geral, de todos os setores). */
  titulo?: string;
  /** 'yyyy-MM' */
  mes: string;
  /** Feriados da configuração geral do mês: o atalho nunca os põe como dia de trabalho. */
  feriadosGerais: readonly string[];
  /** Feriados que valem hoje para o setor (a exceção dele, ou a geral). */
  feriadosDoSetor: readonly string[];
  /** Só para a gestão: os outros setores que podem receber o mesmo calendário. */
  outrosSetores?: readonly SetorParaFerias[];
  /** A cidade do setor em tela, para o atalho «todos de <cidade>». */
  cidadeDoSetor?: string | null;
  /** `trabalha` = os dias de segunda a sexta em que o setor trabalha. */
  onSalvar: (trabalha: string[], tambemPara: string[]) => Promise<boolean>;
  onFechar: () => void;
}

function semanasDoMes(mes: string): (string | null)[][] {
  const [ano, m] = mes.split('-').map(Number);
  const total = new Date(ano, m, 0).getDate();
  const primeiro = new Date(ano, m - 1, 1).getDay();
  const celulas: (string | null)[] = Array.from({ length: primeiro }, (): string | null => null);
  for (let d = 1; d <= total; d++) celulas.push(`${mes}-${String(d).padStart(2, '0')}`);
  while (celulas.length % 7) celulas.push(null);
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7));
  return semanas;
}

const dataBR = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

export function DialogFeriasDoSetor({
  aberto, setorNome, titulo, mes, feriadosGerais, feriadosDoSetor, outrosSetores = [], cidadeDoSetor,
  onSalvar, onFechar,
}: DialogFeriasDoSetorProps) {
  const [ano, m] = mes.split('-').map(Number);
  const semana = useMemo(() => listarDiasUteis(ano, m), [ano, m]);
  const gerais = useMemo(() => new Set(feriadosGerais), [feriadosGerais]);
  const [trabalha, setTrabalha] = useState<Set<string>>(new Set());
  const [desde, setDesde] = useState('');
  const [ate, setAte] = useState('');
  const [tambem, setTambem] = useState<Set<string>>(new Set());
  const [salvando, setSalvando] = useState(false);

  // Cada abertura nasce do que vale hoje para o setor.
  useEffect(() => {
    if (!aberto) return;
    const folga = new Set(feriadosDoSetor);
    setTrabalha(new Set(semana.filter(d => !folga.has(d))));
    setDesde('');
    setAte('');
    setTambem(new Set());
  }, [aberto, feriadosDoSetor, semana]);

  const primeiroDia = `${mes}-01`;
  const ultimoDia = `${mes}-${String(new Date(ano, m, 0).getDate()).padStart(2, '0')}`;
  const semanas = useMemo(() => semanasDoMes(mes), [mes]);

  function aplicarIntervalo() {
    setTrabalha(new Set(semana.filter(d =>
      !gerais.has(d) && (!desde || d >= desde) && (!ate || d <= ate))));
  }

  function alternar(iso: string) {
    setTrabalha(prev => {
      const n = new Set(prev);
      if (n.has(iso)) n.delete(iso); else n.add(iso);
      return n;
    });
  }

  function alternarSetor(id: string) {
    setTambem(prev => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }

  const daCidade = cidadeDoSetor
    ? outrosSetores.filter(s => s.cidade === cidadeDoSetor).map(s => s.id)
    : [];
  const todosDaCidade = daCidade.length > 0 && daCidade.every(id => tambem.has(id));

  // O resumo: até quando trabalha, e quantos dias ficam de folga.
  const ordenados = [...trabalha].sort();
  const ultimo = ordenados[ordenados.length - 1];
  const primeiro = ordenados[0];
  const folgas = semana.filter(d => !trabalha.has(d) && !gerais.has(d));

  async function salvar() {
    setSalvando(true);
    const ok = await onSalvar(ordenados, [...tambem]);
    setSalvando(false);
    if (ok) onFechar();
  }

  const semDia = trabalha.size === 0;

  return (
    <Dialog open={aberto} onOpenChange={o => { if (!o && !salvando) onFechar(); }}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palmtree className="h-4 w-4 text-primary" /> {titulo ?? `Férias do setor ${setorNome}`}
          </DialogTitle>
          <DialogDescription>
            {NOMES_MES[m - 1]} de {ano}. Escolha os dias em que o setor trabalha: a meta diária, a projeção e os quartis passam a contar só eles.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1">
              <Label htmlFor="ferias-ate" className="text-xs text-muted-foreground">Último dia de trabalho</Label>
              <Input id="ferias-ate" type="date" className="h-8 w-[150px] text-xs" value={ate}
                min={desde || primeiroDia} max={ultimoDia} disabled={salvando}
                onChange={e => setAte(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="ferias-desde" className="text-xs text-muted-foreground">Trabalha a partir de (opcional)</Label>
              <Input id="ferias-desde" type="date" className="h-8 w-[150px] text-xs" value={desde}
                min={primeiroDia} max={ate || ultimoDia} disabled={salvando}
                onChange={e => setDesde(e.target.value)} />
            </div>
            <Button type="button" size="sm" variant="outline" className="h-8"
              disabled={salvando || (!desde && !ate)} onClick={aplicarIntervalo}>
              Aplicar
            </Button>
          </div>

          <div>
            <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted-foreground">
              {SEMANA.map((d, i) => <span key={i}>{d}</span>)}
            </div>
            <div className="grid gap-1">
              {semanas.map((linha, i) => (
                <div key={i} className="grid grid-cols-7 gap-1">
                  {linha.map((iso, j) => {
                    if (!iso) return <span key={j} />;
                    const util = semana.includes(iso);
                    const marcado = trabalha.has(iso);
                    const feriado = gerais.has(iso);
                    return (
                      <button key={iso} type="button" disabled={!util || salvando}
                        aria-pressed={util ? marcado : undefined}
                        title={feriado ? 'Feriado da configuração geral' : undefined}
                        aria-label={`Dia ${Number(iso.slice(8))}${util ? (marcado ? ', trabalha' : ', folga') : ', fim de semana'}${feriado ? ', feriado' : ''}`}
                        onClick={() => alternar(iso)}
                        className={cn('h-8 rounded-md text-xs tabular-nums transition-colors',
                          !util && 'cursor-default text-muted-foreground/40',
                          util && marcado && 'bg-primary font-semibold text-primary-foreground',
                          util && !marcado && 'border border-dashed border-border text-muted-foreground hover:bg-accent/40',
                          feriado && 'underline decoration-dotted underline-offset-2')}>
                        {Number(iso.slice(8))}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Preenchido = trabalha; tracejado = folga. Clique no dia para trocar. Sublinhado é feriado da configuração geral.
            </p>
          </div>

          {outrosSetores.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Label className="text-xs text-muted-foreground">Aplicar também a</Label>
                {daCidade.length > 0 && (
                  <Button type="button" size="sm" variant="ghost" className="ml-auto h-6 px-2 text-xs"
                    disabled={salvando}
                    onClick={() => setTambem(prev => {
                      const n = new Set(prev);
                      daCidade.forEach(id => { if (todosDaCidade) n.delete(id); else n.add(id); });
                      return n;
                    })}>
                    {todosDaCidade ? 'Tirar' : 'Marcar'} todos de {cidadeDoSetor}
                  </Button>
                )}
              </div>
              <div className="max-h-40 overflow-y-auto rounded-md border border-border p-2 grid gap-1">
                {outrosSetores.map(s => (
                  <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer select-none">
                    <input type="checkbox" checked={tambem.has(s.id)} disabled={salvando}
                      onChange={() => alternarSetor(s.id)}
                      className="h-3.5 w-3.5 accent-primary cursor-pointer" />
                    <span className="text-foreground">{s.nome}</span>
                    {s.cidade && <span className="text-muted-foreground">· {s.cidade}</span>}
                  </label>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Os setores marcados ficam com este mesmo calendário em {NOMES_MES[m - 1]}.
              </p>
            </div>
          )}

          <p className={cn('rounded-md px-3 py-2 text-xs', semDia ? 'bg-warning/15 text-warning' : 'bg-muted text-muted-foreground')}>
            {semDia
              ? 'Escolha pelo menos um dia de trabalho.'
              : <>
                  <b className="text-foreground">{trabalha.size}</b> dias úteis
                  {primeiro && ultimo && <> (de {dataBR(primeiro)} a {dataBR(ultimo)})</>}
                  {folgas.length > 0 && <>, {folgas.length} {folgas.length === 1 ? 'dia' : 'dias'} de folga/férias</>}.
                  {' '}A meta diária vira a meta ÷ {trabalha.size}.
                </>}
          </p>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button onClick={() => void salvar()} disabled={salvando || semDia} className="gap-1.5">
            {salvando && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
