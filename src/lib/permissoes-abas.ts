/**
 * permissoes-abas.ts — a arquitetura visível do painel de permissões.
 *
 * O catálogo continua guardando as chaves estáveis que o app e o banco usam,
 * mas o administrador não precisa conhecer os grupos históricos onde elas
 * nasceram. A pergunta da tela é sempre:
 *
 *     módulo → alcance → abas internas → ações
 *
 * Esta é a única lista de módulos do painel. Acrescentar uma aba ao menu sem
 * registrá-la aqui quebra o teste de contrato, em vez de criar mais um toggle
 * perdido em “Abas e telas”.
 */
import {
  ABAS_COM_ESCOPO, chaveEscopo, type AbaEscopada,
} from './permissoes-escopo';
import type { PermissaoMeta, GrupoPermissao, TenantSlug } from './permissoes-catalogo';

export type ModuloPermissaoId =
  | 'dashboard'
  | 'dashboard_adm'
  | 'solicitacoes_whatsapp'
  | 'tickets'
  | 'calendario'
  | 'cantina'
  | 'cantina_painel'
  | 'rh'
  | 'quadro_pessoal'
  | 'acordos'
  | 'pix'
  | 'jornada_acesso'
  | 'jornada_retencao'
  | 'ouvidoria'
  | 'painel_lider'
  | 'painel_diretoria'
  | 'usuarios'
  | 'configuracoes'
  | 'lixeira'
  | 'analitico'
  | 'campanha_facil'
  | 'campanhas_whatsapp'
  | 'importar_excel'
  | 'chat'
  | 'controle_numeros'
  | 'meus_chips'
  | 'fechamento'
  | 'banco_horas'
  | 'vendas'
  | 'indicacoes'
  | 'acompanhamento'
  | 'desafios';

interface DefinicaoModulo {
  id: ModuloPermissaoId;
  rotulo: string;
  descricao: string;
  interruptor: string;
  escopo?: AbaEscopada;
  grupos?: readonly GrupoPermissao[];
  /** Grupos técnicos que mudam de card conforme a tela real de cada empresa. */
  gruposPorTenant?: Partial<Record<TenantSlug, readonly GrupoPermissao[]>>;
  chaves?: readonly string[];
  tenants?: readonly TenantSlug[];
  /**
   * Só monta o card se o interruptor ainda não foi usado por um card anterior.
   *
   * Existe para os Desafios: na cobrança a chave `analitico_sub_desafios` mora
   * no card Analítico; no Comercial, que não tem Analítico, ela vira um card
   * próprio — sem isto ela apareceria duas vezes na cobrança.
   */
  soSeInterruptorLivre?: boolean;
}

/**
 * Ordem igual à navegação. Pix e Chat não são itens comuns do menu, mas têm
 * escopo próprio e por isso permanecem como módulos independentes e claros.
 */
