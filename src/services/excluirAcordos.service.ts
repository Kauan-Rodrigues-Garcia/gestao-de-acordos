/**
 * excluirAcordos.service.ts — a exclusão de acordo, uma só para as duas mesas.
 *
 * Copiar para a Lixeira e apagar acontecem juntos no banco
 * (`fn_acordos_excluir`, migration 20261225100000): sem cópia, não exclui; sem
 * permissão, não sobra item fantasma na Lixeira. Eram dois pedidos soltos da
 * tela, e o segundo rodava mesmo quando o primeiro falhava.
 *
 * O registro do NR é cuidado pelos gatilhos do banco. A tela não mexe nele.
 */
import { rpcSemTipo } from '@/lib/supabaseSemTipo';

export interface ResultadoExclusao {
  excluidos: string[];
  /** Os que ficaram, com o motivo já em português. */
  falhas: { id: string; motivo: string }[];
}

interface LinhaExclusao { acordo_id: string; excluido: boolean; erro: string | null }

/** Acordos por ida ao banco. Cada um leva seus gatilhos (par, log, histórico). */
const POR_VEZ = 25;

/** Traduz a recusa do banco para a frase da tela. */
export function mensagemExcluirAcordo(bruta: string | null | undefined): string {
  const txt = String(bruta ?? '');
  if (/ACORDO_SEM_ALCANCE/.test(txt)) return 'Você vê este acordo, mas não tem permissão para excluí-lo.';
  if (/ACORDO_NAO_ENCONTRADO/.test(txt)) return 'Este acordo já não está na lista. Atualize a página.';
  if (/SEM_SESSAO/.test(txt)) return 'Sua sessão acabou. Entre de novo.';
  return txt || 'Não foi possível excluir.';
}

export async function excluirAcordosComCopia(ids: readonly string[]): Promise<ResultadoExclusao> {
  const unicos = [...new Set(ids)];
  const r: ResultadoExclusao = { excluidos: [], falhas: [] };

  for (let i = 0; i < unicos.length; i += POR_VEZ) {
    const lote = unicos.slice(i, i + POR_VEZ);
    const { data, error } = await rpcSemTipo<LinhaExclusao[]>('fn_acordos_excluir', { p_ids: lote });
    if (error) {
      // O lote inteiro voltou atrás no banco: nada foi copiado nem apagado.
      console.warn('[excluirAcordos] fn_acordos_excluir:', error.message);
      const motivo = mensagemExcluirAcordo(error.message);
      r.falhas.push(...lote.map(id => ({ id, motivo })));
      continue;
    }
    const porId = new Map((data ?? []).map(l => [l.acordo_id, l]));
    for (const id of lote) {
      const linha = porId.get(id);
      if (linha?.excluido) r.excluidos.push(id);
      else r.falhas.push({ id, motivo: mensagemExcluirAcordo(linha?.erro) });
    }
  }
  return r;
}
