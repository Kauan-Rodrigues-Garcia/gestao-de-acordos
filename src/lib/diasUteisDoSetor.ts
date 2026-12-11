/**
 * diasUteisDoSetor.ts — qual régua de dia útil vale para um setor.
 *
 * O mês tem uma configuração GERAL (`metas_config_mes`: feriados e
 * `contar_dia_atual`) e, para o setor que trabalha diferente, uma EXCEÇÃO
 * (`metas_config_setor_mes`, 21/10/2026). A exceção é a lista inteira do
 * setor, não uma diferença: quando existe, ela manda sozinha; quando não, o
 * setor segue a geral.
 *
 * Os quartis não entram aqui: continuam sendo da empresa.
 *
 * Toda tela que conta dia útil de alguém pergunta aqui, com o setor desse
 * alguém. Escolher a régua em cada tela, cada uma do seu jeito, é o caminho
 * para o Dashboard e os Quartis darem projeções diferentes à mesma pessoa.
 *
 * ## Dias úteis da pessoa (09/11/2026)
 *
 * Quem começa no meio do mês (ou sai, ou volta) tem a meta proporcional
 * marcada na aba Metas, e ali pode trocar os dias do setor pelos DELA
 * (`metas_dias_uteis_pessoa`, migration 20261109170000). A lista é a dos dias
 * que a pessoa trabalha: os dias de segunda a sexta fora dela viram feriado
 * dela. Toda conta que já lia `feriados` passa a contar certo sem mudar.
 * Passe o `perfilId` para a régua ser a da pessoa.
 *
 * Feriado do setor continua fora mesmo que esteja na lista: a lista pode ter
 * sido gravada antes de o feriado entrar (dez/2026: quatro listas com o 08/12
 * gravadas antes de a geral pôr o feriado). A única folga do setor que a
 * pessoa pode trabalhar são as FÉRIAS do fim do mês (`diasDeFeriasDoSetor`,
 * 11/12/2026): em dezembro o setor para depois do dia 18 e tem gente que
 * trabalha até o 31.
 */
import { listarDiasUteis } from '@/lib/diasUteis';
import { feriadosNacionais } from '@/lib/feriadosNacionais';

/** O que o setor pode trocar: só o que decide o dia útil. */
export interface DiasUteisSetor {
  feriados: string[];
  contar_dia_atual: boolean;
}

/** setor_id → exceção do mês. Setor ausente segue a geral. */
export type DiasUteisPorSetor = Record<string, DiasUteisSetor>;

/** Os dias que UMA pessoa trabalha no mês (`mes` = 'yyyy-MM'), em ISO. */
export interface DiasUteisPessoa {
  mes: string;
  dias: string[];
}

/** perfil_id → dias da pessoa no mês. Pessoa ausente segue o setor. */
export type DiasUteisPorPessoa = Record<string, DiasUteisPessoa>;

/** A régua já escolhida, pronta para `diasUteisDoMes`/`diasUteisDecorridos`. */
export interface ReguaDiasUteis {
  feriados: string[];
  contarDiaAtual: boolean;
  /** true = veio da exceção do setor; false = da configuração geral. */
  doSetor: boolean;
  /** true = a pessoa tem dias úteis próprios no mês (já aplicados em `feriados`). */
  daPessoa: boolean;
}

/** O formato que `getMetasConfig` devolve — só as partes que a régua lê. */
export interface FonteDiasUteis {
  data: { feriados?: string[] | null; contar_dia_atual?: boolean | null } | null;
  porSetor?: DiasUteisPorSetor | null;
  porPessoa?: DiasUteisPorPessoa | null;
}

/**
 * A config do mês com os dias úteis do setor no lugar dos gerais.
 *
 * Para quem recebe a config INTEIRA (feriados + quartis) e faz a conta lá
 * dentro: os quartis seguem os da empresa, só feriados e `contar_dia_atual`
 * trocam. Sem config geral devolve `null`, como antes — sem ela não há
 * quartil para medir.
 */
export function configComDiasDoSetor<T extends { feriados: string[]; contar_dia_atual?: boolean | null }>(
  config: T | null,
  porSetor: DiasUteisPorSetor | null | undefined,
  setorId: string | null | undefined,
): T | null {
  if (!config) return null;
  const excecao = setorId ? porSetor?.[setorId] : undefined;
  if (!excecao) return config;
  return { ...config, feriados: excecao.feriados, contar_dia_atual: excecao.contar_dia_atual };
}