export const MODULOS_PERMISSAO: readonly DefinicaoModulo[] = [
  {
    id: 'dashboard', rotulo: 'Dashboard', interruptor: 'ver_dashboard', escopo: 'dashboard',
    descricao: 'Tela inicial e os dados exibidos nela.', grupos: ['Dashboard'],
    // Na PaguePlay, cadastrar e administrar acordos acontece dentro do próprio
    // Dashboard. As chaves continuam estáveis; só aparecem no card da tela em
    // que a pessoa realmente executa essas ações.
    gruposPorTenant: { pagueplay: ['Acordos'] },
  },
  /*
   * As abas do Comercial (02/10/2026). Até aqui nenhuma delas tinha card, e as
   * ~40 chaves do grupo «Vendas» caíam em `avulsos` — que a tela não desenha.
   * O administrador do Comercial não tinha como ligar «definir a meta»,
   * «cadastrar por outro» ou o alcance de nenhuma aba. As chaves só existem no
   * Comercial: nas empresas da cobrança estes cards não aparecem.
   */
  {
    id: 'vendas', rotulo: 'Vendas', interruptor: 'ver_vendas', escopo: 'vendas',
    descricao: 'Lançar, conferir e excluir vendas, e a lixeira delas.',
    chaves: [
      'criar_vendas', 'editar_vendas', 'confirmar_vendas',
      'excluir_vendas', 'excluir_vendas_na_meta',
      'ver_lixeira_vendas', 'restaurar_vendas',
    ],
  },
  {
    id: 'indicacoes', rotulo: 'Indicações', interruptor: 'ver_indicacoes', escopo: 'indicacoes',
    descricao: 'Cadastrar, corrigir e lançar indicações em nome de outra pessoa ou de um agente de IA.',
    chaves: ['criar_indicacoes', 'editar_indicacoes', 'excluir_indicacoes'],
  },
  {
    id: 'acompanhamento', rotulo: 'Acompanhamento', interruptor: 'ver_acompanhamento',
    escopo: 'acompanhamento',
    descricao: 'Feedbacks e ausências de cada pessoa.',
    chaves: [
      'ver_feedbacks', 'registrar_feedbacks', 'excluir_feedbacks',
      'registrar_ausencias', 'excluir_ausencias',
    ],
  },
  {
    /*
     * O painel do Núcleo, separado do Dashboard da cobrança (11/09/2026). Sem
     * `escopo`: o que ele mostra é recortado pela RLS do Controle de Números, e
     * não por níveis de alcance.
     */
    id: 'dashboard_adm', rotulo: 'Dashboard – ADM', interruptor: 'ver_dashboard_adm',
    descricao:
      'O painel do Núcleo de Inteligência e Gestão: indicadores, evolução e '
      + 'aparelhos do Controle de Números.',
    grupos: ['Dashboard ADM'], tenants: ['bookplay'],
  },
  {
    id: 'solicitacoes_whatsapp', rotulo: 'Solicitar Atendimento',
    interruptor: 'ver_solicitacoes_whatsapp',
    descricao: 'Solicitações internas de atendimento por WhatsApp.',
    chaves: [
      'criar_solicitacao_whatsapp', 'solicitacoes_ver_todas',
      'solicitacoes_definir_responsavel',
    ],
  },
  {
    id: 'tickets', rotulo: 'Tickets', interruptor: 'ver_tickets',
    descricao: 'Abertura de chamados e administração da fila.', grupos: ['Tickets'],
  },
  {
    /*
     * Calendário do setor (06/10/2026). Sem `escopo`: o alcance não é uma escala
     * de níveis, é «os meus setores» ou «todos» — a chave
     * `calendario_todos_setores`, conferida por `fn_calendario_alcanca`.
     */
    id: 'calendario', rotulo: 'Calendário', interruptor: 'ver_calendario',
    descricao: 'O mês do setor: dias úteis, banco de horas, feriados, aniversariantes e avisos.',
    grupos: ['Calendário'],
  },
  {
    // Cantina (22/10/2026). Dois cards e não um: pedir existe em toda
    // operação, atender só na empresa Cantina — cada painel mostra o seu.
    id: 'cantina', rotulo: 'Cantina', interruptor: 'ver_cantina',
    descricao: 'Fazer pedidos na cantina e acompanhar os próprios pedidos.',
  },
  {
    id: 'cantina_painel', rotulo: 'Painel da Cantina', interruptor: 'cantina_painel',
    descricao: 'A fila de pedidos de quem atende a cantina.',
  },
  {
    id: 'rh', rotulo: 'RH Gestão', interruptor: 'ver_rh_gestao', escopo: 'rh',
    descricao: 'Premiação, comissão, validação e fechamento do RH.', grupos: ['RH Gestão'],
  },
  {
    /*
     * Quadro de Pessoal (13/11/2026): a visão do RH. Chave explícita — nasce
     * só no RH (o super_admin entra sempre); o administrador não herda.
     */
    id: 'quadro_pessoal', rotulo: 'Quadro de Pessoal (RH)', interruptor: 'ver_quadro_pessoal',
    descricao: 'Setores, equipes, clones dos alternativos, histórico do mês e o crachá oficial das pessoas.',
  },
  {
    id: 'acordos', rotulo: 'Acordos', interruptor: 'ver_acordos', escopo: 'acordos',
    descricao: 'Lista, formulário e ações sobre acordos.', grupos: ['Acordos'],
    // As duas regras desde 05/11/2026 (a mesa da regra Cofen saiu do Dashboard).
    chaves: ['filtrar_por_usuario'], tenants: ['bookplay', 'pagueplay'],
  },
  {
    id: 'pix', rotulo: 'Pix Automático', interruptor: 'ver_pix_automatico', escopo: 'pix',
    descricao: 'Registros, comissão, aprovação e configuração do Pix.',
    grupos: ['Pix Automático'], chaves: ['aprovar_pix_automatico'], tenants: ['bookplay'],
  },
  {
    /*
     * Jornada (04/11/2026). Sem alcance: quem vê é a equipe/subgrupo Suporte do
     * setor Jornada e a liderança dele; o interruptor liga ou desliga por cargo.
     */
    id: 'jornada_acesso', rotulo: 'Acesso (Jornada)', interruptor: 'ver_jornada_acesso',
    descricao: 'NR + data de acesso da equipe Suporte do Jornada, com meta do mês.',
  },
  {
    id: 'jornada_retencao', rotulo: 'Retenção (Jornada)', interruptor: 'ver_jornada_retencao',
    descricao: 'NR + data de retenção da equipe Retenção do Jornada, com meta do mês.',
  },
  {
    /*
     * Ouvidoria da regra Cofen (06/11/2026). Sem alcance: vale só no setor de
     * regra Cofen da pessoa, e quem atende é escolhido pelo líder na própria
     * aba (exceção por pessoa de `ver_ouvidoria_cofen`).
     */
    id: 'ouvidoria', rotulo: 'Ouvidoria (regra Cofen)', interruptor: 'ver_ouvidoria_cofen',
    descricao: 'Reclamações do 0800 do setor de regra Cofen: histórico e acompanhamento.',
    chaves: ['ouvidoria_cofen_gerenciar'],
  },
  {
    id: 'painel_lider', rotulo: 'Painel Líder', interruptor: 'ver_painel_lider',
    escopo: 'painel_lider', descricao: 'Acompanhamento operacional da liderança.',
    grupos: ['Painel Líder'],
  },
  {
    id: 'painel_diretoria', rotulo: 'Painel Diretoria',
    interruptor: 'ver_painel_diretoria', escopo: 'painel_diretoria',
    descricao: 'Indicadores estratégicos e alcance da diretoria.', grupos: ['Painel Diretoria'],
    /*
     * A chave do robô mora aqui porque o relatório 59 mora aqui — é desta aba
     * que ele é importado à mão, e é ela que mostra o histórico das
     * importações dele.
     *
     * Repare que ela NÃO segue o interruptor da aba: quem enxerga o Painel
     * Diretoria não ganha a chave junto. Ela é explícita, e é ligada
     * nominalmente para a conta do robô. Ver `scripts/robo59/README.md`.
     */
    // No Comercial, a importação do relatório e o vínculo de franquia moram
    // em abas do Painel Diretoria — o card fica onde a chave age.
    chaves: [
      'mestre_importar_automatico',
      'importar_vendas', 'ver_importacoes_vendas', 'projetar_vendas', 'vendas_vincular_franquia',
    ],
  },
  {
    id: 'usuarios', rotulo: 'Usuários', interruptor: 'ver_usuarios', escopo: 'usuarios',
    descricao: 'Usuários e as abas internas Setores, Equipes, Metas e Comemorações.',
    grupos: ['Gestão de pessoas', 'Metas'],
    // A meta do Comercial é a aba Metas de Usuários (`?tab=metas`).
    chaves: [
      'comemoracoes_gerenciar', 'ver_metas_vendas', 'editar_metas_vendas',
      // A aba IAs (Comercial): abrir, alcance por setor e vincular.
      'ver_ias_vendas', 'ias_escopo_setor', 'ias_escopo_todos_setores', 'vincular_ias_vendas',
    ],
  },
  {
    id: 'configuracoes', rotulo: 'Configurações', interruptor: 'ver_configuracoes',
    descricao: 'Configuração da empresa, permissões, logs e recursos administrativos.',
    chaves: [
      'config_sub_geral', 'config_sub_permissoes', 'config_sub_direto_extra',
      'config_sub_tags', 'ver_logs', 'config_sub_documentacoes',
      'config_sub_multiempresa', 'ver_monitoramento_uso', 'ver_banco_dados',
      'administrar_sistema',
    ],
  },
  {
    id: 'lixeira', rotulo: 'Lixeira', interruptor: 'ver_lixeira', escopo: 'lixeira',
    descricao: 'Consulta, restauração e limpeza de acordos excluídos.', grupos: ['Lixeira'],
  },
  {
    id: 'analitico', rotulo: 'Analítico', interruptor: 'ver_analitico', escopo: 'analitico',
    descricao: 'Relatórios, ranking, recebimento diário e conferências.',
    grupos: ['Analítico', 'Filtros e visão'],
    chaves: [
      'importar_analitico', 'importar_analitico_retencao', 'importar_diario',
      'ajuste_recebimento_lancar', 'ajuste_recebimento_administrar',
      'desafios_configurar_setor', 'desafios_configurar',
      'desafios_excluir', 'desafios_multiempresa',
    ],
  },
  {
    /*
     * Desafios fora do Analítico: o caso do Comercial, onde eles são aba do
     * Painel Líder e o Analítico não existe. Na cobrança o card Analítico já
     * levou estas chaves, e este não é montado (`soSeInterruptorLivre`).
     */
    id: 'desafios', rotulo: 'Desafios', interruptor: 'analitico_sub_desafios',
    descricao: 'As gincanas: quem enxerga, quem configura e quem exclui.',
    chaves: [
      'desafios_configurar_setor', 'desafios_configurar', 'desafios_excluir',
      'desafios_escopo_individual', 'desafios_escopo_equipe',
      'desafios_escopo_setor', 'desafios_escopo_todos_setores',
    ],
    soSeInterruptorLivre: true,
  },
  {
    id: 'campanha_facil', rotulo: 'Campanha Fácil', interruptor: 'ver_campanha_facil',
    descricao: 'Campanhas de cobrança da BookPlay.', tenants: ['bookplay'],
  },
  {
    id: 'campanhas_whatsapp', rotulo: 'Campanhas de WhatsApp', interruptor: 'ver_campanhas_whatsapp',
    descricao: 'A parte de cada operador na campanha, enviada pelo WhatsApp.', tenants: ['bookplay'],
  },
  {
    id: 'importar_excel', rotulo: 'Importar Excel', interruptor: 'importar_excel',
    descricao: 'Importação de acordos pela planilha do menu.',
  },
  {
    id: 'chat', rotulo: 'Chat', interruptor: 'ver_chat', escopo: 'chat',
    descricao: 'Conversas internas, alcance e cargos disponíveis.', grupos: ['Chat'],
  },
  {
    /*
     * O Controle de Números é UM grupo de catálogo e DOIS cards, e a divisão
     * não é cosmética: são as duas pontas do mesmo caminho, e quem configura
     * uma quase nunca configura a outra.
     *
     * Este card é o do Núcleo. Sem `escopo`: quem é do Núcleo enxerga a
     * empresa inteira por estar no setor apontado em `numeros_config`, e não
     * por um nível de alcance. A regra mora em `fn_numeros_visivel`.
     *
     * As chaves vêm nomeadas em vez de por grupo, justamente porque o grupo
     * tem as duas metades — declarar `grupos` aqui engoliria as chaves de
     * Meus Chips antes de o card seguinte existir.
     */
    id: 'controle_numeros', rotulo: 'Controle de Números',
    interruptor: 'ver_controle_numeros',
    descricao:
      'A área do Núcleo de Inteligência e Gestão: celulares, números de '
      + 'WhatsApp, aquecimento e liberação aos setores.',
    chaves: [
      'numeros_administrar', 'numeros_liberar_ao_setor', 'numeros_configurar',
      'numeros_lixeira_esvaziar',
    ],
    tenants: ['bookplay'],
  },
  {
    /*
     * A outra ponta: o setor que recebe. Tem `escopo`, e ele é o que separa
     * o operador (vê o que foi lançado para ele) da liderança (vê o setor
     * inteiro, distribuído ou não).
     */
    id: 'meus_chips', rotulo: 'Meus Chips', interruptor: 'ver_meus_chips',
    escopo: 'chips',
    descricao:
      'Os números de WhatsApp do próprio setor: consultar, lançar a um '
      + 'operador e devolver ao Núcleo.',
    chaves: [
      'chips_lancar_ao_operador',
      'chips_relancar_ao_nucleo',
      'chips_devolver_a_lideranca',
      // Chips Físicos: a separação dentro da mesma aba (21/09/2026).
      'ver_chips_fisicos',
      'chips_fisicos_gerenciar_setor',
      'chips_fisicos_todos_setores',
    ],
    tenants: ['bookplay'],
  },
  {
    /*
     * A planilha de fechamento da gerência, como aba. O que ela calcula vem do
     * Analítico e das Metas; o que ela guarda é só D.U. trabalhado e situação,
     * e quem preenche é `fechamento_editar`.
     */
    id: 'fechamento', rotulo: 'Fechamento', interruptor: 'ver_fechamento',
    escopo: 'fechamento',
    descricao:
      'Fechamento mensal por operador: fechamento, meta, alcance, quartil, D.U. '
      + 'trabalhado e situação.',
    grupos: ['Fechamento'], tenants: ['bookplay'],
  },
  {
    /*
     * Banco de Horas (18/11/2026): o relatório do DP, aba própria. O alcance
     * `setor` é o dos setores do DP ligados ao setor da pessoa; quem importa e
     * liga os setores é `banco_horas_gerenciar`.
     */
    id: 'banco_horas', rotulo: 'Banco de Horas', interruptor: 'ver_banco_horas',
    escopo: 'banco_horas',
    descricao:
      'Banco de horas do DP: horas positivas, negativas e o que vence, por pessoa '
      + 'e por setor.',
    grupos: ['Banco de Horas'], tenants: ['bookplay'],
  },
] as const;

