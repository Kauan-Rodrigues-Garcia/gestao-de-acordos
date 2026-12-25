/**
 * gravarNoAcordo.service.ts — update de acordo que confere se gravou.
 *
 * Quando a permissão do banco barra um update, o PostgREST não devolve erro:
 * devolve zero linhas. A tela lia isso como sucesso, e o líder que vê a equipe
 * mas não escreve no acordo dela lia «marcado como Pago» sem nada ter mudado.
 */
import { supabase } from '@/lib/supabase';
import { mensagemErroNr } from '@/services/nr_registros.service';

export const SEM_PERMISSAO_NO_ACORDO =
  'Nada foi gravado: você vê este acordo, mas não tem permissão para alterá-lo.';

/** Grava e devolve `null`, ou a frase do que impediu. */
export async function gravarNoAcordo(id: string, campos: Record<string, unknown>): Promise<string | null> {
  const { data, error } = await supabase
    .from('acordos')
    .update(campos as never)
    .eq('id', id)
    .select('id');
  if (error) return mensagemErroNr(error.message) ?? error.message;
  return data && data.length > 0 ? null : SEM_PERMISSAO_NO_ACORDO;
}
