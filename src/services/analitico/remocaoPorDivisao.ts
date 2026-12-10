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
 * ## Por que a primeira regra não bastou (10/12/2026)
 *
 * A de 07/12 dizia: arquivo com gente de TODAS as divisões é do setor inteiro.
 * Só que até 07/12 a A Vencer recebia na carteira 63, a do 0800 — e o 58 do
 * 0800 é a carteira 63 do mês inteiro. Todo 58 do 0800 trazia alguém da A
 * Vencer, virava «setor inteiro» e apagava o que o Luan tinha importado (cerca
 * de 100 linhas entre 08 e 10/12). E o 58 do Luan (carteira 61) apagava as
 * linhas da A Vencer que entraram pelo arquivo do 0800. A mesma pessoa tem
 * linha nos dois arquivos: separar por pessoa ou por divisão da pessoa não
 * resolve. O que separa é DE QUAL ARQUIVO a linha veio.
 *
 * ## A regra
 *
 * Sem divisão no setor, nada muda: o arquivo responde pelo setor inteiro.
 *
 * Com divisões:
 *
 *   • o arquivo é da divisão que tem MAIS linhas nele (a pessoa de cada
 *     linha). Empate ou nenhuma linha com divisão → nada sai;
 *   • só sai a linha ausente que é dessa divisão nas duas pontas: a PESSOA da
 *     linha é dela, e QUEM IMPORTOU a linha (`importado_por_id`) também. É o
 *     jeito de saber que ela veio de um 58 dessa divisão;
 *   • linha de «Sem divisão», importada por quem não tem divisão (gerência,
 *     robô) ou sem quem importou: fica. O 59 acerta de hora em hora;
 *   • não deu para ler as divisões → nada sai.
 *
 * Errar para o lado de guardar: apagar o que outra divisão importou era o
 * defeito, e o 59 reconcilia de hora em hora.
 *
 * A divisão de uma pessoa é `divisaoDePessoa` (equipe do cadastro, inclusive a
 * do líder > login de recebedor > clone); na linha sem cadastro, a do login de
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
  /** Quem importou a linha do banco. As linhas do arquivo não têm. */
  importado_por_id?: string | null;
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

  // A divisão dona do arquivo: a que tem mais linhas nele.
  const conta = new Map<string, number>();
  for (const l of linhasDoArquivo) {
    const d = info.divisaoDaLinha(l.operador_id, l.operador_usuario);
    if (d && info.divisoes.includes(d)) conta.set(d, (conta.get(d) ?? 0) + 1);
  }
  const ordem = [...conta.entries()].sort((a, b) => b[1] - a[1]);
  if (ordem.length === 0 || (ordem.length > 1 && ordem[0][1] === ordem[1][1])) return NADA_SAI;
  return { tudo: false, divisoes: new Set([ordem[0][0]]), divisaoDaLinha: info.divisaoDaLinha };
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

/**
 * A linha do banco pode sair por ausência neste arquivo? Com divisões, só se
 * a pessoa da linha E quem a importou são da divisão do arquivo.
 */
export function linhaNoAlcance(alcance: AlcanceDaRemocao, linha: LinhaComDono): boolean {
  // `in`, e não `alcance.tudo`: sem strictNullChecks o TS não estreita pelo booleano.
  if (!('divisoes' in alcance)) return true;
  const d = alcance.divisaoDaLinha(linha.operador_id, linha.operador_usuario);
  if (d === null || !alcance.divisoes.has(d)) return false;
  const origem = linha.importado_por_id ? alcance.divisaoDaLinha(linha.importado_por_id, '') : null;
  return origem !== null && alcance.divisoes.has(origem);
}
