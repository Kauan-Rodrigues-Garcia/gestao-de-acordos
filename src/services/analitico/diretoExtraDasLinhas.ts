/**
 * Direto × Extra somado das linhas do analítico do Dashboard (17/12/2026).
 *
 * `buscarDiretoExtraDoMes` lê `analitico_recebimentos` pelo navegador, e a RLS
 * só entrega ao operador as PRÓPRIAS linhas. Em «Minha equipe» e «Meu setor»
 * ele via, ao lado do total da equipe, o direto dele — R$ 23.741,91 contra
 * R$ 691.500,08. As linhas de `fn_analitico_dashboard_mes_json` são as do
 * «Total recebido» e vêm no alcance do Dashboard; com o `tipo_comissao` da
 * 20261217120000, o card soma a partir delas.
 *
 * Só o relatório classifica aqui. A tabulação (`acordos.tipo_vinculo`), que o
 * caminho da tabela usa para a linha antiga sem tipo, também está sob RLS: a
 * linha sem tipo fica em «sem vínculo», que é o honesto.
 */
import type { AnaliticoDashboardLinha } from '@/lib/supabase';
import { classificarComissao } from '@/services/analitico/analiticoComum';
import { linhaNoEscopo, type EscopoAnalitico } from '@/services/analitico/escopoAnalitico';
import type { TotaisDiretoExtra } from '@/services/analitico/diretoExtra.service';

/**
 * `null` quando as linhas não trazem o tipo — a função do banco ainda é a de
 * antes da 20261217120000. O card some: um número errado é pior que nenhum.
 */
export function diretoExtraDasLinhas(
  linhas: readonly AnaliticoDashboardLinha[],
  escopo: EscopoAnalitico,
): TotaisDiretoExtra | null {
  const totais: TotaisDiretoExtra = {
    direto: 0, diretoHO: 0, extra: 0, extraHO: 0, naoTabulado: 0, naoTabuladoHO: 0,
    qtdDireto: 0, qtdExtra: 0, qtdNaoTabulado: 0,
  };
  let temTipo = false;
  for (const l of linhas) {
    // A linha de ajuste é montada no app e não tem a chave: ela não está em
    // `analitico_recebimentos`, e o caminho da tabela também não a conta.
    if (!('tipo_comissao' in l)) continue;
    temTipo = true;
    if (!linhaNoEscopo(l, escopo)) continue;
    const valor = Number(l.total) || 0;
    const ho    = Number(l.total_ho) || 0;
    const qtd   = Number(l.qtd) || 0;
    const tipo = classificarComissao(l.tipo_comissao);
    if (tipo === 'extra') {
      totais.extra += valor; totais.extraHO += ho; totais.qtdExtra += qtd;
    } else if (tipo === 'direto') {
      totais.direto += valor; totais.diretoHO += ho; totais.qtdDireto += qtd;
    } else {
      totais.naoTabulado += valor; totais.naoTabuladoHO += ho; totais.qtdNaoTabulado += qtd;
    }
  }
  // Mês sem linha nenhuma: zero é a resposta certa, não «função antiga».
  return temTipo || linhas.length === 0 ? totais : null;
}
