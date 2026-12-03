/**
 * tipos.ts — o formato do Modo TV 2, igual ao que o banco guarda e devolve.
 *
 * O painel mora em `tv_paineis` (migration 20261027170000). As telas são um
 * jsonb livre: o banco só limita o tamanho, e quem decide o formato é
 * `templates.ts`. Por isso todo leitor daqui é defensivo — um campo que falta
 * vira o padrão do template, nunca um erro na parede.
 */

export type TemaId = 'noite' | 'grafite' | 'oceano' | 'floresta' | 'vinho' | 'claro';
export type Unidade = 'ho' | 'bruto';

export type TemplateId =
  | 'contagem' | 'regressiva' | 'barra' | 'anel' | 'hoje' | 'ritmo' | 'projecao' | 'placar' | 'grafico'
  | 'podio' | 'lista' | 'equipes' | 'destaque' | 'quitacao' | 'desafio_cobranca'
  | 'imagem' | 'video' | 'recado' | 'livre';

/** Uma tela do rodízio. `opcoes` é o que o líder ajustou; o resto é padrão. */
export interface TelaDoPainel {
  id: string;
  template: TemplateId;
  opcoes: Record<string, unknown>;
  /** Tempo desta tela, em segundos. Nulo = o padrão do painel. */
  segundos?: number | null;
  /**
   * Fora do rodízio (30/10/2026): só vai para a TV quando o líder põe no ar
   * (`tela_fixa`), e fica até alguém tirar. Ausente = no rodízio.
   */
  sob_demanda?: boolean;
}

export interface Painel {
  id: string;
  nome: string;
  tema: TemaId;
  unidade: Unidade;
  segundos_por_tela: number;
  telas: TelaDoPainel[];
  /** Id da tela em que a TV está parada. Nulo = rodízio. */
  tela_fixa: string | null;
  setor_id?: string;
  equipe_id?: string | null;
  atualizado_em?: string;
}

export interface PessoaRanking {
  id: string;
  nome: string;
  foto: string | null;
  valor: number;
  valor_ho: number;
  /**
   * A meta individual do mês, em bruto; 0 = sem meta (20261106120000). Falta
   * no pacote de antes — e aí a projeção por pessoa avisa em vez de mentir.
   */
  meta?: number;
}

/**
 * O 1º de um dia (ou do mês) no setor ou numa equipe (20261029230000).
 * `escopo` = 'setor' ou o id da equipe; `dia` = 'YYYY-MM-DD' ou 'mes'.
 */
export interface DestaqueTv {
  escopo: string;
  dia: string;
  id: string;
  nome: string;
  foto: string | null;
  valor: number;
  valor_ho: number;
  pagamentos: number;
}

/** Uma equipe do setor, com o total do mês (`fn_recebido_por_equipe`) e a meta dela. */
export interface EquipeNoRanking {
  id: string;
  nome: string;
  valor: number;
  valor_ho: number;
  meta: number;
}

/**
 * O Ranking de quitação do setor no mês: a mesma conta da aba do Analítico
 * (`fn_ranking_quitacao_calcular`, 20261111150500). Quem lê é
 * `normalizarRanking` (services/rankingQuitacao/ranking.ts), o mesmo leitor da
 * aba; os campos opcionais faltam no pacote de antes da migration.
 */
export type QuitacaoTv =
  | { habilitado: false }
  | {
      habilitado: true;
      premios: number[];
      participantes: number;
      importado_em: string | null;
      /** Só no pacote antigo (antes de 20261111150500). */
      posicoes?: { posicao: number; id: string; nome: string; foto: string | null; quitacoes: number; valor: number }[];
      criterio?: 'valor' | 'quantidade';
      disputa?: 'setor' | 'equipe';
      minimo_quitacoes?: number;
      premios_texto?: string[];
      disputas?: unknown[];
      equipes?: unknown[];
      categorias?: unknown[];
    };

/** O pacote de `fn_tv_numeros_calcular`. */
export interface NumerosTv {
  alvo_nome: string;
  alvo_tipo: 'setor' | 'equipe';
  regra: 'nosso_produto' | 'cofen';
  ho_percentual: unknown;
  mes: string;
  hoje: string;
  meta: number;
  recebido: number;
  recebido_ho: number;
  recebido_hoje: number;
  recebido_hoje_ho: number;
  pagamentos: number;
  dias_uteis: number;
  dias_decorridos: number;
  ranking: PessoaRanking[];
  /** Dinheiro de cada dia com movimento (20261027200000). Formato do mês, não o total. */
  serie?: { dia: string; valor: number; valor_ho: number }[];
  /** A cena «Destaque» (20261029230000). Faltam no cache antigo. */
  destaques?: DestaqueTv[];
  /**
   * Cada pessoa dia a dia, para o destaque de um período (20261116120000).
   * `dias`: 'YYYY-MM-DD' → [valor, valor_ho, pagamentos]. Falta no cache antigo.
   */
  destaques_dias?: { escopo: string; id: string; nome: string; foto: string | null; dias: Record<string, [number, number, number]> }[];
  equipes?: { id: string; nome: string }[];
  equipe_id?: string | null;
  setor_nome?: string;
  /** As cenas de ranking por equipe (20261030170000). Faltam no cache antigo. */
  equipes_ranking?: EquipeNoRanking[];
  ranking_por_equipe?: { equipe_id: string; pessoas: PessoaRanking[] }[];
  /** A cena «Ranking de quitação» (20261030170000). */
  quitacao?: QuitacaoTv;
  /**
   * De onde veio o total do setor (20261030230000): a conciliação no setor
   * Cofen, o Analítico no resto — e no Cofen com mais de um setor, quando a
   * conciliação não diz de qual é cada pagamento. Falta no cache antigo.
   */
  fonte_setor?: 'conciliacao' | 'analitico';
  /**
   * As faixas da aba Metas (`metas_config_mes.quartis`, 20261203160000), para a
   * cena «Projeção». `null`/ausente: o padrão do sistema (QUARTIS_PADRAO).
   */
  quartis?: { quartil: number; min_pct: number }[] | null;
  calculado_em: string;
  /** Hora do banco na resposta da prévia (20261027190000). */
  agora?: string;
}

/** A resposta de `fn_tv_ver`. */
export type RespostaTv =
  | { estado: 'desconhecida' | 'expirada' }
  | { estado: 'aguardando'; codigo: string; expira_em: string }
  | { estado: 'conectada'; painel: Painel; numeros: NumerosTv | null; agora?: string };

/** A resposta de `fn_tv_versao`, a pergunta curta. */
export type VersaoTv =
  | { estado: 'desconhecida' | 'aguardando' }
  | { estado: 'conectada'; versao: string; agora?: string };

export interface AlvoTv {
  setor_id: string;
  setor_nome: string;
  equipe_id: string | null;
  equipe_nome: string | null;
  regra: string;
}

export interface ConexaoTv {
  id: string;
  painel_id: string;
  nome: string | null;
  conectada_em: string | null;
  ultimo_sinal: string | null;
  saiu_em: string | null;
  versao_exibida: string | null;
}