export const ROTULO_NIVEL: Record<string, string> = {
  individual: 'Só os próprios', equipe: 'Da equipe', setor: 'Do setor',
  todos_setores: 'De todos os setores',
};

export interface SecaoDePermissoes { rotulo: string; permissoes: PermissaoMeta[] }

export interface BlocoDeAba {
  aba: ModuloPermissaoId;
  rotulo: string;
  descricao: string;
  interruptor: PermissaoMeta;
  niveis: PermissaoMeta[];
  acoes: PermissaoMeta[];
  secoes: SecaoDePermissoes[];
}

export interface LeituraPorAba {
  blocos: BlocoDeAba[];
  /** Deve ficar vazio; existe para o teste apontar qualquer chave esquecida. */
  avulsos: { grupo: GrupoPermissao; permissoes: PermissaoMeta[] }[];
}

const SECOES_USUARIOS: Record<string, string> = {
  usuarios_sub_usuarios: 'Aba interna Usuários',
  usuarios_administrar: 'Aba interna Usuários',
  usuarios_editar_do_setor: 'Aba interna Usuários',
  usuarios_ver_administradores: 'Aba interna Usuários',
  acesso_multiempresa_permitido: 'Aba interna Usuários',
  // O que se pode mexer na janela de edição, campo a campo. Ficam ao lado das
  // duas chaves de alcance porque a pergunta é a mesma — «editar quem, e o quê».
  usuarios_editar_nome: 'Aba interna Usuários',
  usuarios_editar_login: 'Aba interna Usuários',
  usuarios_editar_foto: 'Aba interna Usuários',
  usuarios_editar_cargo: 'Aba interna Usuários',
  usuarios_redefinir_senha: 'Aba interna Usuários',
  usuarios_excluir: 'Aba interna Usuários',
  // Transferir e desfazer saíram da aba Setores em 06/09/2026, junto com a
  // lista de pessoas que ela duplicava. Estão listadas onde agora agem — e o
  // lugar em que a permissão aparece no painel precisa ser o lugar em que ela
  // faz efeito, ou quem configura procura o interruptor na tela errada.
  usuarios_transferir: 'Aba interna Usuários',
  usuarios_desfazer_transferencia: 'Aba interna Usuários',
  ver_setores: 'Aba interna Setores',
  setores_criar_editar: 'Aba interna Setores',
  setores_ativar_desativar: 'Aba interna Setores',
  setores_reordenar: 'Aba interna Setores',
  ver_equipes: 'Aba interna Equipes',
  equipes_criar_editar: 'Aba interna Equipes',
  equipes_excluir: 'Aba interna Equipes',
  equipes_gerenciar_composicao: 'Aba interna Equipes',
  ver_metas: 'Aba interna Metas',
  metas_editar: 'Aba interna Metas',
  metas_excluir: 'Aba interna Metas',
  metas_editar_dias_uteis: 'Aba interna Metas',
  metas_excluir_dias_uteis: 'Aba interna Metas',
  ver_comemoracoes: 'Aba interna Comemorações',
  comemoracoes_gerenciar: 'Aba interna Comemorações',
  // Comercial
  ver_metas_vendas: 'Aba interna Metas',
  editar_metas_vendas: 'Aba interna Metas',
  ver_ias_vendas: 'Aba interna IAs',
  ias_escopo_setor: 'Aba interna IAs',
  ias_escopo_todos_setores: 'Aba interna IAs',
  vincular_ias_vendas: 'Aba interna IAs',
};

