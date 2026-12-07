/**
 * remocaoPorDivisao.ts — num setor com divisões, o 58 de uma divisão só limpa
 * a divisão dele.
 *
 * ## O que acontecia (07/12/2026)
 *
 * O 58 da BookPlay é o retrato completo do mês: ao importar, o que não está no
 * arquivo SAI do setor (`sincronizarAusentesDoSetor`). Isso supunha um arquivo
 * por setor. O Receptivo tem duas divisões (0800 e A Vencer), e cada líder
 * importa o 58 da SUA divisão. O 58 do Luan (A Vencer) não tem ninguém do 0800,
 * então a importação dele apagava as linhas do 58 do 0800 — e o 0800, ao
 * importar, apagava as da A Vencer. Voltava na entrada seguinte do 59, mas até
 * lá o dia da outra divisão sumia da tela.
 *
 * ## A regra
 *
 * Sem divisão no setor, nada muda: o arquivo responde pelo setor inteiro.
 *
 * Com divisões, olha-se de quais divisões é a gente que veio no arquivo:
 *
 *   • veio gente de TODAS as divisões → o arquivo é do setor inteiro, e remove
 *     como sempre (inclusive «Sem divisão»);
 *   • veio gente de só algumas → só sai linha de quem é dessas divisões.
 *     Linha de «Sem divisão» fica: não dá para saber de qual arquivo ela é, e
 *     o 59 acerta na entrada seguinte;
 *   • não deu para ler as divisões → nada sai. Errar para o lado de guardar:
 *     o 59 reconcilia de hora em hora, e apagar a outra divisão era o defeito.
 *
 * A divisão de uma linha é a da pessoa (`divisaoDePessoa`: equipe do cadastro
 * > login de recebedor > clone) ou, na linha sem cadastro, a do login de
 * recebedor. Quem decide isso é `carregarDivisoesDaImportacao`; este módulo só
 * aplica, sem banco, para o teste fixar a regra.
 */

/** A divisão (id) de uma linha do analítico, ou `null` = «Sem divisão». */
export type DivisaoDaLinha = (operadorId: string | null | undefined, usuario: string) => string | null;

/** O que se sabe das divisões do setor da importação. */
export type DivisoesDaImportacao =
  | { tipo: 'sem_divisao' }
  | { tipo: 'com_divisao'; divisoes: readonly string[]; divisaoDaLinha: DivisaoDaLinha }
  | { tipo: 'nao_lida' };

export type AlcanceDaRemocao =
  | { tudo: true }
  | { tudo: false; divisoes: ReadonlySet<string>; divisaoDaLinha: DivisaoDaLinha };

interface LinhaComDono {
  operador_id?: string | null;
  operador_usuario: string;
}

const NADA_SAI: AlcanceDaRemocao = { tudo: false, divisoes: new Set(), divisaoDaLinha: () => null };

/** Até onde a remoção dos ausentes deste arquivo pode ir. */
export function alcanceDaRemocao(
  info: DivisoesDaImportacao | undefined,
  linhasDoArquivo: readonly LinhaComDono[],
): AlcanceDaRemocao {
  if (!info || info.tipo === 'sem_divisao') return { tudo: true };
  if (info.tipo === 'nao_lida') return NADA_SAI;
  if (info.divisoes.length === 0) return { tudo: true };

  const doArquivo = new Set<string>();
  for (const l of linhasDoArquivo) {
    const d = info.divisaoDaLinha(l.operador_id, l.operador_usuario);
    if (d) doArquivo.add(d);
  }
  if (info.divisoes.every(d => doArquivo.has(d))) return { tudo: true };
  return { tudo: false, divisoes: doArquivo, divisaoDaLinha: info.divisaoDaLinha };
}

/**
 * As linhas do arquivo com o perfil de cada login, como a importação vai
 * gravar: o vínculo manual do preview vale por cima do automático.
 */
export function donosDasLinhas(
  linhas: readonly { operador_usuario: string }[],
  automatico: Readonly<Record<string, string | null | undefined>>,
  manuais: Readonly<Record<string, string>> = {},
): LinhaComDono[] {
  return linhas.map(l => ({
    operador_usuario: l.operador_usuario,
    operador_id: manuais[l.operador_usuario] ?? automatico[l.operador_usuario] ?? null,
  }));
}

/** A linha do banco pode sair por ausência neste arquivo? */
export function linhaNoAlcance(alcance: AlcanceDaRemocao, linha: LinhaComDono): boolean {
  // `in`, e não `alcance.tudo`: sem strictNullChecks o TS não estreita pelo booleano.
  if (!('divisoes' in alcance)) return true;
  const d = alcance.divisaoDaLinha(linha.operador_id, linha.operador_usuario);
  return d !== null && alcance.divisoes.has(d);
}