/**
 * A régua de alguém: a do setor e, quando `perfilId` tem dias próprios no
 * mês, a do setor com os dias em que a pessoa não trabalha tirados.
 */
export function diasUteisDoSetor(
  fonte: FonteDiasUteis | null | undefined,
  setorId: string | null | undefined,
  perfilId?: string | null,
): ReguaDiasUteis {
  const excecao = setorId ? fonte?.porSetor?.[setorId] : undefined;
  const base: ReguaDiasUteis = excecao
    ? {
      feriados: excecao.feriados ?? [],
      contarDiaAtual: excecao.contar_dia_atual === true,
      doSetor: true,
      daPessoa: false,
    }
    : {
      feriados: fonte?.data?.feriados ?? [],
      contarDiaAtual: fonte?.data?.contar_dia_atual === true,
      doSetor: false,
      daPessoa: false,
    };
  const pessoal = perfilId ? fonte?.porPessoa?.[perfilId] : undefined;
  return pessoal ? reguaComDiasDaPessoa(base, pessoal) : base;
}

/**
 * A régua do setor com os dias da pessoa: os dias de segunda a sexta do mês
 * que não estão na lista dela viram feriado. Feriado do setor continua fora
 * mesmo que esteja na lista; só os dias de FÉRIAS do setor que estão na lista
 * voltam a contar para ela.
 */
export function reguaComDiasDaPessoa(base: ReguaDiasUteis, pessoal: DiasUteisPessoa): ReguaDiasUteis {
  const [ano, mes] = pessoal.mes.split('-').map(Number);
  if (!ano || !mes) return base;
  const trabalha = new Set(pessoal.dias);
  const fora = listarDiasUteis(ano, mes).filter(d => !trabalha.has(d));
  const trabalhaNasFerias = new Set(
    diasDeFeriasDoSetor(pessoal.mes, base.feriados).filter(d => trabalha.has(d)),
  );
  return {
    ...base,
    feriados: [...new Set([...base.feriados.filter(d => !trabalhaNasFerias.has(d)), ...fora])].sort(),
    daPessoa: true,
  };
}

/**
 * Os dias que a pessoa trabalha, pela régua do setor: os úteis do setor a
 * partir de `desde` e até `ate` (inclusive; vazio = sem limite).
 */
export function diasDoSetorNoIntervalo(
  mes: string, feriadosDoSetor: readonly string[], desde?: string | null, ate?: string | null,
): string[] {
  const [ano, m] = mes.split('-').map(Number);
  return listarDiasUteis(ano, m, [...feriadosDoSetor])
    .filter(d => (!desde || d >= desde) && (!ate || d <= ate));
}

/**
 * Os dias de segunda a sexta em que o setor está de FÉRIAS no fim do mês
 * (`feriasDoMes`), tirando os feriados nacionais. São os dias em que o setor
 * para mas alguém pode continuar trabalhando — em dez/2026, de 21/12 em
 * diante, menos o Natal. Feriado solto do setor não entra: é feriado.
 */
export function diasDeFeriasDoSetor(mes: string, feriadosDoSetor: readonly string[]): string[] {
  const [ano, m] = mes.split('-').map(Number);
  if (!ano || !m) return [];
  const ferias = feriasDoMes(ano, m, feriadosDoSetor.filter(d => d.startsWith(mes)));
  if (!ferias) return [];
  const nacionais = new Set(feriadosNacionais(ano).map(f => f.dia));
  const folga = new Set(feriadosDoSetor);
  return listarDiasUteis(ano, m)
    .filter(d => d >= ferias.feriasDesde && folga.has(d) && !nacionais.has(d));
}

/**
 * O atalho «começou em» / «até» da tela: os dias úteis do setor no intervalo
 * e, quando o «até» foi escrito, também os dias de férias do setor até ele —
 * quem diz «até 31/12» trabalha até 31/12, mesmo com o setor parado. Sem
 * «até», a pessoa acompanha o setor até o fim do mês.
 */