const SECOES_VENDAS: Record<string, string> = {
  ver_lixeira_vendas: 'Lixeira',
  restaurar_vendas: 'Lixeira',
};

const SECOES_DESAFIOS: Record<string, string> = {
  desafios_escopo_individual: 'Quem enxerga',
  desafios_escopo_equipe: 'Quem enxerga',
  desafios_escopo_setor: 'Quem enxerga',
  desafios_escopo_todos_setores: 'Quem enxerga',
};

const SECOES_CONFIG: Record<string, string> = {
  config_sub_geral: 'Abas internas',
  config_sub_permissoes: 'Abas internas',
  config_sub_direto_extra: 'Abas internas',
  config_sub_tags: 'Abas internas',
  ver_logs: 'Abas internas',
  config_sub_documentacoes: 'Abas internas',
  config_sub_multiempresa: 'Abas internas',
  ver_monitoramento_uso: 'Logs',
  ver_banco_dados: 'Geral',
  administrar_sistema: 'Administração',
};

const SECOES_ANALITICO: Record<string, string> = {
  analitico_sub_analitico: 'Abas principais',
  analitico_sub_recebimento_diario: 'Abas principais',
  analitico_sub_ranking_quitacao: 'Abas principais',
  analitico_sub_desafios: 'Abas principais',
  analitico_sub_por_operador: 'Dentro do relatório Analítico',
  analitico_sub_formas_pagamento: 'Dentro do relatório Analítico',
  analitico_sub_ranking: 'Dentro do relatório Analítico',
  analitico_sub_destaques_dia: 'Dentro do relatório Analítico',
  analitico_sub_sem_operador: 'Dentro do relatório Analítico',
  analitico_validar_relatorio: 'Ações e importações',
  importar_analitico: 'Ações e importações',
  importar_analitico_retencao: 'Ações e importações',
  importar_diario: 'Ações e importações',
  ajuste_recebimento_lancar: 'Ações e importações',
  ajuste_recebimento_administrar: 'Ações e importações',
  desafios_configurar_setor: 'Desafios',
  desafios_configurar: 'Desafios',
  desafios_excluir: 'Desafios',
  desafios_multiempresa: 'Desafios',
  // O ALCANCE dentro da aba — quantas campanhas aparecem para o cargo. Fica
  // numa seção própria, e não junto de «Desafios», porque configurar e
  // enxergar são decisões diferentes: quem só acompanha o placar recebe as
  // quatro de baixo e nenhuma das de cima.
  desafios_escopo_individual: 'Desafios: quem enxerga',
  desafios_escopo_equipe: 'Desafios: quem enxerga',
  desafios_escopo_setor: 'Desafios: quem enxerga',
  desafios_escopo_todos_setores: 'Desafios: quem enxerga',
};

