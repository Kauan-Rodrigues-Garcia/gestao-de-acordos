/**
 * useExclusaoDeAcordos.ts — seleção e exclusão, iguais nas duas mesas.
 *
 * A seleção atravessa as páginas da mesma lista (marcar 5 na página 1 e 3 na 2
 * exclui os 8, e a janela avisa que há marcados fora da página). Mudou o
 * recorte — mês, aba, filtro, busca —, a seleção zera: até 25/12/2026 ela
 * sobrevivia, e «Excluir» levava acordos que já não estavam na tela.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Acordo } from '@/lib/supabase';
import { alternarSelecaoDoDia } from '@/lib/acordosPorDia';
import { excluirAcordosComCopia } from '@/services/excluirAcordos.service';
import { registrarLog } from '@/services/logs.service';

interface Params {
  acordos: Acordo[];
  /** Regra Cofen fala Código; Nosso produto, NR. */
  isPP: boolean;
  empresaId: string | null | undefined;
  /** Os filtros da lista em texto, SEM a página. */
  recorte: string;
  removeAcordo: (id: string) => void;
  refetch: () => Promise<void>;
}

export function useExclusaoDeAcordos({ acordos, isPP, empresaId, recorte, removeAcordo, refetch }: Params) {
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [excluindoId, setExcluindoId]   = useState<string | null>(null);

  useEffect(() => { setSelecionados([]); }, [recorte]);

  // Quem já passou pela tela: dá nome, no registro, aos marcados em outra página.
  const vistos = useRef(new Map<string, Acordo>());
  useEffect(() => { for (const a of acordos) vistos.current.set(a.id, a); }, [acordos]);

  const rotulo = useCallback(
    (a: Acordo | undefined) => !a ? 'acordo' : isPP ? `Código ${a.instituicao ?? '—'}` : `NR ${a.nr_cliente ?? '—'}`,
    [isPP],
  );

  const daPagina = new Set(acordos.map(a => a.id));
  const paginaToda = acordos.length > 0 && acordos.every(a => selecionados.includes(a.id));

  function toggleSelecionado(id: string) {
    setSelecionados(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  }
  function selecionarTodos() {
    setSelecionados(prev => paginaToda
      ? prev.filter(id => !daPagina.has(id))
      : [...new Set([...prev, ...daPagina])]);
  }
  function alternarDia(idsDoDia: string[]) {
    setSelecionados(prev => alternarSelecaoDoDia(prev, idsDoDia));
  }

  async function excluirUm(a: Acordo) {
    setExcluindoId(a.id);
    try {
      const { falhas } = await excluirAcordosComCopia([a.id]);
      if (falhas.length > 0) {
        toast.error(`${rotulo(a)} não foi excluído. ${falhas[0].motivo}`, { duration: 7000 });
        return;
      }
      setSelecionados(prev => prev.filter(id => id !== a.id));
      removeAcordo(a.id);
      toast.success(`${rotulo(a)} excluído. Fica 3 dias na Lixeira.`);
    } finally {
      setExcluindoId(null);
    }
  }

  async function excluirLote() {
    const ids = [...selecionados];
    if (ids.length === 0) return;
    setExcluindoId('__lote__');
    try {
      const { excluidos, falhas } = await excluirAcordosComCopia(ids);
      excluidos.forEach(removeAcordo);
      // Os que ficaram continuam marcados: a pessoa vê quais são.
      setSelecionados(falhas.map(f => f.id));

      if (excluidos.length > 0) {
        // Cada acordo tem seu log pelo gatilho do banco. O que falta lá é o
        // fato de terem saído juntos, num clique só.
        void registrarLog({
          acao: 'acordo_excluido_em_lote',
          categoria: 'acordo',
          severidade: 'aviso',
          descricao: `Excluiu ${excluidos.length} acordo(s) em uma única ação`,
          empresaId: empresaId ?? null,
          tabela: 'acordos',
          alvoTipo: 'acordo',
          detalhes: {
            quantidade: excluidos.length,
            falhas: falhas.length,
            // Teto de 50: o detalhe de cada um está no log do gatilho.
            acordos: excluidos.slice(0, 50).map(id => {
              const a = vistos.current.get(id);
              return a ? `${rotulo(a)} — ${a.nome_cliente}` : id;
            }),
            truncado: excluidos.length > 50,
          },
        });
        toast.success(excluidos.length === 1
          ? '1 acordo excluído. Fica 3 dias na Lixeira.'
          : `${excluidos.length} acordos excluídos. Ficam 3 dias na Lixeira.`);
        // A página pode ter esvaziado com mais acordos adiante.
        void refetch();
      }
      if (falhas.length > 0) {
        toast.error(
          `${falhas.length === 1 ? '1 acordo não foi excluído' : `${falhas.length} acordos não foram excluídos`}. ${falhas[0].motivo}`,
          { duration: 7000 },
        );
      }
    } finally {
      setExcluindoId(null);
    }
  }

  return {
    selecionados, setSelecionados, excluindoId, paginaToda,
    /** Marcados que não estão na página à vista. */
    foraDaPagina: selecionados.filter(id => !daPagina.has(id)).length,
    toggleSelecionado, selecionarTodos, alternarDia, excluirUm, excluirLote,
  };
}
