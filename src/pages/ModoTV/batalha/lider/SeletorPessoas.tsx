/**
 * SeletorPessoas.tsx — quem participa da batalha: gente de qualquer setor e das
 * duas empresas (exceção só deste jogo). Filtra por setor, cargo, nome e online,
 * e o «marcar» vale para o que está filtrado.
 */
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PERFIL_LABELS } from '@/lib/index';
import { useOnlineUsers } from '@/providers/PresenceProvider';
import { semAcento } from '../regras';
import type { CandidatoBatalha } from '../tipos';

const CAIXA = 'h-9 rounded-md border bg-background px-2 text-sm';

export function SeletorPessoas({ candidatos, escolhidos, aoMudar }: {
  candidatos: CandidatoBatalha[]; escolhidos: Set<string>; aoMudar: (s: Set<string>) => void;
}) {
  const [busca, setBusca] = useState('');
  const [setor, setSetor] = useState('');
  const [cargo, setCargo] = useState('');
  const [soOnline, setSoOnline] = useState(false);
  const { onlineIdsGlobal } = useOnlineUsers();

  const setores = useMemo(() => [...new Set(candidatos.flatMap(c => c.setores))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [candidatos]);
  const cargos = useMemo(() => [...new Set(candidatos.map(c => c.cargo))].sort(), [candidatos]);
  const visiveis = useMemo(() => {
    const t = semAcento(busca.trim());
    return candidatos.filter(c => (!t || semAcento(c.nome).includes(t)) && (!setor || c.setores.includes(setor))
      && (!cargo || c.cargo === cargo) && (!soOnline || onlineIdsGlobal.has(c.id)));
  }, [candidatos, busca, setor, cargo, soOnline, onlineIdsGlobal]);

  const alternar = (ids: string[], ligar: boolean) => {
    const n = new Set(escolhidos);
    for (const id of ids) { if (ligar) n.add(id); else n.delete(id); }
    aoMudar(n);
  };
  const todosMarcados = visiveis.length > 0 && visiveis.every(c => escolhidos.has(c.id));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-44 flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="h-9 pl-8" placeholder="Buscar pelo nome" aria-label="Buscar pelo nome" value={busca} onChange={e => setBusca(e.target.value)} />
        </div>
        <select className={CAIXA} aria-label="Setor" value={setor} onChange={e => setSetor(e.target.value)}>
          <option value="">Todos os setores</option>
          {setores.map(s => <option key={s}>{s}</option>)}
        </select>
        <select className={CAIXA} aria-label="Cargo" value={cargo} onChange={e => setCargo(e.target.value)}>
          <option value="">Todos os cargos</option>
          {cargos.map(c => <option key={c} value={c}>{PERFIL_LABELS[c] ?? c}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="mr-auto flex cursor-pointer items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={soOnline} onChange={e => setSoOnline(e.target.checked)} />Só quem está online
        </label>
        <Button type="button" size="sm" variant="outline" disabled={!visiveis.length} onClick={() => alternar(visiveis.map(c => c.id), !todosMarcados)}>
          {todosMarcados ? 'Desmarcar' : 'Marcar'} {visiveis.length === candidatos.length ? 'todos' : `estes ${visiveis.length}`}
        </Button>
        {escolhidos.size > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => aoMudar(new Set())}>Limpar</Button>}
      </div>
      <div className="max-h-80 divide-y overflow-y-auto rounded-xl border">
        {visiveis.map(c => (
          <label key={c.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-accent">
            <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={escolhidos.has(c.id)} onChange={e => alternar([c.id], e.target.checked)} />
            <span className={`h-2 w-2 shrink-0 rounded-full ${onlineIdsGlobal.has(c.id) ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`} title={onlineIdsGlobal.has(c.id) ? 'Online agora' : 'Fora do sistema'} />
            <span className="min-w-0 flex-1">{c.nome}</span>
            <span className="text-right text-xs text-muted-foreground">
              {[c.setores.join(', '), c.equipe, PERFIL_LABELS[c.cargo] ?? c.cargo].filter(Boolean).join(' · ')}
            </span>
          </label>
        ))}
        {!visiveis.length && <p className="p-4 text-sm text-muted-foreground">Ninguém com esse filtro.</p>}
      </div>
    </div>
  );
}