const SECOES_DASHBOARD: Record<string, string> = {
  criar_acordos: 'Acordos',
  editar_acordos: 'Acordos',
  excluir_acordos: 'Acordos',
  excluir_em_lote: 'Acordos',
  acordos_autorizar_tabulacao: 'Acordos',
  acordos_capturar_erp: 'Acordos',
  // O painel do topo, e não a tela: estreitar um não estreita o outro.
  desempenho_dia_escopo_individual: 'Desempenho do Dia: quem vê',
  desempenho_dia_escopo_equipe: 'Desempenho do Dia: quem vê',
  desempenho_dia_escopo_setor: 'Desempenho do Dia: quem vê',
  desempenho_dia_escopo_todos_setores: 'Desempenho do Dia: quem vê',
};

function secaoDaPermissao(modulo: ModuloPermissaoId, chave: string): string {
  if (modulo === 'dashboard') return SECOES_DASHBOARD[chave] ?? 'Dashboard';
  if (modulo === 'usuarios') return SECOES_USUARIOS[chave] ?? 'Usuários';
  if (modulo === 'configuracoes') return SECOES_CONFIG[chave] ?? 'Configurações';
  if (modulo === 'analitico') return SECOES_ANALITICO[chave] ?? 'Relatório';
  if (modulo === 'chat' && chave.startsWith('chat_cargo_')) return 'Cargos disponíveis';
  if (modulo === 'vendas') return SECOES_VENDAS[chave] ?? 'O que pode fazer';
  if (modulo === 'desafios') return SECOES_DESAFIOS[chave] ?? 'O que pode fazer';
  if (modulo === 'acompanhamento' && chave.endsWith('_ausencias')) return 'Ausências';
  if (modulo === 'acompanhamento') return 'Feedbacks';
  if (modulo === 'painel_diretoria' && chave !== 'mestre_importar_automatico') return 'Relatório de vendas';
  return 'O que pode fazer';
}