export function diasDaPessoaNoIntervalo(
  mes: string, feriadosDoSetor: readonly string[], desde?: string | null, ate?: string | null,
): string[] {
  const doSetor = diasDoSetorNoIntervalo(mes, feriadosDoSetor, desde, ate);
  if (!ate) return doSetor;
  const ferias = diasDeFeriasDoSetor(mes, feriadosDoSetor)
    .filter(d => (!desde || d >= desde) && d <= ate);
  return [...new Set([...doSetor, ...ferias])].sort();
}

/**
 * Férias do setor (02/12/2026, ticket 21).
 *
 * Em dezembro os setores param antes do fim do mês (Marília trabalha até
 * 18/12). Não há tabela nova: os dias de férias entram na exceção do setor
 * como feriados dele, e toda régua que já lia `feriados` conta certo.
 *
 * O que esta função faz é LER a exceção de volta como férias, para a tela
 * dizer «trabalha até 18/12» em vez de listar oito feriados: é o bloco de dias
 * de segunda a sexta no fim do mês em que o setor não trabalha, desde que
 * pelo menos um deles não seja feriado de todo mundo (um 31/12 da geral
 * sozinho não é férias de ninguém).
 */
export interface FeriasDoSetor {
  /** Último dia de segunda a sexta em que o setor trabalha. `null` = não trabalha no mês. */
  trabalhaAte: string | null;
  /** Primeiro dia de folga do bloco do fim do mês. */
  feriasDesde: string;
  /** Quantos dias de segunda a sexta ficam de fora no bloco. */
  dias: number;
}

export function feriasDoSetor(
  ano: number, mes: number, feriadosDoSetor: readonly string[], feriadosGerais: readonly string[],
): FeriasDoSetor | null {
  const semana = listarDiasUteis(ano, mes);
  const folga = new Set(feriadosDoSetor);
  const gerais = new Set(feriadosGerais);
  let i = semana.length;
  while (i > 0 && folga.has(semana[i - 1])) i--;
  const bloco = semana.slice(i);
  if (bloco.length === 0 || bloco.every(d => gerais.has(d))) return null;
  return { trabalhaAte: i > 0 ? semana[i - 1] : null, feriasDesde: bloco[0], dias: bloco.length };
}

/**
 * As férias de qualquer régua do mês — a geral ou a do setor (02/12/2026).
 *
 * Em dez/2026 a empresa inteira para depois do dia 18, e quem fica trabalhando
 * é gente de todo setor: não há setor de férias, há MÊS de férias. Por isso o
 * fim do mês vai na configuração geral, e a exceção do setor vira o que sempre
 * foi — o setor que trabalha diferente.
 *
 * Mesma leitura de `feriasDoSetor`, mas medida contra os feriados NACIONAIS, e
 * não contra a geral: senão as férias da geral, que são de todo mundo, nunca
 * apareceriam. E pede pelo menos `MINIMO_DIAS_DE_FERIAS` dias fora dos
 * nacionais, para um feriado municipal no último dia do mês não virar férias.
 */
export const MINIMO_DIAS_DE_FERIAS = 3;

export function feriasDoMes(
  ano: number, mes: number, feriados: readonly string[],
): FeriasDoSetor | null {
  const nacionais = new Set(feriadosNacionais(ano).map(f => f.dia));
  const ferias = feriasDoSetor(ano, mes, feriados, [...nacionais]);
  if (!ferias) return null;
  const semana = listarDiasUteis(ano, mes);
  const proprios = semana.filter(d => d >= ferias.feriasDesde && !nacionais.has(d)).length;
  // `dias` aqui são os dias úteis perdidos: o Natal já não era dia útil.
  return proprios >= MINIMO_DIAS_DE_FERIAS ? { ...ferias, dias: proprios } : null;
}

/**
 * Os feriados de um setor a partir dos dias em que ele TRABALHA: todo dia de
 * segunda a sexta do mês fora da lista. É a gravação do diálogo de férias.
 */
export function feriadosPelosDiasTrabalhados(mes: string, trabalha: readonly string[]): string[] {
  const [ano, m] = mes.split('-').map(Number);
  const dias = new Set(trabalha);
  return listarDiasUteis(ano, m).filter(d => !dias.has(d));
}
