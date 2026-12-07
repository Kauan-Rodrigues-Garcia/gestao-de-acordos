/**
 * divisoesDaImportacao.ts — de qual divisão é cada linha do 58, para a remoção
 * dos ausentes não passar da divisão de quem importou (ver
 * `services/analitico/remocaoPorDivisao.ts`).
 *
 * Mesma composição da trava de divisão (`resolverDivisaoTravada`): divisões e
 * recebedores de `buscarDivisoesDaEmpresa`, vínculos de `equipe_membros`, e
 * `divisaoDePessoa` decide — uma divisão por pessoa.
 */
import { buscarEquipeMembros } from '@/services/equipes/equipeMembros';
import { buscarDivisoesDaEmpresa } from '@/services/setores/divisoes.service';
import { divisaoDePessoa, divisoesDoSetor, normalizarUsuario } from '@/services/setores/divisoes';
import { fontesDosVinculos } from '@/services/setores/divisaoTravada';
import type { DivisaoDoSetor } from '@/services/setores/divisoes';
import type { VinculoDeEquipe } from '@/services/equipes/equipeMembros';
import type { DivisaoDaLinha, DivisoesDaImportacao } from '@/services/analitico/remocaoPorDivisao';

/** Pura: monta a divisão de cada linha a partir do que foi lido. */
export function montarDivisaoDaLinha(
  doSetor: readonly DivisaoDoSetor[],
  vinculos: readonly VinculoDeEquipe[],
  perfilPorUsuario: Readonly<Record<string, string>>,
): DivisaoDaLinha {
  const porPessoa = divisaoDePessoa(doSetor, fontesDosVinculos(vinculos), perfilPorUsuario);
  const porLogin = new Map<string, string>();
  for (const d of [...doSetor].sort((a, b) => a.ordem - b.ordem)) {
    for (const u of d.recebedores) {
      const k = normalizarUsuario(u);
      if (!porLogin.has(k)) porLogin.set(k, d.id);
    }
  }
  return (operadorId, usuario) =>
    (operadorId ? porPessoa.get(operadorId) : undefined)
    ?? porLogin.get(normalizarUsuario(usuario))
    ?? null;
}

/** Lê as divisões do setor. Falha vira `nao_lida` — e aí nada é removido. */
export async function carregarDivisoesDaImportacao(
  empresaId: string, setorId: string,
): Promise<DivisoesDaImportacao> {
  try {
    const dados = await buscarDivisoesDaEmpresa(empresaId);
    if (!dados.disponivel) return { tipo: 'nao_lida' };
    const doSetor = divisoesDoSetor(dados.divisoes, setorId);
    if (doSetor.length === 0) return { tipo: 'sem_divisao' };
    const vinculos = await buscarEquipeMembros({ empresaId });
    return {
      tipo: 'com_divisao',
      divisoes: doSetor.map(d => d.id),
      divisaoDaLinha: montarDivisaoDaLinha(doSetor, vinculos, dados.perfilPorUsuario),
    };
  } catch {
    return { tipo: 'nao_lida' };
  }
}