export function montarPorAba(
  catalogo: PermissaoMeta[],
  gruposNaOrdem: readonly GrupoPermissao[],
  tenantSlug?: string | null,
): LeituraPorAba {
  const porChave = new Map(catalogo.map(p => [p.key, p]));
  const consumidas = new Set<string>();
  const blocos: BlocoDeAba[] = [];

  for (const modulo of MODULOS_PERMISSAO) {
    const interruptor = porChave.get(modulo.interruptor);
    if (!interruptor) continue;
    if (modulo.soSeInterruptorLivre && consumidas.has(interruptor.key)) continue;
    consumidas.add(interruptor.key);

    const metaEscopo = modulo.escopo ? ABAS_COM_ESCOPO[modulo.escopo] : null;
    const niveis = metaEscopo
      ? metaEscopo.niveis
          .map(n => porChave.get(chaveEscopo(metaEscopo.prefixo, n)))
          .filter((p): p is PermissaoMeta => !!p)
      : [];
    niveis.forEach(p => consumidas.add(p.key));

    const chavesNominais = new Set(modulo.chaves ?? []);
    const gruposDoModulo = new Set<GrupoPermissao>(modulo.grupos ?? []);
    if (tenantSlug === 'bookplay' || tenantSlug === 'pagueplay') {
      for (const grupo of modulo.gruposPorTenant?.[tenantSlug] ?? []) {
        gruposDoModulo.add(grupo);
      }
    }
    const acoes = catalogo.filter(p =>
      p.key !== interruptor.key
      && !niveis.some(n => n.key === p.key)
      && (gruposDoModulo.has(p.grupo) || chavesNominais.has(p.key))
      && !consumidas.has(p.key));
    acoes.forEach(p => consumidas.add(p.key));

    const porSecao = new Map<string, PermissaoMeta[]>();
    for (const p of acoes) {
      const secao = secaoDaPermissao(modulo.id, p.key);
      porSecao.set(secao, [...(porSecao.get(secao) ?? []), p]);
    }

    blocos.push({
      aba: modulo.id, rotulo: modulo.rotulo, descricao: modulo.descricao,
      interruptor, niveis, acoes,
      secoes: [...porSecao].map(([rotulo, permissoes]) => ({ rotulo, permissoes })),
    });
  }

  const avulsos = gruposNaOrdem
    .map(grupo => ({
      grupo,
      permissoes: catalogo.filter(p => p.grupo === grupo && !consumidas.has(p.key)),
    }))
    .filter(x => x.permissoes.length > 0);

  return { blocos, avulsos };
}
