/**
 * permissoes-catalogo.ts — a lista oficial de permissões do sistema.
 *
 * ## Por que o catálogo mora em código
 *
 * Uma permissão só significa alguma coisa se existir código perguntando por
 * ela. Enquanto a lista viveu dentro da tela de administração, nada impedia
 * que alguém acrescentasse um item bonito que o app nunca consulta — e foi
 * exatamente assim que `ver_acordos_proprios` e `ver_analiticos_setor` viraram
 * botões que ligam, desligam e não mudam nada.
 *
 * Aqui a lista fica ao lado do código que a usa, e dois testes de contrato
 * (`permissoes-catalogo.test.ts`) quebram a CI quando os dois lados divergem:
 *
 *   1. toda chave deste catálogo é consultada em algum lugar do app;
 *   2. todo `temPermissao('x')` e `requiredPermissao="x"` existe aqui.
 *
 * Mesmo padrão de `logs-catalogo.ts`, que já provou funcionar.
 *
 * ## O que estas permissões governam: TUDO
 *
 * **O painel é a autoridade única sobre acesso.** Se ele liga uma aba para um
 * cargo, aquele cargo abre a aba. Se ele limita a um setor, o banco limita ao
 * setor. Se ele desliga, está desligado e não há caminho alternativo — nem
 * digitando a URL, nem por lista de cargo escrita em algum arquivo.
 *
 * Regra ditada pelo Cleber em 23/08/2026, e ela não admite exceção de código:
 *
 *   «Eu quero ter o poder absoluto dessa aba de permissões. Não quero nenhum
 *    tipo de regra que bloqueie uma decisão minha. Eu quero definir o teto.»
 *
 * ## Isto INVERTEU o modelo anterior — e o anterior está morto
 *
 * Até 23/08 estas chaves eram cosmética: decidiam menu e botão, e a RLS decidia
 * o dado por listas de cargo escritas dentro das próprias policies. O cabeçalho
 * deste arquivo dizia, com todas as letras, que forçar uma chave num operador
 * «não faz ele enxergar acordo de outra pessoa — e isso é o comportamento
 * correto».
 *
 * Não é mais. Aquele texto era a causa direta da queixa que se repetiu por
 * meses: **«eu libero na tela e não acontece nada»**. Ele foi removido em
 * 24/08/2026 para que ninguém — pessoa ou IA — volte a implementar o modelo
 * antigo achando que está seguindo o projeto.
 *
 * O que tornou a inversão real, e está aplicado em produção:
 *
 *   `20260823010000` .. matou `fn_teto_rls_acordos`, o teto por cargo que ficava
 *                       ACIMA do painel e silenciosamente cortava o que ele
 *                       liberava
 *   `20260823020000` .. criou `fn_user_tem()` e `fn_user_escopo()` — o painel
 *                       dentro do Postgres, espelhando `useCargoPermissoes`
 *   `20260823030000`–`060000` .. converteu ~76 policies em 40 tabelas de
 *                       lista-de-cargo para pergunta-ao-painel
 *
 * ## A única exceção, e por que ela existe
 *
 * `super_admin` passa por cima de tudo. Não é resíduo do modelo antigo: é a
 * garantia de que ninguém se tranca para fora do sistema editando o próprio
 * painel. É o único cargo que o painel não consegue reduzir, e ele existe para
 * proteger quem configura — nunca para limitá-lo.
 *
 * ## O que isso exige de TODO código novo
 *
 * Nenhuma decisão de acesso pode perguntar o cargo. Nem na tela, nem no hook,
 * nem na policy. A pergunta certa é sempre ao painel:
 *
 *   tela ....... `temPermissao('chave')` / `niveisLiberados('aba', temPermissao)`
 *   banco ...... `fn_user_tem('chave')` / `fn_user_escopo('aba')`
 *
 * `isPerfilLider(cargo)`, `perfil === 'diretoria'` e afins são o modelo antigo
 * sobrevivendo. `painel-manda.test.ts` reprova qualquer uso novo deles: os que
 * restam estão numa lista nominal, justificada caso a caso, que só encolhe.
 */

import { produtoDoSlug, type Produto } from '@/lib/produto';
import { CARGOS_DERIVADOS } from '@/lib/cargos';
import type { PerfilUsuario } from '@/lib/supabase';

/**
 * Os cargos que o administrador configura na tela.
 *
 * `assistente_adm` é o cargo do Núcleo de Inteligência e Gestão (11/09/2026),
 * exclusivo do setor. Como `rh`, não entra nos atalhos da operação: as chaves
 * dele são nominais, no grupo «Controle de Números», no Dashboard e no chat.
 */
export type CargoConfiguravel = Exclude<PerfilUsuario, 'administrador' | 'super_admin'>;
/** Os ativos sem acesso total, na `ordem` de `public.cargos`. */
export const CARGOS_CONFIGURAVEIS = CARGOS_DERIVADOS.configuraveis as readonly CargoConfiguravel[];

/**
 * Cargos com acesso total por construção (migration `20260812b`).
 *
 * Aparecem na tela em modo leitura, com tudo ligado. Não somem da lista: um
 * cargo que desaparece sem explicação parece defeito, e a pergunta "por que
 * não posso configurar o administrador?" já foi feita.
 */
export const CARGOS_ACESSO_TOTAL: readonly PerfilUsuario[] = CARGOS_DERIVADOS.acessoTotal;

/**
 * Chaves que o acesso total NÃO concede sozinho.
 *
 * "Administrador pode tudo" é verdade sobre o produto do dia a dia, e deixa de
 * ser verdade quando a permissão desfaz um fato já publicado: o relatório já
 * circulou, e reescrevê-lo muda um número que alguém leu — em silêncio, porque
 * quem recebeu o arquivo não é avisado.
 *
 * Sem esta lista, uma chave assim no catálogo valeria para TODO administrador no
 * mesmo deploy, sem ninguém decidir isso: o `temPermissao` responde `true` para
 * acesso total antes de consultar tabela nenhuma. A lista existe para que
 * ampliar a exceção continue sendo uma escolha registrada, e não efeito
 * colateral de uma chave nova.
 *
 * `ignorar_fechamento_mes` (escrever em mês fechado) foi a primeira desta lista
 * e saiu do produto em 29/10/2026: mês fechado é só do super admin
 * (`20261029220000`).
 *
 * Quem lê estas chaves é `temPermissaoExplicita`, nunca `temPermissao`.
 */
export const PERMISSOES_EXPLICITAS = [
  /*
   * Reabrir competência finalizada do RH.
   *
   * Mesma família do antigo cadeado do mês, e pelo mesmo motivo: a competência
   * finalizada é a folha que já foi paga. Reabri-la reescreve um número que
   * pessoas receberam — e quem recebeu não é avisado.
   *
   * Como toda chave desta lista, o acesso total do administrador não a concede
   * sozinho. Alguém precisa ligar, e a decisão fica registrada.
   */
  'rh_reabrir_fechamento',
  /*
   * Abrir o Quadro de Pessoal (13/11/2026). Não desfaz fato publicado, mas é a
   * lista de todas as pessoas, com crachá, de todas as operações: o Cleber quer
   * a aba só no RH e no super_admin, e o resto por concessão de quem decide.
   */
  'ver_quadro_pessoal',
  /*
   * Definir qual setor é o Núcleo de Inteligência e Gestão.
   *
   * Mesma família das duas acima. `numeros_config` decide quem administra o
   * Controle de Números inteiro: apontá-la para outro setor entregaria a esse
   * setor todos os números de todos os setores, de uma vez e sem movimentação
   * nenhuma registrada.
   *
   * É o único caminho de escalonamento de privilégio do módulo, e por isso não
   * chega por herança de acesso total. Alguém precisa ligar.
   */
  'numeros_configurar',
  /*
   * A chave do robô que sobe o relatório 59 de hora em hora.
   *
   * Mesma família das três acima. Ela abre as portas de `abrir_lote`,
   * `inserir_linhas` e `promover_lote` — e promover um lote troca o retrato do
   * mês inteiro, para todas as telas do sistema de uma vez.
   *
   * Não é coisa que um cargo deva ganhar junto com outras vinte, nem que o
   * acesso total do administrador deva conceder de passagem. Alguém liga
   * nominalmente, para uma conta que existe só para isso — e é essa deliberação
   * que torna aceitável a senha dela morar num PC de trabalho.
   *
   * Ver `scripts/robo59/README.md`.
   */
  'mestre_importar_automatico',
] as const;

/** A chave precisa de concessão nominal, mesmo para quem tem acesso total? */
export function exigeConcessaoExplicita(key: string): boolean {
  return (PERMISSOES_EXPLICITAS as readonly string[]).includes(key);
}

export type TenantSlug = 'bookplay' | 'pagueplay';

/**
 * Os grupos do painel.
 *
 * Os cinco primeiros são a organização antiga, por CATEGORIA — "Filtros e
 * visão" decide filtro em toda parte do sistema de uma vez. É exatamente o que
 * a reestruturação por aba está desmontando.
 *
 * Os grupos com nome de aba são a organização nova: tudo que aquela aba decide
 * mora junto, e não fala pela vizinha. Cada fase move uma aba para cá, e o
 * grupo antigo encolhe. Quando "Filtros e visão" ficar vazio, ele sai — junto
 * com as chaves globais que ele agrupava.
 *
 * Ver `docs/PERMISSOES-POR-ABA-PROJETO.md`.
 */
export const GRUPOS_PERMISSAO = [
  'Abas e telas',
  'Acordos',
  'Importações',
  'Gestão de pessoas',
  'Metas',
  'Filtros e visão',
  'Ações específicas',
  'Lixeira',
  'Painel Líder',
  'Dashboard',
  'Analítico',
  'Pix Automático',
  'Painel Diretoria',
  'RH Gestão',
  // Tickets entrou em 24/08/2026. Era o único módulo cujo acesso ficava
  // inteiramente fora do painel — flag por empresa + cadastro + cargo.
  'Tickets',
  // Chat interno, 25/08/2026. Substitui a "Pomba" do sistema da empresa.
  'Chat',
  // Controle de Números, 10/09/2026. O módulo do setor Núcleo de Inteligência
  // e Gestão. Guarda as chaves das DUAS pontas — a do Núcleo e a dos setores —
  // porque elas descrevem o mesmo caminho de um número, visto dos dois lados.
  'Controle de Números',
  // Dashboard – ADM, 11/09/2026. O painel do Núcleo, com card próprio: é outra
  // aba, e não um alcance do Dashboard da cobrança.
  'Dashboard ADM',
  // Fechamento, 14/09/2026. A planilha de fechamento da gerência virou aba.
  'Fechamento',
  // Vendas, 15/09/2026. A primeira aba do produto COMERCIAL — e o primeiro
  // grupo do painel que não fala de cobrança. As chaves dele não aparecem na
  // BookPlay nem na PaguePlay: `produtos: SO_COMERCIAL` as esconde de lá.
  'Vendas',
  // Calendário do setor, 06/10/2026. Neutro de produto: cobrança e Comercial.
  'Calendário',
  // Banco de Horas, 18/11/2026. O relatório do DP, por pessoa e por setor.
  'Banco de Horas',
  // Cantina, 22/10/2026. Pedir (toda operação) e atender (empresa Cantina).
  'Cantina',
] as const;
export type GrupoPermissao = typeof GRUPOS_PERMISSAO[number];

export interface PermissaoMeta {
  key: string;
  /** Rótulo curto, como o admin lê na tela. */
  label: string;
  /** O que a permissão libera, em uma frase. */
  descricao: string;
  grupo: GrupoPermissao;
  /**
   * Operações onde a permissão faz sentido. Ausente = as duas.
   *
   * Ouvidoria não existe na BookPlay; Pix Automático e Campanha Fácil não
   * existem na PaguePlay. Mostrar o toggle de um módulo que a operação não tem
   * é oferecer um controle que não controla nada.
   */
  tenants?: TenantSlug[];
  /**
   * Em quais PRODUTOS esta chave existe. Ausente = só `cobranca`.
   *
   * Eixo diferente de `tenants`, e acima dele: `tenants` separa as duas
   * empresas DA cobrança; `produtos` separa cobrança de Vendas e de RH.
   *
   * Quase todo o catálogo fala de acordo, recebimento, meta e tabulação, e por
   * isso o padrão é cobrança. O que ganha declaração explícita é o punhado de
   * chaves que qualquer operação precisa — cadastrar gente, configurar a
   * empresa, recuperar o que foi apagado. Ver `produtosDaPermissao`.
   */
  produtos?: readonly Produto[];
  /** Valor de partida ao semear. Cargo omitido nasce `false`. */
  padrao: Partial<Record<CargoConfiguravel, boolean>>;
  /**
   * Chave que só tem efeito se OUTRA estiver ligada.
   *
   * Existe porque a tela mentiu uma vez: as cinco abas internas secundárias do
   * Analítico apareciam no painel como interruptores comuns, o administrador
   * ligava as oito para o `operador`, e cinco não faziam nada — elas vivem
   * dentro da visão de setor, e um cargo com alcance «só os próprios» abre a
   * lista individual, que não tem régua de abas.
   *
   * Ligar e não acontecer nada, sem explicação, é o defeito que este projeto
   * inteiro existe para desfazer. Declarar a dependência aqui faz o painel
   * mostrá-la — e oferecer o atalho para satisfazê-la.
   *
   * `chaves` é um OU: basta uma delas estar ligada.
   */
  depende?: { chaves: string[]; motivo: string };
}

/**
 * As chaves que qualquer operação precisa — cobrança, vendas ou RH.
 *
 * Cadastrar gente, configurar a empresa e recuperar o que foi apagado. Todo o
 * resto do catálogo fala de acordo, recebimento, meta e tabulação, e por isso
 * o padrão de `produtos` é só cobrança.
 */
const TODA_OPERACAO: readonly Produto[] = ['cobranca', 'comercial', 'rh'];

/**
 * Só o Comercial. Nasceu com as chaves da aba Vendas, em 15/09/2026.
 *
 * O espelho de `SO_COBRANCA`, que não precisa existir porque é o padrão: uma
 * chave sem `produtos` é da cobrança. Aqui a declaração é obrigatória, e é ela
 * que mantém «Vendas: confirmar e assinar» fora do painel da BookPlay.
 */
const SO_COMERCIAL: readonly Produto[] = ['comercial'];

/**
 * Cobrança E Comercial. Para as abas que o Comercial reaproveita da cobrança
 * com a MESMA chave: Painel Líder (Fase 9), Tickets (Fase 13), Desafios, Chat e
 * o alcance do Dashboard.
 *
 * Até 02/10/2026 essas chaves eram só da cobrança. O menu e as rotas do
 * Comercial perguntavam por elas, o banco as tinha semeadas (tenants nulos) —
 * mas a tela de Permissões do Comercial não as mostrava. Resultado: ninguém
 * conseguia ligá-las, e cada «Salvar» no cargo as APAGAVA do mapa (a tela
 * gravava só as chaves visíveis). O líder perdia o Painel Líder sem que
 * ninguém tivesse desligado nada. `permissoes-catalogo.test.ts` agora reprova
 * chave que o Comercial consulta e o painel dele não mostra.
 */
const COBRANCA_E_COMERCIAL: readonly Produto[] = ['cobranca', 'comercial'];

/**
 * Cobrança E RH: o Quadro de Pessoal (13/11/2026) aparece nas duas, como no
 * menu. Sem o RH aqui, o painel da empresa Recursos Humanos não mostraria a
 * chave — e salvar o cargo a apagaria (ver o comentário acima).
 */
const COBRANCA_E_RH: readonly Produto[] = ['cobranca', 'rh'];
/** Só a empresa Cantina, que atende os pedidos de lanche (22/10/2026). */
const SO_CANTINA: readonly Produto[] = ['cantina'];

/** Atalhos para os padrões que se repetem. */
const LIDERANCA: Partial<Record<CargoConfiguravel, boolean>> = {
  lider: true, elite: true, gerencia: true, diretoria: true,
};
const TODOS: Partial<Record<CargoConfiguravel, boolean>> = {
  operador: true, ouvidoria: true, lider: true, elite: true,
  gerencia: true, diretoria: true,
};
/** Todos os cargos editáveis, inclusive RH. Usado por controles transversais. */
const TODOS_COM_RH: Partial<Record<CargoConfiguravel, boolean>> = {
  ...TODOS, rh: true,
};
/**
 * Quem nasce podendo procurar cada cargo no chat: todos os editáveis, inclusive
 * RH e Assistente ADM. O chat é da empresa inteira, e o Núcleo também conversa
 * com os setores para os quais distribui número.
 */
const CHAT_TODOS: Partial<Record<CargoConfiguravel, boolean>> = {
  ...TODOS_COM_RH, assistente_adm: true,
};

/*
 * `rh` NÃO entra em `TODOS`, e a ausência é deliberada.
 *
 * O atalho descreve a OPERAÇÃO — quem atende, cobra e tabula. O RH não faz
 * nada disso: ele confere folha. Incluí-lo aqui daria a ele Acordos, Pix,
 * Analítico e Lixeira num único caractere, sem ninguém ter decidido isso, e a
 * descoberta viria de alguém do RH abrindo a carteira de acordos de um
 * operador.
 *
 * As chaves dele são nominais, no grupo «RH Gestão».
 */

export const PERMISSOES: PermissaoMeta[] = [
  // ── Abas e telas ─────────────────────────────────────────────────────────
  // Uma permissão por destino do menu. É o grupo que o admin procura primeiro,
  // porque é assim que ele pensa o problema: "quem pode abrir essa aba?".
  {
    key: 'ver_dashboard', label: 'Exibir Dashboard',
    descricao: 'Abrir a tela inicial do sistema',
    // O Assistente ADM saiu em 11/09/2026 (migration 20260911160000): o painel
    // dele virou a aba própria `ver_dashboard_adm`, e o Dashboard da cobrança
    // não mede nada do trabalho do Núcleo. Sem esta chave e com a dele, `/` o
    // manda para o Dashboard – ADM — ver a `alternativa` da rota em App.tsx.
    grupo: 'Dashboard', produtos: TODA_OPERACAO, padrao: TODOS_COM_RH,
  },
  {
    /*
     * A aba do Núcleo de Inteligência e Gestão, separada do Dashboard da
     * cobrança, com card próprio no painel.
     *
     * Nasce só no Assistente ADM. Administrador e super_admin a recebem por
     * acesso total, como toda chave não explícita — e o que a aba mostra ainda
     * passa pela RLS do Controle de Números, que só entrega dado a quem é do
     * Núcleo e ao super_admin.
     */
    key: 'ver_dashboard_adm', label: 'Aba Dashboard – ADM',
    descricao:
      'Abrir o painel do Núcleo: indicadores, evolução, qualidade e aparelhos do '
      + 'Controle de Números',
    grupo: 'Dashboard ADM', tenants: ['bookplay'], padrao: { assistente_adm: true },
  },
  {
    key: 'ver_acordos', label: 'Aba Acordos',
    descricao: 'Abrir a lista completa de acordos em /acordos',
    grupo: 'Abas e telas', tenants: ['bookplay', 'pagueplay'], padrao: TODOS,
  },
  {
    key: 'ver_analitico', label: 'Aba Analítico',
    descricao: 'Abrir o Analítico de recebimentos e o Recebimento diário',
    grupo: 'Abas e telas', padrao: TODOS,
  },
  {
    key: 'ver_painel_lider', label: 'Painel do Líder',
    descricao: 'Abrir o painel da equipe, com acordos por operador e métricas',
    grupo: 'Abas e telas', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
  },
  {
    key: 'ver_painel_diretoria', label: 'Painel da Diretoria',
    descricao: 'Abrir o painel estratégico, com KPIs e projeções',
    grupo: 'Abas e telas', produtos: COBRANCA_E_COMERCIAL, padrao: { diretoria: true },
  },
  {
    key: 'ver_campanha_facil', label: 'Aba Campanha Fácil',
    descricao: 'Abrir o módulo de campanhas de cobrança',
    grupo: 'Abas e telas', tenants: ['bookplay'], padrao: LIDERANCA,
  },
  {
    // 07/10/2026, migration 20261007150000: a parte do operador na campanha
    // liberada pelo líder, para enviar direto pelo WhatsApp.
    // Elite desde 16/10/2026 (migration 20261016120000): ela recebe a campanha
    // como operador e precisa da aba para enviar.
    key: 'ver_campanhas_whatsapp', label: 'Aba Campanhas de WhatsApp',
    descricao: 'Receber as campanhas liberadas pelo líder e enviar cada mensagem pelo WhatsApp',
    grupo: 'Abas e telas', tenants: ['bookplay'], padrao: { operador: true, elite: true },
  },
  {
    /*
     * Fase 3 da reorganização de cargos (02/10/2026). Antes a tela decidia
     * pela lista `PERFIS_VISAO_SETOR` (operador, lider, elite, ouvidoria): quem
     * estava nela ficava preso ao próprio setor. Nasce com o complemento exato
     * daquela lista, para ninguém ganhar nem perder acesso.
     */
    key: 'campanha_escopo_todos_setores', label: 'Campanha Fácil: todos os setores',
    descricao: 'Escolher de qual setor saem os operadores que encaminham a campanha. Sem ela, só o próprio setor',
    grupo: 'Filtros e visão', tenants: ['bookplay'],
    padrao: { gerencia: true, diretoria: true, rh: true, assistente_adm: true },
  },
  {
    key: 'ver_solicitacoes_whatsapp', label: 'Aba Solicitações de WhatsApp',
    descricao: 'Abrir o chat interno de solicitação de mensagem',
    grupo: 'Abas e telas', padrao: TODOS,
  },
  {
    key: 'ver_pix_automatico', label: 'Aba Pix Automático',
    descricao: 'Abrir o painel de Pix automático e o ranking de comissão',
    grupo: 'Abas e telas', tenants: ['bookplay'], padrao: TODOS,
  },
  /*
   * Jornada (04/11/2026). As duas abas nascem ligadas para a operação inteira
   * porque quem as vê, de fato, é o GRUPO: só quem está na equipe/subgrupo
   * Suporte ou Retenção do setor Jornada (ou é liderança dele). A chave é o
   * interruptor por cima — desligar tira a aba do cargo, e o banco recusa
   * (`fn_jornada_chave_ok`, migration 20261104210000).
   */
  {
    key: 'ver_jornada_acesso', label: 'Aba Acesso (Jornada)',
    descricao: 'Lançar e acompanhar os acessos (NR + data) da equipe Suporte do Jornada',
    grupo: 'Abas e telas', padrao: TODOS,
  },
  {
    key: 'ver_jornada_retencao', label: 'Aba Retenção (Jornada)',
    descricao: 'Lançar e acompanhar as retenções (NR + data) da equipe Retenção do Jornada',
    grupo: 'Abas e telas', padrao: TODOS,
  },
  /*
   * Ouvidoria da regra Cofen (06/11/2026). Existe no painel de todo cargo e de
   * toda empresa, mas só vale em setor Cofen (hoje o Conecta Play): fora dele a
   * chave ligada não abre nada. Nasce só no líder, que escolhe na própria aba
   * quem do setor atende — isso grava a exceção por pessoa desta chave.
   * Migration 20261106150000.
   */
  {
    key: 'ver_ouvidoria_cofen', label: 'Aba Ouvidoria (regra Cofen)',
    descricao: 'Registrar e acompanhar as reclamações do 0800 no setor de regra Cofen',
    grupo: 'Abas e telas', padrao: { lider: true },
  },
  {
    key: 'ouvidoria_cofen_gerenciar', label: 'Ouvidoria: escolher quem atende e excluir',
    descricao: 'Liberar ou tirar, na própria aba, quem do setor atende a Ouvidoria, e excluir registros',
    grupo: 'Abas e telas', padrao: { lider: true },
    depende: { chaves: ['ver_ouvidoria_cofen'], motivo: 'A aba Ouvidoria precisa estar ligada.' },
  },
  {
    /*
     * O chat NASCE fechado para todo mundo, e `padrao: {}` sozinho não garante
     * isso: `temPermissao` responde `true` para administrador antes de olhar
     * tabela nenhuma. Quem segura o administrador é a trava `chat_config`, no
     * banco — ver a migration 20260825210000.
     *
     * Quando o chat abrir para a operação, a chave passa a mandar sozinha.
     */
    key: 'ver_chat', label: 'Chat interno',
    descricao: 'Abrir o chat e conversar com outras pessoas da empresa',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: {},
  },
  {
    key: 'chat_escopo_equipe', label: 'Chat: pessoas da equipe',
    descricao: 'Iniciar conversa com quem está na mesma equipe',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: {},
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o alcance valer.' },
  },
  {
    key: 'chat_escopo_setor', label: 'Chat: pessoas do setor',
    descricao: 'Iniciar conversa com quem está no mesmo setor',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: {},
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o alcance valer.' },
  },
  {
    key: 'chat_escopo_todos_setores', label: 'Chat: a empresa inteira',
    descricao: 'Iniciar conversa com qualquer pessoa da empresa',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: {},
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o alcance valer.' },
  },
  {
    key: 'chat_cargo_operador', label: 'Chat: cargo Operador',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Operador',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_lider', label: 'Chat: cargo Líder',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Líder',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_elite', label: 'Chat: cargo Elite',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Elite',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_gerencia', label: 'Chat: cargo Gerência',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Gerência',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_diretoria', label: 'Chat: cargo Diretoria',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Diretoria',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_ouvidoria', label: 'Chat: cargo Ouvidoria',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Ouvidoria',
    grupo: 'Chat', padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_rh', label: 'Chat: cargo RH',
    descricao: 'Permitir iniciar conversa com pessoas do cargo RH',
    grupo: 'Chat', padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_assistente_adm', label: 'Chat: cargo Assistente ADM',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Assistente ADM',
    grupo: 'Chat', padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_administrador', label: 'Chat: cargo Administrador',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Administrador',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  {
    key: 'chat_cargo_super_admin', label: 'Chat: cargo Super Admin',
    descricao: 'Permitir iniciar conversa com pessoas do cargo Super Admin',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: CHAT_TODOS,
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para o cargo valer.' },
  },
  /*
   * ── Grupos ───────────────────────────────────────────────────────────────
   *
   * Quatro chaves e não uma: criar um grupo e mexer no grupo dos outros são
   * poderes diferentes, e a operação já pediu a distinção («o líder cria, mas
   * quem tira gente é a gerência» é uma configuração legítima).
   *
   * Nenhuma delas decide COM QUEM se monta o grupo: isso é o alcance do chat
   * (`chat_escopo_*`), o mesmo da conversa direta. Uma segunda régua de
   * alcance só para grupos seria uma segunda coisa para manter em dia.
   */
  {
    key: 'chat_grupo_criar', label: 'Chat: criar grupos',
    descricao: 'Montar um grupo com as pessoas que já estão no seu alcance',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: { ...LIDERANCA, ouvidoria: true },
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para haver grupo.' },
  },
  {
    key: 'chat_grupo_editar', label: 'Chat: configurar grupos',
    descricao: 'Alterar nome, foto e a trava «só a liderança escreve» dos grupos que administra',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: { ...LIDERANCA, ouvidoria: true },
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para haver grupo.' },
  },
  {
    key: 'chat_grupo_adicionar', label: 'Chat: adicionar ao grupo',
    descricao: 'Colocar pessoas nos grupos que administra',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: { ...LIDERANCA, ouvidoria: true },
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para haver grupo.' },
  },
  {
    key: 'chat_grupo_remover', label: 'Chat: remover do grupo',
    descricao: 'Tirar pessoas dos grupos que administra',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: { ...LIDERANCA, ouvidoria: true },
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para haver grupo.' },
  },
  /*
   * ── Monitoria ────────────────────────────────────────────────────────────
   *
   * Abre a aba Monitor, onde se escolhe uma pessoa e se acompanha o chat dela
   * em tempo real. É uma chave de VIGILÂNCIA, e por isso os níveis existem
   * separados: um líder acompanhar o próprio setor é uma coisa, e alguém
   * acompanhar a empresa inteira é outra, que deve ser decidida de propósito.
   *
   * Monitoria é só leitura, sempre. Nenhum nível permite escrever, curtir ou
   * marcar como lida na conversa de outra pessoa — ver `fn_chat_curtir` e
   * `fn_chat_posso_escrever`, que exigem participação e não aceitam monitor.
   */
  {
    key: 'chat_monitor', label: 'Chat: aba Monitor',
    descricao: 'Acompanhar em tempo real as conversas de outra pessoa (somente leitura)',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: { ...LIDERANCA, ouvidoria: true },
    depende: { chaves: ['ver_chat'], motivo: 'O chat precisa estar ligado para monitorar.' },
  },
  {
    key: 'chat_monitor_escopo_equipe', label: 'Monitor: pessoas da equipe',
    descricao: 'Acompanhar quem está na mesma equipe',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: {},
    depende: { chaves: ['chat_monitor'], motivo: 'A aba Monitor precisa estar ligada para o alcance valer.' },
  },
  {
    key: 'chat_monitor_escopo_setor', label: 'Monitor: pessoas do setor',
    descricao: 'Acompanhar quem está no mesmo setor',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: { lider: true, elite: true, gerencia: true, ouvidoria: true },
    depende: { chaves: ['chat_monitor'], motivo: 'A aba Monitor precisa estar ligada para o alcance valer.' },
  },
  {
    key: 'chat_monitor_escopo_todos_setores', label: 'Monitor: a empresa inteira',
    descricao: 'Acompanhar qualquer pessoa da empresa',
    grupo: 'Chat', produtos: COBRANCA_E_COMERCIAL, padrao: { diretoria: true },
    depende: { chaves: ['chat_monitor'], motivo: 'A aba Monitor precisa estar ligada para o alcance valer.' },
  },
  {
    key: 'ver_tickets', label: 'Aba Tickets',
    descricao: 'Abrir a fila de chamados internos',
    grupo: 'Abas e telas', produtos: COBRANCA_E_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true, diretoria: true, ouvidoria: true },
  },
  {
    key: 'ver_rh_gestao', label: 'Aba RH Gestão',
    descricao: 'Abrir o Controle de Premiação e Comissão',
    grupo: 'Abas e telas',
    padrao: { lider: true, elite: true, gerencia: true, diretoria: true, rh: true },
  },
  /*
   * Quadro de Pessoal (13/11/2026): a visão do RH — setores, equipes, histórico
   * do mês e o crachá oficial. Chave EXPLÍCITA (`PERMISSOES_EXPLICITAS`): o
   * acesso total do administrador não a concede; de fábrica só o RH e o
   * super_admin. Migration 20261113180000.
   */
  {
    key: 'ver_quadro_pessoal', label: 'Aba Quadro de Pessoal (RH)',
    descricao: 'Ver setores, equipes, clones, histórico do mês e crachás das pessoas — a visão do RH',
    grupo: 'Abas e telas', produtos: COBRANCA_E_RH,
    padrao: { rh: true },
  },
  {
    key: 'ver_lixeira', label: 'Lixeira',
    descricao: 'Abrir a lixeira e restaurar acordos excluídos',
    grupo: 'Abas e telas', padrao: TODOS,
  },
  {
    key: 'ver_logs', label: 'Logs do sistema',
    descricao: 'Abrir a trilha de auditoria em Configurações',
    /*
     * Padrão VAZIO — mas a chave FUNCIONA, e a diferença é toda.
     *
     * Até 23/08/2026 a policy `logs_sis_admin` decidia por cargo, e conceder
     * `ver_logs` a outro cargo não dava acesso: dava uma ABA VAZIA, porque o
     * RLS devolvia zero linhas. Sem erro e sem explicação. Foi o que aconteceu
     * quando o padrão era `{ gerencia: true, diretoria: true }` — dois
     * diretores com a aba e nada dentro dela.
     *
     * `20260823060000` trocou aquela lista por `fn_user_tem('ver_logs')`. Ligar
     * a chave hoje abre a trilha de verdade, sem mexer em migration nenhuma.
     * O padrão continua vazio porque é assim que está configurado, não porque
     * ligá-lo não teria efeito.
     *
     * `logs-permissao-vs-rls.test.ts` reprova se a lista de cargo voltar para
     * dentro da policy.
     */
    grupo: 'Abas e telas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'ver_configuracoes', label: 'Configurações',
    descricao: 'Abrir a tela de configurações da empresa',
    grupo: 'Abas e telas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'config_sub_geral', label: 'Configurações: Geral',
    descricao: 'Abrir a aba interna Geral',
    grupo: 'Abas e telas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'config_sub_permissoes', label: 'Configurações: Permissões',
    descricao: 'Abrir a aba interna Permissões',
    grupo: 'Abas e telas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'config_sub_direto_extra', label: 'Configurações: Direto e Extra',
    descricao: 'Abrir a aba interna Direto e Extra',
    grupo: 'Abas e telas', padrao: {},
  },
  {
    key: 'config_sub_tags', label: 'Configurações: Tags',
    descricao: 'Abrir a aba interna Tags',
    grupo: 'Abas e telas', padrao: {},
  },
  {
    key: 'config_sub_documentacoes', label: 'Configurações: Documentações',
    descricao: 'Abrir a aba interna Documentações',
    grupo: 'Abas e telas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'config_sub_multiempresa', label: 'Configurações: Multiempresa',
    descricao: 'Abrir a aba interna Multiempresa',
    grupo: 'Abas e telas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'ver_monitoramento_uso', label: 'Monitoramento de uso',
    descricao: 'Abrir a aba «Monitoramento de uso» dentro de Logs: quem acessa o sistema, quais telas e por quanto tempo',
    /*
     * Padrão vazio porque hoje só o acesso total tem — mas isto é
     * CONFIGURÁVEL, e a diferença importa.
     *
     * Até 24/08/2026 `uso_telas_select` exigia cargo `administrador`, escrito
     * dentro da policy. Quem tinha `ver_logs` via a sub-aba e recebia zero
     * linhas: a trilha abria, o monitoramento não, e nada na tela dizia por
     * quê. Foi o exemplo que o dono do projeto deu ao descrever a queixa.
     *
     * `20260824200000` trocou a lista de cargo por esta chave. Ligá-la para a
     * diretoria agora abre o monitoramento de verdade.
     */
    grupo: 'Abas e telas', produtos: TODA_OPERACAO, padrao: {},
    depende: {
      chaves: ['ver_configuracoes'],
      motivo: 'O monitoramento é uma aba interna de Configurações → Logs.',
    },
  },
  {
    key: 'ver_banco_dados', label: 'Banco de dados',
    descricao: 'Abrir a sub-aba «Banco de dados» em Configurações',
    grupo: 'Abas e telas', produtos: TODA_OPERACAO, padrao: {},
    depende: {
      chaves: ['ver_configuracoes'],
      motivo: 'É uma sub-aba de Configurações.',
    },
  },

  // ── Acordos ──────────────────────────────────────────────────────────────
  /*
   * `ver_acordos_gerais` foi APOSENTADA na fase 5a.
   *
   * Era a chave global mais usada do sistema: sozinha decidia o alcance de
   * Acordos, Dashboard e Lixeira. As três já têm níveis próprios, e com a
   * conversão desta aba ela ficou sem nenhum consumidor.
   *
   * O equivalente hoje é `acordos_escopo_setor` (e `dashboard_escopo_setor`,
   * `lixeira_escopo_setor` nas outras abas) — que é o ponto: a mesma pergunta
   * passa a ter uma resposta por aba, em vez de uma para todas.
   *
   * O teste "as chaves aposentadas não voltaram" a trava fora daqui.
   */
  // As duas regras usam estas chaves desde 05/11/2026: a mesa da regra Cofen
  // saiu do Dashboard e veio para a aba Acordos (`pages/Acordos`). Antes eram
  // só da BookPlay, e o painel da PaguePlay nem as mostrava.
  // Os quatro níveis desta aba. `todos_setores` aqui NÃO acrescenta filtro de
  // setor (a tela não tem um): ele amplia as LISTAS de equipe e de pessoa, de
  // "o meu setor" para "a empresa". Ver `permissoes-escopo.ts`.
  {
    key: 'acordos_escopo_individual', label: 'Acordos: os próprios acordos',
    descricao: 'Ver na lista de acordos os da própria pessoa',
    grupo: 'Acordos', tenants: ['bookplay', 'pagueplay'], padrao: TODOS,
  },
  {
    key: 'acordos_escopo_equipe', label: 'Acordos: acordos da equipe',
    descricao: 'Ver na lista os acordos da equipe, com os atalhos de equipe no topo',
    grupo: 'Acordos', tenants: ['bookplay', 'pagueplay'],
    padrao: { lider: true, elite: true, gerencia: true, ouvidoria: true },
  },
  {
    key: 'acordos_escopo_setor', label: 'Acordos: acordos do setor',
    descricao: 'Ver na lista os acordos de outras pessoas, e a coluna Operador',
    grupo: 'Acordos', tenants: ['bookplay', 'pagueplay'], padrao: LIDERANCA,
  },
  {
    key: 'acordos_escopo_todos_setores', label: 'Acordos: todos os setores',
    descricao: 'Listar equipes e pessoas de qualquer setor nos filtros de Acordos',
    grupo: 'Acordos', tenants: ['bookplay', 'pagueplay'], padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'criar_acordos', label: 'Criar acordo',
    descricao: 'Cadastrar acordo novo',
    grupo: 'Acordos', padrao: TODOS,
  },
  {
    key: 'editar_acordos', label: 'Editar acordo',
    descricao: 'Alterar campos de um acordo existente',
    grupo: 'Acordos', padrao: TODOS,
  },
  {
    key: 'excluir_acordos', label: 'Excluir acordo',
    descricao: 'Mover acordo para a lixeira',
    grupo: 'Acordos', padrao: TODOS,
  },
  {
    key: 'excluir_em_lote', label: 'Excluir em lote',
    descricao: 'Excluir vários acordos de uma vez',
    grupo: 'Acordos', padrao: LIDERANCA,
  },
  {
    key: 'acordos_autorizar_tabulacao', label: 'Autorizar tabulação',
    descricao: 'Digitar usuário e senha para liberar transferência de NR, vínculo EXTRA e duplicados na importação',
    /*
     * Nasce com `PERFIS_AUTORIZADORES` — a lista que estava em `lib/index.ts`.
     *
     * Ela existia porque QUATRO listas diferentes respondiam a mesma pergunta
     * em 2026-08-09, e gerência e elite eram recusadas numa tela e aceitas em
     * outra. A lista única resolveu a divergência; esta chave a torna
     * configurável, que é o passo que faltava.
     *
     * ⚠️ O servidor confere a MESMA chave em `fn_transferir_acordo_nr`. Os dois
     * lados mudam juntos — `20260824200000` os converteu de uma vez.
     */
    grupo: 'Acordos', padrao: LIDERANCA,
  },
  {
    key: 'acordos_autorizar_tornar_direto', label: 'Autorizar: tornar vínculo direto',
    descricao: 'Aprovar o pedido de um acordo EXTRA virar DIRETO — o DIRETO da outra pessoa vai para a lixeira',
    /*
     * Chave própria, e não a de tabulação, a pedido (30/09/2026): quem
     * autoriza transferência não precisa ser quem autoriza inverter um par.
     * O servidor confere a MESMA chave em `fn_pode_tornar_direto`
     * (20260930150000) — desligar aqui tira o botão da gaveta E a execução.
     */
    grupo: 'Acordos', padrao: LIDERANCA,
  },
  {
    key: 'acordos_capturar_erp', label: 'Capturar relatório do ERP',
    descricao: 'Disparar a captura automática do relatório do ERP',
    grupo: 'Acordos', tenants: ['pagueplay'], padrao: {},
  },
  {
    key: 'acordos_campos_admin', label: 'Preencher acordo por imagem (IA/OCR)',
    descricao: 'Enviar, colar ou capturar prints para preencher automaticamente os dados do acordo',
    grupo: 'Acordos', tenants: ['bookplay'], padrao: {},
  },

  // ── Importações ──────────────────────────────────────────────────────────
  {
    key: 'importar_excel', label: 'Importar acordos por planilha',
    descricao: 'Cadastrar acordos em lote a partir de um Excel',
    grupo: 'Importações', padrao: TODOS,
  },
  {
    key: 'importar_analitico', label: 'Importar relatório Analítico',
    descricao: 'Subir o relatório de recebimentos do ERP',
    grupo: 'Importações', padrao: LIDERANCA,
  },
  {
    /*
     * O botão do 994 (a Retenção do Jornada, 27/10/2026). Chave própria porque
     * o relatório é de um setor só: com `importar_analitico` ele aparecia para
     * a liderança de todos. Nasce desligado — liga-se para quem importa a
     * Retenção, por cargo ou por pessoa.
     */
    key: 'importar_analitico_retencao', label: 'Importar 994 · Retenção',
    descricao: 'Ver o botão e subir o relatório 994 da Retenção do Jornada no Analítico',
    grupo: 'Importações', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['importar_analitico'],
      motivo: 'O 994 grava no Analítico: sem «Importar relatório Analítico» o botão aparece e a gravação é recusada.',
    },
  },
  {
    key: 'importar_diario', label: 'Importar Recebimento diário',
    descricao: 'Subir o relatório diário de recebimentos do ERP',
    grupo: 'Importações', padrao: LIDERANCA,
  },
  {
    /*
     * A chave do robô que sobe o relatório 59 de hora em hora.
     *
     * Existe para a conta do robô NÃO precisar ser super_admin. As três portas
     * da importação (`abrir_lote`, `inserir_linhas`, `promover_lote`) passaram
     * a aceitar `fn_user_is_super_admin() OR fn_user_tem(esta chave)`.
     *
     * É EXPLÍCITA, e essa é a parte que importa: promover um lote troca o
     * retrato do mês inteiro, e não é coisa que um cargo deva ganhar junto com
     * outras vinte. Alguém liga nominalmente, para uma conta que existe só para
     * isso — e é o que torna seguro deixar aquela senha num PC de trabalho.
     *
     * Ver `scripts/robo59/README.md`.
     */
    key: 'mestre_importar_automatico', label: 'Importar relatório mestre automaticamente',
    descricao: 'Conta de robô: subir o relatório 59 sem ser super admin. Nada além disso',
    grupo: 'Importações', tenants: ['bookplay'], padrao: {},
  },

  // ── Gestão de pessoas ────────────────────────────────────────────────────
  {
    key: 'ver_usuarios', label: 'Ver usuários',
    descricao: 'Abrir a lista de pessoas da empresa',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: LIDERANCA,
  },
  {
    key: 'usuarios_sub_usuarios', label: 'Aba interna Usuários',
    descricao: 'Abrir a lista de pessoas dentro do módulo Usuários',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: LIDERANCA,
  },
  {
    key: 'ver_setores', label: 'Aba interna Setores',
    descricao: 'Abrir a administração de setores dentro do módulo Usuários',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'ver_equipes', label: 'Ver equipes',
    descricao: 'Abrir a lista de equipes e seus membros',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: LIDERANCA,
  },
  // `ver_operadores` saiu em 31/08/2026, junto com a aba Acompanhamento. Ela
  // liberava o drill-down da lista de operadores daquela aba — "ver informações
  // detalhadas de outras pessoas do setor" era literalmente aquele painel — e
  // nenhum outro código a consultava. Ver 20260831123000.

  // ── Metas ────────────────────────────────────────────────────────────────
  {
    key: 'ver_metas', label: 'Ver metas',
    descricao: 'Abrir a tela de metas, feriados e quartis',
    grupo: 'Metas', padrao: LIDERANCA,
  },
  {
    key: 'ver_comemoracoes', label: 'Aba interna Comemorações',
    descricao: 'Abrir a administração de comemorações dentro do módulo Usuários',
    grupo: 'Gestão de pessoas', padrao: { diretoria: true },
  },

  // ── Filtros e visão ──────────────────────────────────────────────────────
  /*
   * `ver_todos_setores` foi APOSENTADA na fase 6a — a última das seis chaves
   * globais de escopo.
   *
   * O último consumidor era `useAnalytics`, que serve o Dashboard e o Painel
   * Diretoria ao mesmo tempo. Enquanto ela existia, "enxergar além do próprio
   * setor" era uma resposta só para as duas telas — e para Acordos, Analítico,
   * Lixeira e Painel Líder antes delas.
   *
   * O equivalente hoje é `<aba>_escopo_todos_setores`, uma por aba.
   *
   * O teste "as chaves aposentadas não voltaram" a trava fora daqui.
   */
  /*
   * Ações de gestão, uma por lista de cargo que vivia dentro de uma policy.
   *
   * Cada uma nasce EXATAMENTE com quem já podia — nada muda no dia em que
   * entram. O que muda é que passam a ser interruptor: até aqui, "quem exclui
   * uma equipe" estava escrito em SQL e só mudava com migration.
   *
   * Não dava para reaproveitar as chaves antigas: `editar_equipes` está ligada
   * para seis cargos e a exclusão era só do administrador. Ligar uma na outra
   * teria concedido exclusão em massa sem ninguém pedir.
   */
  {
    key: 'administrar_sistema', label: 'Administrar o sistema',
    descricao: 'Editar o painel de permissões, a fila de Tickets e ver o monitoramento de uso',
    grupo: 'Ações específicas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'comemoracoes_gerenciar', label: 'Comemorações: criar e editar',
    descricao: 'Montar e apagar comemorações e a mídia delas',
    grupo: 'Ações específicas', padrao: { diretoria: true },
  },
  {
    key: 'usuarios_administrar', label: 'Usuários: administrar contas',
    descricao: 'Criar, excluir e editar qualquer pessoa, inclusive de outros setores',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'usuarios_editar_do_setor', label: 'Usuários: editar quem é do meu setor',
    descricao: 'Alterar dados das pessoas do próprio setor, sem alcançar administradores',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: { lider: true, elite: true, gerencia: true },
  },

  /*
   * ── O que se pode editar, campo a campo ───────────────────────────────────
   *
   * As duas chaves acima respondem QUEM eu alcanço — qualquer um
   * (`usuarios_administrar`) ou só a minha gente (`usuarios_editar_do_setor`).
   * Nenhuma das duas responde O QUE eu posso mexer nessa pessoa.
   *
   * Até 06/09/2026 isso estava decidido no código: nome, login e foto abriam
   * para quem conseguisse abrir a janela; cargo e senha exigiam
   * `usuarios_administrar`; e excluir não checava nada. Quem quisesse um líder
   * que corrige nome mas não troca login não tinha como pedir isso.
   *
   * Cada campo passa a ter a própria chave. Todas dependem de haver edição —
   * `depende` aceita OR, e a lista é «alcanço qualquer um OU alcanço o meu
   * setor»: sem nenhuma das duas a janela nem abre, e a chave ficaria ligada
   * sem onde agir.
   *
   * Estas chaves são a autoridade sobre o que a janela deixa mexer. Onde o
   * servidor ainda confere CARGO em vez de chave — `api/alterar-senha.ts` e
   * `fn_admin_delete_user` — isso é dívida a converter, não a regra: ver a
   * auditoria de 06/09/2026 e a migration `20260906120000`, que semeia estas
   * chaves a partir do comportamento anterior. Sem a migration, todo cargo
   * não-administrador abriria a janela sem campo nenhum.
   */
  {
    key: 'usuarios_editar_nome', label: 'Usuários: editar o nome',
    descricao: 'Corrigir o nome da pessoa na janela de edição',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    depende: {
      chaves: ['usuarios_administrar', 'usuarios_editar_do_setor'],
      motivo: 'É preciso poder editar alguém para poder editar um campo dele.',
    },
    padrao: LIDERANCA,
  },
  {
    key: 'usuarios_editar_login', label: 'Usuários: editar o login',
    descricao: 'Alterar o nome de usuário com que a pessoa entra no sistema',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    depende: {
      chaves: ['usuarios_administrar', 'usuarios_editar_do_setor'],
      motivo: 'É preciso poder editar alguém para poder editar um campo dele.',
    },
    padrao: LIDERANCA,
  },
  {
    key: 'usuarios_editar_foto', label: 'Usuários: trocar a foto',
    descricao: 'Enviar, recortar e remover a foto de perfil de outra pessoa',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    depende: {
      chaves: ['usuarios_administrar', 'usuarios_editar_do_setor'],
      motivo: 'É preciso poder editar alguém para poder trocar a foto dele.',
    },
    padrao: LIDERANCA,
  },
  {
    key: 'usuarios_editar_cargo', label: 'Usuários: mudar o cargo',
    descricao: 'Escolher o cargo de outra pessoa — o que ela passa a poder fazer',
    /*
     * Mudar cargo é dar ou tirar poder, e por isso nasce só para quem
     * administra contas. A RLS do líder (`perfis_lider_update`) NÃO barra a
     * coluna `perfil` — ela só proíbe virar administrador —, então esta chave é
     * hoje a única coisa entre um líder e promover a própria gente. Ligue com
     * intenção.
     */
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    depende: {
      chaves: ['usuarios_administrar', 'usuarios_editar_do_setor'],
      motivo: 'É preciso poder editar alguém para poder mudar o cargo dele.',
    },
    padrao: {},
  },
  {
    key: 'usuarios_redefinir_senha', label: 'Usuários: redefinir a senha',
    descricao: 'Definir uma nova senha para outra pessoa (a atual nunca é exibida)',
    /*
     * ⚠️ `api/alterar-senha.ts` confere o CARGO no servidor, não esta chave:
     * hoje só `administrador` e `super_admin` passam. Ligar isto para gerência
     * abre o campo na tela e o servidor devolve 403. A migration
     * `20260906120000` não alcança esse arquivo — é código, não banco.
     */
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    depende: {
      chaves: ['usuarios_administrar', 'usuarios_editar_do_setor'],
      motivo: 'É preciso poder editar alguém para poder redefinir a senha dele.',
    },
    padrao: {},
  },
  {
    key: 'usuarios_excluir', label: 'Usuários: excluir a conta',
    descricao: 'Apagar a conta e as tabulações da pessoa — sem desfazer',
    /*
     * Não existia chave nenhuma: o botão aparecia para qualquer um que
     * conseguisse abrir a janela, inclusive um líder — que então tomava um
     * 42501 do banco. Oferecer o que não se pode fazer é o mesmo defeito da
     * chave ligada sem onde agir, só que pelo avesso.
     *
     * ⚠️ `fn_admin_delete_user` também confere lista de cargo fixa
     * (`administrador`/`super_admin`) em vez desta chave. Ver a auditoria.
     */
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    depende: {
      chaves: ['usuarios_administrar', 'usuarios_editar_do_setor'],
      motivo: 'É preciso poder editar alguém para poder excluir a conta dele.',
    },
    padrao: {},
  },
  {
    key: 'usuarios_transferir', label: 'Usuários: transferir de setor ou empresa',
    descricao: 'Abrir e concluir transferências de pessoas',
    grupo: 'Gestão de pessoas',
    /*
     * A chave que ficou ligada e inerte.
     *
     * Ela liga por padrão para líder, elite, gerência e diretoria. Mas a única
     * porta da transferência morava dentro da aba Setores, e `ver_setores` liga
     * só para gerência e diretoria — líder e elite tinham a permissão e NENHUM
     * lugar onde exercê-la. Uma chave alcançável no painel que não agia em tela
     * nenhuma; ninguém descobria porque não havia erro para ver.
     *
     * Em 06/09/2026 a transferência mudou de endereço: virou ação de linha na
     * lista de pessoas, dentro da aba Usuários. Daí a dependência abaixo — é a
     * aba onde ela agora tem onde agir.
     */
    depende: {
      chaves: ['usuarios_sub_usuarios'],
      motivo: 'A aba interna Usuários precisa estar ligada: a transferência é uma ação da lista de pessoas.',
    },
    produtos: TODA_OPERACAO, padrao: { lider: true, elite: true, gerencia: true, diretoria: true },
  },
  {
    key: 'usuarios_ver_administradores', label: 'Usuários: enxergar contas de administrador',
    descricao: 'Mostrar as contas de administrador e super admin na lista de pessoas',
    /*
     * Outro EIXO, e não outro nível de escopo.
     *
     * «Até onde eu vejo» (setor × empresa) é `usuarios_escopo_*`. «Quem eu
     * vejo» é esta chave. Juntar as duas foi o que produziu o filtro atual, em
     * que ampliar o alcance de um cargo revelava as contas de administração
     * sem ninguém ter decidido isso.
     */
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'usuarios_desfazer_transferencia', label: 'Usuários: desfazer transferência',
    descricao: 'Reverter uma transferência de setor ou empresa já concluída',
    // O histórico com o desfazer fica ao lado do botão que transfere — mudou de
    // aba junto com ele. Sem transferir não há o que desfazer.
    depende: {
      chaves: ['usuarios_transferir'],
      motivo: 'O desfazer vive no histórico ao lado da transferência.',
    },
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'setores_criar_editar', label: 'Setores: criar e editar',
    descricao: 'Criar setores e alterar nome, descrição e demais dados',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'setores_ativar_desativar', label: 'Setores: ativar e desativar',
    descricao: 'Alterar a situação ativa de um setor',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'setores_reordenar', label: 'Setores: alterar ordem',
    descricao: 'Reordenar os cards de setores na tela',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO,
    padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'acesso_multiempresa_permitido', label: 'Acesso às duas operações',
    descricao: 'Cargo que pode receber a chave de multiempresa e alternar entre BookPlay e PaguePlay',
    /*
     * Esta chave habilita o CARGO. Quem de fato alterna é quem também tem a
     * flag `acesso_multiempresa` no próprio cadastro — são duas travas, e a
     * segunda continua sendo por pessoa.
     *
     * `administrador` responde `true` aqui por acesso total, e isso é um ganho
     * declarado em `20260824200000`: antes o seletor exigia gerência ou
     * diretoria, e um administrador com a flag ligada não via as duas empresas.
     */
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'equipes_criar_editar', label: 'Equipes: criar e editar',
    descricao: 'Criar equipes novas e alterar as existentes',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: { lider: true, elite: true, gerencia: true },
  },
  {
    key: 'equipes_excluir', label: 'Equipes: excluir',
    descricao: 'Apagar uma equipe inteira',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: {},
  },
  {
    key: 'equipes_gerenciar_composicao', label: 'Equipes: gerenciar composição',
    descricao: 'Definir líderes da equipe e clonar operadores de outros setores',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: { lider: true, gerencia: true },
  },
  {
    key: 'metas_editar', label: 'Metas: criar e editar',
    descricao: 'Definir e alterar metas de setor, equipe e operador',
    grupo: 'Metas', padrao: { lider: true, elite: true, gerencia: true },
  },
  {
    key: 'metas_excluir', label: 'Metas: excluir',
    descricao: 'Apagar uma meta já definida',
    grupo: 'Metas', padrao: {},
  },
  {
    key: 'metas_editar_dias_uteis', label: 'Metas: editar dias úteis e quartis',
    descricao: 'Alterar a configuração mensal de dias úteis, feriados e faixas de quartil',
    grupo: 'Metas', padrao: { lider: true },
  },
  {
    key: 'metas_excluir_dias_uteis', label: 'Metas: excluir a configuração do mês',
    descricao: 'Apagar a configuração mensal de dias úteis e quartis',
    grupo: 'Metas', padrao: {},
  },
  /*
   * Comissão por meta (migration 20260911190000). Três chaves e não uma: ver a
   * comissão da equipe, configurar os percentuais e confirmar que o setor bateu
   * a meta são decisões de pessoas diferentes — e as duas últimas mexem em
   * dinheiro, por isso nascem só na gerência.
   */
  {
    key: 'metas_comissao_ver', label: 'Metas: ver comissão',
    descricao: 'Abrir a aba Comissão da tela de Metas e consultar a comissão dos operadores',
    grupo: 'Metas', padrao: { lider: true, elite: true, gerencia: true },
  },
  {
    key: 'metas_comissao_editar', label: 'Metas: configurar comissão',
    descricao: 'Definir percentuais, regras e exceções da comissão do mês, e importar o mês anterior',
    grupo: 'Metas', padrao: { gerencia: true },
  },
  {
    key: 'metas_comissao_confirmar_setor', label: 'Metas: confirmar meta do setor na comissão',
    descricao: 'Confirmar ou desfazer que o setor bateu a meta, o que liga o benefício da comissão',
    grupo: 'Metas', padrao: { gerencia: true },
  },
  {
    key: 'usuarios_escopo_setor', label: 'Usuários: pessoas do próprio setor',
    descricao: 'Ver na gestão de pessoas quem é do setor da própria pessoa',
    grupo: 'Gestão de pessoas', produtos: TODA_OPERACAO, padrao: TODOS,
  },
  {
    key: 'usuarios_escopo_todos_setores', label: 'Usuários: pessoas de todos os setores',
    descricao: 'Ver na gestão de pessoas quem é de qualquer setor da empresa',
    grupo: 'Gestão de pessoas',
    produtos: TODA_OPERACAO, padrao: { gerencia: true, diretoria: true, ouvidoria: true },
  },
  {
    key: 'painel_diretoria_escopo_setor', label: 'Painel Diretoria: o próprio setor',
    descricao: 'Ver no Painel Diretoria os números do setor da própria pessoa',
    grupo: 'Painel Diretoria', padrao: { gerencia: true },
  },
  {
    key: 'painel_diretoria_escopo_todos_setores', label: 'Painel Diretoria: todos os setores',
    descricao: 'Ver no Painel Diretoria a empresa inteira, com o filtro de setor disponível',
    grupo: 'Painel Diretoria', padrao: { diretoria: true },
  },
  /*
   * `painel_diretoria_definir_carteira` (20261003170000) saiu no dia seguinte
   * (20261004120000): definir cidade e regra de carteira sem setor ficou só
   * com o super admin, a pedido do Cleber. Ficar no catálogo seria um toggle
   * que liga e não muda nada.
   */
  /*
   * `ver_analiticos_global` foi APOSENTADA na fase 4.
   *
   * Ela tinha um consumidor só, `veTodosOsSetores`, que respondia por cinco
   * telas ao mesmo tempo. Com o Analítico ganhando escopo próprio, a função
   * saiu e a chave ficou sem ninguém para perguntar por ela — um toggle que
   * liga, desliga e não muda nada. Quem decide agora é
   * `analitico_escopo_todos_setores`, e o Dashboard tem o dele.
   *
   * O teste "as chaves aposentadas não voltaram" a trava fora daqui.
   */
  /*
   * `filtrar_por_setor` e `filtrar_por_equipe` foram APOSENTADAS na fase 3b.
   *
   * Elas eram globais e tinham um consumidor cada, os dois no Dashboard. Com
   * o filtro único, quem decide se a linha de setor ou de equipe aparece são
   * os níveis daquela aba — `dashboard_escopo_setor` e `_equipe`. Manter as
   * antigas no catálogo criaria dois toggles que ligam, desligam e não mudam
   * nada, que é o defeito que estes testes existem para impedir.
   *
   * O teste "as chaves aposentadas não voltaram" as trava fora daqui.
   */
  {
    key: 'filtrar_por_usuario', label: 'Filtrar por pessoa',
    descricao: 'Usar o filtro de pessoa nas listagens e painéis',
    grupo: 'Filtros e visão', padrao: LIDERANCA,
  },

  // ── Lixeira ──────────────────────────────────────────────────────────────
  // A primeira aba com escopo próprio. Antes, o alcance dela vinha de
  // `ver_acordos_gerais` — a mesma chave que decidia Acordos e Dashboard, então
  // mexer numa mexia nas três. Agora a Lixeira responde só pelas chaves abaixo.
  //
  // Os quatro níveis são independentes: ligar e desligar cada um faz a opção
  // aparecer ou sumir do filtro da aba. Ver `permissoes-escopo.ts`.
  {
    key: 'lixeira_escopo_individual', label: 'Lixeira: os próprios acordos',
    descricao: 'Ver na lixeira os acordos excluídos pela própria pessoa',
    grupo: 'Lixeira', padrao: TODOS,
  },
  {
    key: 'lixeira_escopo_equipe', label: 'Lixeira: acordos da equipe',
    descricao: 'Ver na lixeira os acordos excluídos pela equipe',
    grupo: 'Lixeira', padrao: LIDERANCA,
  },
  {
    key: 'lixeira_escopo_setor', label: 'Lixeira: acordos do setor',
    descricao: 'Ver na lixeira os acordos excluídos no setor inteiro',
    grupo: 'Lixeira', padrao: LIDERANCA,
  },
  {
    key: 'lixeira_escopo_todos_setores', label: 'Lixeira: todos os setores',
    descricao: 'Ver na lixeira os acordos excluídos em qualquer setor da empresa',
    grupo: 'Lixeira', padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'lixeira_restaurar', label: 'Restaurar da lixeira',
    descricao: 'Devolver um acordo excluído para a lista',
    grupo: 'Lixeira', padrao: TODOS,
  },
  {
    key: 'lixeira_limpar', label: 'Esvaziar a lixeira',
    descricao: 'Apagar de vez tudo que está na lixeira',
    grupo: 'Lixeira', padrao: TODOS,
  },

  // ── Painel Líder ─────────────────────────────────────────────────────────
  // Segunda aba a sair do escopo global. O alcance vinha de
  // `veTodosOsSetores`, que decidia por CARGO (diretoria e admin sempre) ou
  // pelas chaves globais. Agora vem daqui — o que torna configurável o que
  // antes era fixo no código para a diretoria.
  {
    key: 'painel_lider_escopo_setor', label: 'Painel Líder: o próprio setor',
    descricao: 'Ver no Painel Líder os dados do setor da própria pessoa',
    grupo: 'Painel Líder', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
  },
  {
    key: 'painel_lider_escopo_todos_setores', label: 'Painel Líder: todos os setores',
    descricao: 'Ver no Painel Líder qualquer setor, com o filtro de setor disponível',
    grupo: 'Painel Líder', produtos: COBRANCA_E_COMERCIAL, padrao: { diretoria: true },
  },
  // `painel_lider_sub_acompanhamento` saiu daqui em 31/08/2026, junto com a aba
  // que ela abria. A chave continua nos JSONBs de cargos_permissoes — apagá-la
  // de lá exigiria migrar empresa por empresa para desligar uma permissão que
  // já não tem efeito nenhum. Fora do catálogo, ela some do Admin → Cargos.
  {
    key: 'painel_lider_sub_desempenho_equipes', label: 'Painel Líder: Desempenho Equipes',
    descricao: 'Abrir a aba interna de desempenho por equipe',
    grupo: 'Painel Líder', padrao: LIDERANCA,
  },
  {
    key: 'painel_lider_sub_quartis', label: 'Painel Líder: Quartis',
    descricao: 'Abrir a aba interna de quartis por operador',
    grupo: 'Painel Líder', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
  },
  {
    key: 'painel_lider_sub_grafico_recebimento', label: 'Painel Líder: Gráfico recebimento',
    descricao: 'Abrir a aba interna do gráfico de recebimento',
    grupo: 'Painel Líder', padrao: LIDERANCA,
  },
  /*
   * Agendados (23/11/2026): a agenda dos acordos por vencimento, pessoa a
   * pessoa. Nasce ligada para a liderança, como as outras abas do painel; o
   * alcance é o do próprio Painel Líder (`painel_lider_escopo_*`) e a RLS de
   * `acordos`. Migration 20261123230000.
   */
  {
    key: 'painel_lider_sub_agendados', label: 'Painel Líder: Agendados',
    descricao: 'Abrir a aba interna dos acordos agendados por pessoa: hoje, amanhã, próximos dias e conversão',
    grupo: 'Painel Líder', padrao: LIDERANCA,
  },
  /*
   * Plantão das Elites do Receptivo (19/09/2026): o recebimento hora a hora da
   * dupla de plantão, com o botão de copiar a imagem para o WhatsApp.
   *
   * Nasce SÓ no cargo Elite. A gerência fica de fora pelo cargo porque o pedido
   * é «só a gerência do Receptivo», e cargo não tem setor: a migration
   * 20260919100000 liga a chave por exceção em quem é gerência no setor das
   * Elites. Os dados vêm de `fn_elite_plantao_hora`, que cobra a mesma chave.
   */
  {
    key: 'painel_lider_sub_elite', label: 'Painel Líder: Plantão Elite',
    descricao: 'Abrir a aba do plantão das Elites: recebimento da dupla hora a hora, com cópia em imagem',
    grupo: 'Painel Líder', tenants: ['bookplay'], padrao: { elite: true },
  },
  /*
   * Ajuste manual de recebimento — correção TEMPORÁRIA do relatório do ERP.
   *
   * As três nascem no painel porque é a regra permanente do projeto: toda
   * ferramenta nova é governada por chave. O pedido diz que "o líder não
   * precisa de permissão nenhuma", e as duas coisas convivem — `_lancar` nasce
   * LIGADA para a liderança inteira, então ninguém precisa ligar nada, e mesmo
   * assim dá para desligar sem deploy no dia em que o ERP for consertado.
   */
  {
    key: 'painel_lider_sub_ajuste_recebimento', label: 'Painel Líder: Ajuste de recebimento',
    descricao: 'Abrir a aba interna de ajuste manual de recebimento (correção temporária)',
    grupo: 'Painel Líder', padrao: LIDERANCA,
  },
  {
    key: 'ajuste_recebimento_lancar', label: 'Lançar ajuste de recebimento',
    descricao: 'Criar, atualizar e apagar o card de recebimento de quem você supervisiona',
    grupo: 'Ações específicas', padrao: LIDERANCA,
    depende: {
      chaves: ['painel_lider_sub_ajuste_recebimento'],
      motivo: 'O formulário de lançamento vive dentro da aba de Ajuste de recebimento, no Painel Líder.',
    },
  },
  {
    key: 'ajuste_recebimento_administrar', label: 'Administrar ajustes de recebimento',
    descricao: 'Ver e editar os cards de TODA a empresa, e não só os de quem você supervisiona',
    grupo: 'Ações específicas', padrao: {},
  },
  /*
   * Configurar desafios.
   *
   * Nasce em `{}` (ninguém) e não é esquecimento: `administrador` e
   * `super_admin` recebem `true` por regra do resolvedor, então a
   * administração já funciona e qualquer outra pessoa precisa ser habilitada
   * nominalmente. Quem configura decide meta e prêmio de uma disputa — é a
   * decisão certa para essa chave.
   *
   * É ela que a RLS de `public.desafios` consulta (migration 20260823170000);
   * a tela apenas esconde o botão.
   */
  /*
   * Configurar a campanha DO PRÓPRIO SETOR.
   *
   * Nasce para a liderança: é o pedido, e o alcance dela já é o setor em todo
   * o resto do sistema. Quem tem esta chave só alcança desafios com
   * `setorId` igual ao setor dele — e a RLS confere isso nas DUAS pontas do
   * UPDATE, para que ninguém pegue a campanha do próprio setor e a reescreva
   * como sendo de outro.
   */
  {
    key: 'desafios_configurar_setor', label: 'Configurar desafios do próprio setor',
    descricao: 'Criar, editar e encerrar as gincanas do setor a que a pessoa pertence',
    grupo: 'Ações específicas', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
    depende: {
      chaves: ['analitico_sub_desafios'],
      motivo: 'A tela de configuracao vive dentro da aba Desafios, no Analitico.',
    },
  },
  {
    key: 'desafios_configurar', label: 'Configurar desafios',
    descricao: 'Criar, editar, ativar e encerrar as gincanas da aba Desafios',
    grupo: 'Ações específicas', produtos: COBRANCA_E_COMERCIAL, padrao: {},
    depende: {
      chaves: ['analitico_sub_desafios'],
      motivo: 'A tela de configuracao vive dentro da aba Desafios, no Analitico.',
    },
  },
  /*
   * Apagar uma campanha.
   *
   * Separada de `desafios_configurar` porque encerrar e apagar são decisões
   * diferentes: encerrar guarda o ranking final como histórico, apagar some
   * com o resultado de uma disputa que já aconteceu. Nasce em ninguém —
   * `administrador` e `super_admin` recebem `true` por regra do resolvedor.
   */
  {
    key: 'desafios_excluir', label: 'Excluir desafios',
    descricao: 'Apagar de vez uma gincana e o histórico dela — encerrar é outra coisa',
    grupo: 'Ações específicas', produtos: COBRANCA_E_COMERCIAL, padrao: {},
    depende: {
      chaves: ['analitico_sub_desafios'],
      motivo: 'A acao vive dentro da aba Desafios, no Analitico.',
    },
  },
  /*
   * Montar campanha que cruza as duas operações.
   *
   * É o que permite pôr Play 4 e Cofen no mesmo ranking. Nominal por natureza:
   * quem tem esta chave define meta e prêmio para gente de uma empresa que não
   * é a dele.
   */
  {
    key: 'desafios_multiempresa', label: 'Desafios entre empresas',
    descricao: 'Montar uma gincana que junta setores das duas operações no mesmo ranking',
    grupo: 'Ações específicas', padrao: {},
    depende: {
      chaves: ['desafios_configurar'],
      motivo: 'e uma ampliacao de quem ja configura campanha.',
    },
  },

  // ── Dashboard ────────────────────────────────────────────────────────────
  // O Dashboard NÃO tem chave de aba, e isso é deliberado: ele é a rota `/`,
  // para onde o login e três redirecionamentos de `ProtectedRoute` apontam.
  // Um interruptor aqui trancaria a pessoa fora do app. Ver
  // `permissoes-escopo.ts`.
  {
    key: 'dashboard_escopo_individual', label: 'Dashboard: os próprios dados',
    descricao: 'Ver no Dashboard os acordos da própria pessoa',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: TODOS,
  },
  {
    key: 'dashboard_escopo_equipe', label: 'Dashboard: dados da equipe',
    descricao: 'Ver no Dashboard os acordos da equipe, com o filtro de equipe',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
  },
  /*
   * Qualificador do nível `equipe`, e não um quinto nível.
   *
   * `dashboard_escopo_equipe` responde «enxerga equipe?»; esta responde «qual
   * equipe?». Sem ela, ligar o alcance de equipe num operador entregava todas
   * as equipes do setor — mais do que ele precisa para acompanhar a própria.
   *
   * NÃO entra em `ABAS_COM_ESCOPO`: aquele registro descreve a escada
   * individual → equipe → setor → todos, e `fn_user_escopo()` no banco lê os
   * quatro nomes por composição (`dashboard_escopo_` + nível). Um quinto nome
   * ali viraria um peso que não existe.
   *
   * Só decide alguma coisa quando `equipe` é o teto da pessoa: quem alcança o
   * setor já alcança todas as equipes dele, por definição.
   */
  {
    key: 'dashboard_escopo_equipe_todas', label: 'Dashboard: todas as equipes',
    descricao: 'Com o alcance de equipe, ver qualquer equipe do setor — desligada, só as equipes de que a pessoa participa',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
    depende: {
      chaves: ['dashboard_escopo_equipe'],
      motivo: 'Ela qualifica o alcance de equipe; sem ele nao ha equipe nenhuma para ampliar',
    },
  },
  {
    key: 'dashboard_escopo_setor', label: 'Dashboard: dados do setor',
    descricao: 'Ver no Dashboard os acordos do setor inteiro',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
  },
  {
    key: 'dashboard_escopo_todos_setores', label: 'Dashboard: todos os setores',
    descricao: 'Ver no Dashboard qualquer setor, com o filtro de setor disponível',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: { gerencia: true, diretoria: true },
  },
  /*
   * O alcance do painel Desempenho do Dia, 13/10/2026.
   *
   * Separado do alcance do Dashboard de propósito: o operador da BookPlay tem
   * `dashboard_escopo_setor` e `_equipe`, e com eles o painel do dia mostrava
   * o recebimento da equipe, quando o que ele quer ver é o próprio. Com chaves
   * próprias, estreitar o painel não estreita o Dashboard. Os padrões repetem
   * os do Dashboard; a migration 20261013180000 copia o valor que cada cargo
   * já tinha lá, menos no operador, que nasce só com o individual.
   */
  {
    key: 'desempenho_dia_escopo_individual', label: 'Desempenho do Dia: os próprios números',
    descricao: 'Ver no painel Desempenho do Dia o recebimento da própria pessoa',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: TODOS,
  },
  {
    key: 'desempenho_dia_escopo_equipe', label: 'Desempenho do Dia: a equipe',
    descricao: 'Ver no painel Desempenho do Dia o recebimento das equipes que a pessoa lidera',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
  },
  {
    key: 'desempenho_dia_escopo_setor', label: 'Desempenho do Dia: o setor',
    descricao: 'Ver no painel Desempenho do Dia o recebimento do setor inteiro, com o seletor de equipe',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
  },
  {
    key: 'desempenho_dia_escopo_todos_setores', label: 'Desempenho do Dia: a empresa',
    descricao: 'Ver no painel Desempenho do Dia o recebimento da empresa inteira',
    grupo: 'Dashboard', produtos: COBRANCA_E_COMERCIAL, padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'dashboard_comissao', label: 'Dashboard: ver a própria comissão',
    descricao: 'Card de comissão e a tela Ver comissão no próprio Dashboard',
    grupo: 'Dashboard', padrao: TODOS,
  },

  // ── Analítico ────────────────────────────────────────────────────────────
  // Quarta aba a sair do escopo global, e a que encerra `veTodosOsSetores`.
  //
  // Os padrões abaixo reproduzem o que o CARGO decidia no código: a visão
  // individual era de quem não é liderança (mais o elite, que alterna), a
  // visão de setor era da liderança inteira — `ouvidoria` incluída, porque ela
  // está em `PERFIS_LIDER` — e o alcance total vinha das duas chaves globais.
  {
    key: 'analitico_escopo_individual', label: 'Analítico: os próprios números',
    descricao: 'Ver no Analítico o recebimento da própria pessoa',
    grupo: 'Analítico', padrao: { operador: true, elite: true },
  },
  {
    key: 'analitico_escopo_setor', label: 'Analítico: o próprio setor',
    descricao: 'Ver no Analítico o recebimento do setor inteiro, operador a operador',
    grupo: 'Analítico',
    padrao: { lider: true, elite: true, gerencia: true, ouvidoria: true, diretoria: true },
  },
  {
    key: 'analitico_escopo_todos_setores', label: 'Analítico: todos os setores',
    descricao: 'Ver no Analítico qualquer setor, com o filtro de setor disponível',
    grupo: 'Analítico', padrao: { gerencia: true, diretoria: true },
  },
  // Abas internas primárias — a régua de cima da tela.
  {
    key: 'analitico_sub_analitico', label: 'Analítico: aba Analítico',
    descricao: 'Abrir a aba interna do relatório analítico mensal',
    grupo: 'Analítico', padrao: TODOS,
  },
  {
    key: 'analitico_sub_recebimento_diario', label: 'Analítico: Recebimento diário',
    descricao: 'Abrir a aba interna do recebimento do dia',
    grupo: 'Analítico', padrao: TODOS,
  },
  /*
   * Ranking de quitação (06/10/2026) — os 6 que mais quitaram no mês.
   *
   * Duas travas, como os Desafios: esta chave decide por CARGO, e
   * `ranking_quitacao_setores` (Configurações → Geral) decide em que SETOR a
   * aba existe. Nasce para todos os cargos: o ranking é para quem disputa.
   */
  {
    key: 'analitico_sub_ranking_quitacao', label: 'Analítico: Ranking de quitação',
    descricao: 'Abrir a aba do top 10 de quitação do mês (prêmio até o 6º), nos setores habilitados',
    grupo: 'Analítico', padrao: TODOS,
  },
  {
    key: 'ranking_quitacao_importar', label: 'Ranking de quitação: importar',
    descricao: 'Subir o relatório mensal de parcelas pagas que alimenta o Ranking de quitação',
    grupo: 'Analítico', padrao: LIDERANCA,
    depende: {
      chaves: ['analitico_sub_ranking_quitacao'],
      motivo: 'o botão de importar mora dentro da aba.',
    },
  },
  {
    key: 'ranking_quitacao_configurar', label: 'Ranking de quitação: configurar',
    descricao: 'Escolher os setores que têm o Ranking de quitação e os prêmios de cada posição',
    grupo: 'Analítico', padrao: {},
  },
  /*
   * 12/11/2026: o líder configura o ranking do PRÓPRIO setor, na aba — quem
   * disputa, o que conta, prêmios e destaques. Ligar/desligar o setor continua
   * com a chave de cima. O banco confere o setor (20261112220000).
   */
  {
    key: 'ranking_quitacao_configurar_setor', label: 'Ranking de quitação: configurar o do próprio setor',
    descricao: 'Na aba do ranking, mudar quem disputa, o que conta, os prêmios e os destaques do seu setor',
    grupo: 'Analítico', padrao: { lider: true, gerencia: true },
    depende: {
      chaves: ['analitico_sub_ranking_quitacao'],
      motivo: 'o botão de configurar mora dentro da aba.',
    },
  },
  /*
   * Desafios — a aba das gincanas internas.
   *
   * Nasce ligada para todo mundo porque uma gincana existe para ser vista por
   * quem disputa: um placar que só a liderança enxerga não motiva ninguém, e
   * "Sua corrida" (§22 do pedido) é escrita para o operador.
   *
   * É por esta chave, e não por uma regra nova de escopo, que uma operação
   * encerra o placar público — desligá-la para um cargo tira a aba dele sem
   * tocar em nada do Analítico.
   */
  {
    key: 'analitico_sub_desafios', label: 'Analítico: Desafios',
    descricao: 'Abrir a aba interna das gincanas, com ranking individual e por equipe',
    grupo: 'Analítico', produtos: COBRANCA_E_COMERCIAL, padrao: TODOS,
  },
  /*
   * O ALCANCE dentro da aba de Desafios.
   *
   * `analitico_sub_desafios` decide se a aba existe; estas quatro decidem
   * QUAIS campanhas aparecem nela. São um OU, do menor para o maior: quem tem
   * setor vê o setor e, de quebra, tudo o que já veria por equipe e por
   * participação própria.
   *
   * O desenho é o mesmo de `dashboard_escopo_*` e existe pelo mesmo motivo:
   * uma régua que a operação lê como "quanto eu enxergo" precisa estar no
   * painel de Cargos, e não escrita numa policy.
   *
   * Quem responde a elas é `fn_desafio_no_meu_alcance` (20260903500000), na RLS
   * de `public.desafios` — esconder card é conveniência; quem recusa a linha é
   * o banco.
   */
  {
    key: 'desafios_escopo_individual', label: 'Desafios: as campanhas em que disputo',
    descricao: 'Ver na aba Desafios as gincanas em que a própria pessoa está incluída',
    grupo: 'Analítico', produtos: COBRANCA_E_COMERCIAL, padrao: TODOS,
    depende: {
      chaves: ['analitico_sub_desafios'],
      motivo: 'e o alcance DENTRO da aba — sem a aba nao ha o que recortar.',
    },
  },
  {
    key: 'desafios_escopo_equipe', label: 'Desafios: as campanhas da equipe',
    descricao: 'Ver as gincanas que alcançam alguma equipe da pessoa, mesmo sem ela disputar',
    grupo: 'Analítico', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
    depende: {
      chaves: ['analitico_sub_desafios'],
      motivo: 'e o alcance DENTRO da aba — sem a aba nao ha o que recortar.',
    },
  },
  {
    key: 'desafios_escopo_setor', label: 'Desafios: as campanhas do setor',
    descricao: 'Ver as gincanas que alcançam o setor da pessoa — da liderança à gerência',
    grupo: 'Analítico', produtos: COBRANCA_E_COMERCIAL, padrao: LIDERANCA,
    depende: {
      chaves: ['analitico_sub_desafios'],
      motivo: 'e o alcance DENTRO da aba — sem a aba nao ha o que recortar.',
    },
  },
  {
    key: 'desafios_escopo_todos_setores', label: 'Desafios: todos os setores',
    descricao: 'Ver todas as gincanas de todos os setores das empresas que a pessoa alcança',
    grupo: 'Analítico', produtos: COBRANCA_E_COMERCIAL, padrao: { diretoria: true },
    depende: {
      chaves: ['analitico_sub_desafios'],
      motivo: 'e o alcance DENTRO da aba — sem a aba nao ha o que recortar.',
    },
  },
  // Abas internas secundárias — a régua de dentro da visão de setor.
  {
    key: 'analitico_sub_por_operador', label: 'Analítico: Por operador',
    descricao: 'Abrir a aba interna com o recebimento operador a operador',
    grupo: 'Analítico', padrao: TODOS,
    depende: {
      chaves: ['analitico_escopo_setor', 'analitico_escopo_todos_setores'],
      motivo: 'vive na visao de setor — com «so os proprios» a tela abre a lista individual, que nao tem regua de abas',
    },
  },
  /*
   * A aba de formas vale nos DOIS alcances, e por isso não depende de nenhum.
   *
   * Ela dependia de `analitico_escopo_setor`/`analitico_escopo_todos_setores`,
   * com o motivo de que «vive na visao de setor». Era verdade sobre a tela e
   * falso sobre a pergunta: quem quisesse mostrar ao operador por onde entrou o
   * dinheiro DELE tinha de lhe entregar o setor inteiro junto, porque a aba só
   * existia na régua de `AnaliticoLider`. Uma chave que só se liga pagando um
   * alcance que não se queria dar não é uma chave — é um pedágio.
   *
   * `AnaliticoOperador` passou a montar a mesma aba em modo individual
   * (09/09/2026), e o alcance dos dados nunca esteve aqui: quem recorta é
   * `fn_user_escopo_analitico()` no servidor, com piso «só as minhas linhas».
   * Ligada sozinha, esta chave mostra ao operador as formas dele. Ligada junto
   * com o escopo de setor, mostra as do setor. A chave responde «você vê esta
   * aba»; o escopo responde «sobre quem» — duas perguntas, dois controles.
   */
  {
    key: 'analitico_sub_formas_pagamento', label: 'Analítico: Formas de pagamento',
    descricao: 'Abrir a aba de Pix, boleto e cartão por período — no alcance que a pessoa já tem',
    grupo: 'Analítico', padrao: TODOS,
  },
  {
    key: 'analitico_sub_ranking', label: 'Analítico: Ranking',
    descricao: 'Abrir a aba interna do ranking de recebimento',
    grupo: 'Analítico', padrao: TODOS,
  },
  /*
   * Quem decide COMO o ranking ordena — e quem entra nele.
   *
   * Chave separada de `analitico_sub_ranking` porque as duas respondem
   * perguntas diferentes: uma é «você vê o placar», a outra é «você escreve a
   * regra do placar». Juntá-las daria a todo operador que vê o ranking o poder
   * de tirar um colega dele.
   *
   * Nasce na gerência e na diretoria: o pedido é explícito em dizer que a
   * gerência do setor escolhe o critério. Líder fica de fora por padrão —
   * quem lidera uma das equipes disputantes não é quem define quais equipes
   * disputam. Continua liberável por pessoa no painel.
   */
  {
    key: 'analitico_ranking_configurar', label: 'Analítico: configurar o ranking',
    descricao: 'Escolher o critério do ranking (recebimento, percentual da meta ou equipes) e quem participa dele',
    grupo: 'Analítico', padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'analitico_sub_destaques_dia', label: 'Analítico: Destaques do dia',
    descricao: 'Abrir a aba interna dos destaques do dia',
    grupo: 'Analítico', padrao: TODOS,
    depende: {
      chaves: ['analitico_escopo_setor', 'analitico_escopo_todos_setores'],
      motivo: 'vive na visao de setor — com «so os proprios» a tela abre a lista individual, que nao tem regua de abas',
    },
  },
  {
    key: 'analitico_sub_sem_operador', label: 'Analítico: Sem operador',
    descricao: 'Abrir a aba interna de conferência das linhas sem operador vinculado',
    grupo: 'Analítico', padrao: TODOS,
    depende: {
      chaves: ['analitico_escopo_setor', 'analitico_escopo_todos_setores'],
      motivo: 'vive na visao de setor — com «so os proprios» a tela abre a lista individual, que nao tem regua de abas',
    },
  },
  {
    key: 'analitico_validar_relatorio', label: 'Analítico: validar relatório',
    descricao: 'Marcar um relatório importado como conferido',
    /*
     * Era `isPerfilAdmin`, e a diretoria ficava de fora DE PROPÓSITO: validar
     * assina que o número está certo, e o número já circulou. Nasce igual — o
     * que muda é que agora dá para mudar de ideia sem migration.
     */
    grupo: 'Analítico', padrao: {},
  },

  /*
   * APOSENTADAS junto com a chegada das chaves granulares: editar_usuarios,
   * editar_equipes e gerenciar_metas.
   *
   * Cada uma dizia 'pode escrever aqui' para acoes que o banco tratava como
   * coisas diferentes — criar, editar e excluir tinham listas de cargo
   * distintas dentro do RLS. Uma chave so nunca representou isso: era por isso
   * que ligar 'editar_equipes' nao dava poder de excluir equipe, e nada na
   * tela explicava o porque.
   *
   * O teste 'as chaves aposentadas nao voltaram' as trava fora daqui.
   */

  // ── Pix Automático ───────────────────────────────────────────────────────
  // Aba principal no painel mesmo vivendo dentro de Acordos na tela: foi
  // pedida assim, e é o que a torna independente de `ver_acordos`.
  //
  // Os níveis decidem só o que a pessoa VÊ. Aprovar Pix mexe em comissão e
  // continua em `aprovar_pix_automatico`, separado de propósito.
  {
    key: 'pix_escopo_individual', label: 'Pix: os próprios registros',
    descricao: 'Ver no Pix Automático os registros da própria pessoa',
    grupo: 'Pix Automático', tenants: ['bookplay'], padrao: TODOS,
  },
  {
    key: 'pix_escopo_equipe', label: 'Pix: registros da equipe',
    descricao: 'Ver no Pix Automático os registros da equipe, com o filtro de equipe',
    grupo: 'Pix Automático', tenants: ['bookplay'],
    padrao: { lider: true, elite: true, gerencia: true, ouvidoria: true },
  },
  {
    key: 'pix_escopo_setor', label: 'Pix: registros do setor',
    descricao: 'Ver no Pix Automático os registros de outras pessoas do setor, e a coluna Operador',
    grupo: 'Pix Automático', tenants: ['bookplay'],
    padrao: { lider: true, elite: true, gerencia: true, ouvidoria: true },
  },
  {
    key: 'pix_escopo_todos_setores', label: 'Pix: todos os setores',
    descricao: 'Ver no Pix Automático qualquer setor, com o filtro de setor disponível',
    grupo: 'Pix Automático', tenants: ['bookplay'], padrao: { gerencia: true },
  },
  {
    key: 'pix_editar_configuracoes', label: 'Pix: editar a configuração do setor',
    descricao: 'Alterar o percentual de comissão, o registro manual e as metas de Pix do setor',
    grupo: 'Pix Automático', tenants: ['bookplay'],
    padrao: { lider: true, elite: true, gerencia: true, ouvidoria: true },
  },
  {
    key: 'pix_ajustar_saldo', label: 'Pix: corrigir valor divergente',
    descricao:
      'Anotar quanto a empresa pagou a mais ou a menos a uma pessoa, e aplicar '
      + 'essa correção num próximo pagamento — mexe em dinheiro que vai sair',
    grupo: 'Pix Automático', tenants: ['bookplay'],
    padrao: { lider: true, elite: true, gerencia: true },
    /*
     * Anotar saldo é ação sobre registro alheio: quem só enxerga os próprios
     * não tem em quem anotar. O banco cobra o mesmo par (ver
     * `fn_pix_pode_ajustar_saldo`), então declarar aqui é o que impede o painel
     * de oferecer uma chave que liga e não faz nada.
     */
    depende: {
      chaves: ['pix_escopo_setor', 'pix_escopo_todos_setores'],
      motivo: 'a correção é anotada em OUTRA pessoa — sem alcance de setor não há em quem anotar',
    },
  },
  {
    key: 'pix_marcar_premiacao_paga', label: 'Pix: marcar a premiação como paga',
    descricao:
      'Registrar que a premiação do mês de alguém saiu, e quanto — o valor entra '
      + 'no «já pago» do painel de pagamento',
    grupo: 'Pix Automático', tenants: ['bookplay'],
    /*
     * Era `PERFIL_NIVEL[cargo] >= PERFIL_NIVEL.gerencia`, escrito na tela E na
     * RPC (`fn_user_has_any_role`). Hierarquia de cargo é a mesma decisão de
     * sempre com outra roupa: promover alguém a «paga a premiação» exigia mexer
     * em código nos dois lugares.
     *
     * `padrao` reproduz exatamente quem podia antes — gerência e diretoria; o
     * acesso total de administrador e super_admin continua vindo de
     * `fn_user_tem`, que não precisa da chave semeada.
     */
    padrao: { gerencia: true, diretoria: true },
    /*
     * A premiação marcada é de OUTRA pessoa, e o painel que traz o botão
     * (`PixPainelPremiacoes`) só monta para quem enxerga o setor. Sem o par, a
     * chave ligaria um botão que não existe em tela nenhuma.
     */
    depende: {
      chaves: ['pix_escopo_setor', 'pix_escopo_todos_setores'],
      motivo: 'a premiação é de OUTRA pessoa — sem alcance de setor o painel de pagamento nem aparece',
    },
  },

  // ── Ações específicas ────────────────────────────────────────────────────
  // Separadas de "abrir a aba": ver o módulo e agir dentro dele são decisões
  // diferentes — aprovar Pix mexe em comissão.
  {
    key: 'tickets_administrar', label: 'Tickets: administrar a fila',
    descricao: 'Atender qualquer ticket e gerenciar o cadastro de atendentes',
    grupo: 'Tickets', produtos: COBRANCA_E_COMERCIAL, padrao: {},
  },
  {
    key: 'tickets_abrir', label: 'Tickets: abrir chamado',
    descricao: 'Criar tickets. A aba em si depende de «Aba Tickets» e do interruptor da empresa',
    /*
     * Tickets era o único módulo FORA do painel: quem via a aba saía de
     * `useTicketsAcesso` — flag por empresa + cadastro de atendentes + cargo.
     * `docs/PERMISSOES-POR-ABA-PROJETO.md` §5.3 registrou isso como pendência
     * consciente, porque chave sem consumidor reprova no teste de contrato.
     *
     * Agora tem consumidor, e o cargo saiu do caminho.
     */
    grupo: 'Tickets', produtos: COBRANCA_E_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true, diretoria: true, ouvidoria: true },
  },
  {
    key: 'tickets_excluir', label: 'Tickets: excluir',
    descricao: 'Apagar de vez um ticket que a pessoa enxerga, com a conversa, a trilha e os anexos',
    /*
     * Pedido de 14/09/2026. Exclusão DEFINITIVA, com confirmação — não há
     * Lixeira de tickets. Padrão vazio: ninguém nasce com ela; administrador e
     * super_admin recebem por acesso total. No banco quem cumpre é
     * `fn_ticket_excluir` (migration 20260914200000).
     */
    grupo: 'Tickets', produtos: COBRANCA_E_COMERCIAL, padrao: {},
  },
  {
    key: 'criar_solicitacao_whatsapp', label: 'Abrir solicitação de WhatsApp',
    descricao: 'Pedir o envio de uma mensagem, além de acompanhar as existentes',
    grupo: 'Ações específicas', padrao: TODOS,
  },
  {
    key: 'solicitacoes_ver_todas', label: 'Solicitações: visão geral',
    descricao: 'Ver e atender solicitações de outras pessoas da empresa',
    grupo: 'Ações específicas', tenants: ['pagueplay'], padrao: LIDERANCA,
  },
  {
    key: 'solicitacoes_definir_responsavel', label: 'Solicitações: definir responsáveis',
    descricao: 'Adicionar e remover pessoas responsáveis pelo atendimento',
    grupo: 'Ações específicas', tenants: ['pagueplay'], padrao: LIDERANCA,
  },
  {
    key: 'aprovar_pix_automatico', label: 'Aprovar Pix automático',
    descricao: 'Aprovar ou desaprovar um Pix — decide comissão',
    grupo: 'Ações específicas', tenants: ['bookplay'], padrao: LIDERANCA,
  },
  // ── RH Gestão ────────────────────────────────────────────────────────────
  /*
   * O alcance e as ações moram separados, como no Pix.
   *
   * Os três níveis respondem "até onde eu enxergo"; as sete chaves de ação
   * respondem "o que eu decido". O nível `individual` não existe aqui de
   * propósito: o operador não preenche a própria premiação, então um "só os
   * meus" seria um interruptor que liga e não mostra nada — exatamente o
   * defeito que `depende` foi criado para expor.
   *
   * `equipe` significa AS EQUIPES QUE A PESSOA LIDERA (`equipe_lideres`), e não
   * "a equipe a que ela pertence". É o requisito do pedido: estar no mesmo
   * setor não dá acesso à equipe alheia.
   */
  {
    key: 'rh_escopo_equipe', label: 'RH: as equipes que eu lidero',
    descricao: 'Ver no RH Gestão os operadores das equipes sob a própria liderança',
    grupo: 'RH Gestão', padrao: { lider: true, elite: true },
  },
  {
    key: 'rh_escopo_setor', label: 'RH: o próprio setor',
    descricao: 'Ver no RH Gestão todas as equipes do próprio setor — a visão da gerência',
    grupo: 'RH Gestão', padrao: { gerencia: true },
  },
  {
    key: 'rh_escopo_todos_setores', label: 'RH: todos os setores',
    descricao: 'Ver no RH Gestão a empresa inteira, por cidade e setor — a visão do RH',
    grupo: 'RH Gestão', padrao: { diretoria: true, rh: true },
  },
  {
    key: 'rh_preencher', label: 'RH: preencher premiação/comissão',
    descricao: 'Informar e corrigir o valor de cada operador, e concluir a equipe',
    grupo: 'RH Gestão', padrao: { lider: true, elite: true, gerencia: true },
    depende: {
      chaves: ['rh_escopo_equipe', 'rh_escopo_setor', 'rh_escopo_todos_setores'],
      motivo: 'preencher é sobre operadores que se enxerga — sem alcance não há quem preencher',
    },
  },
  {
    key: 'rh_validar', label: 'RH: validar equipe',
    descricao: 'Conferir e validar as equipes do escopo, depois de concluídas pela liderança',
    grupo: 'RH Gestão', padrao: { gerencia: true },
    depende: {
      chaves: ['rh_escopo_setor', 'rh_escopo_todos_setores'],
      motivo: 'validar é ato de gerência sobre o setor — o alcance de equipe não alcança',
    },
  },
  {
    key: 'rh_enviar', label: 'RH: enviar o setor ao RH',
    descricao: 'Encaminhar ao RH o fechamento de um setor com todas as equipes validadas',
    grupo: 'RH Gestão', padrao: { gerencia: true },
    depende: {
      chaves: ['rh_escopo_setor', 'rh_escopo_todos_setores'],
      motivo: 'envia-se o setor inteiro — quem só alcança a equipe não tem o que enviar',
    },
  },
  {
    key: 'rh_aprovar', label: 'RH: aprovar',
    descricao: 'Aprovar o lançamento de um operador ou de uma equipe já enviada — decide pagamento',
    grupo: 'RH Gestão', padrao: { gerencia: true, rh: true },
  },
  {
    key: 'rh_devolver', label: 'RH: devolver',
    descricao: 'Devolver um operador ou uma equipe para correção, sempre com motivo',
    grupo: 'RH Gestão', padrao: { gerencia: true, rh: true },
  },
  /*
   * Marcar um operador como fora da folha da competência.
   *
   * Não é o mesmo que lançar zero. Zero significa "conferi e deu zero"; fora
   * da folha significa "não há o que pagar" — não atingiu, entrou no meio do
   * mês, esteve afastado. Sem esta chave, quem não bateu a meta segurava a
   * conclusão da equipe inteira e o líder digitava zero só para destravar,
   * criando um pagamento de zero na folha que ninguém decidiu.
   *
   * Nasce com quem preenche: é durante o preenchimento que a ausência aparece.
   */
  {
    key: 'rh_dispensar', label: 'RH: marcar operador fora da folha',
    descricao: 'Tirar da competência quem não tem premiação a receber, com motivo registrado',
    grupo: 'RH Gestão',
    padrao: { lider: true, elite: true, gerencia: true, rh: true },
    depende: {
      chaves: ['ver_rh_gestao'],
      motivo: 'A acao vive na tabela de operadores do RH Gestao.',
    },
  },
  {
    key: 'rh_gerenciar_fechamento', label: 'RH: abrir competência e definir prazo',
    descricao: 'Abrir a competência do mês, definir/prorrogar o prazo e finalizar o fechamento',
    grupo: 'RH Gestão', padrao: { rh: true },
  },
  {
    key: 'rh_reabrir_fechamento', label: 'RH: reabrir competência finalizada',
    descricao:
      'Reabrir um fechamento já finalizado, com motivo obrigatório. A folha daquele '
      + 'mês já foi paga — reabrir reescreve um número que as pessoas receberam',
    grupo: 'RH Gestão', padrao: {},
  },
  {
    key: 'rh_configurar', label: 'RH: configurar cidades e setores',
    descricao: 'Definir quais setores entram no RH, em que cidade e sob premiação ou comissão',
    grupo: 'RH Gestão', padrao: { rh: true },
  },
  {
    key: 'rh_editar_cracha', label: 'RH: cadastrar crachá',
    descricao:
      'Cadastrar e alterar o crachá do operador. Ver o crachá dentro do módulo '
      + 'já vem com o alcance; alterar é decisão separada',
    grupo: 'RH Gestão', padrao: { rh: true },
  },

  // `ignorar_fechamento_mes` saiu em 29/10/2026: mês fechado é só do super
  // admin (20261029220000). O teste "as chaves aposentadas não voltaram" a
  // trava fora daqui.

  // ── Controle de Números ──────────────────────────────────────────────────
  //
  // O módulo do setor Núcleo de Inteligência e Gestão: cadastrar os celulares,
  // aquecer os números de WhatsApp e distribuí-los aos setores de cobrança.
  //
  // As chaves têm DUAS metades, e a divisão é o que faz o módulo funcionar:
  //
  //   `numeros_*` e `ver_controle_numeros` .. o Núcleo. Nascem no Assistente ADM.
  //   `chips_*`   e `ver_meus_chips` ........ os setores. Nascem no padrão.
  //
  // O Núcleo tem cargo próprio desde 11/09/2026: `assistente_adm`, exclusivo do
  // setor nos dois sentidos (`fn_perfis_cargo_do_nucleo`, migration
  // 20260911121000). Antes disso estas chaves nasciam em ninguém — cargo da
  // cobrança não distingue setor, e semear `numeros_administrar` em `operador`
  // daria a chave a todo operador. Com um cargo que só existe no Núcleo, o
  // padrão dele É o Núcleo, e os cargos da cobrança não recebem nenhuma.
  //
  // Ligar a chave continua não bastando: a RLS confere também se a pessoa está
  // no setor apontado por `numeros_config`. São duas fechaduras, e as duas
  // precisam abrir. Ver `fn_numeros_visivel` (migration 20260910190000).
  {
    key: 'ver_controle_numeros', label: 'Aba Controle de Números',
    descricao:
      'Abrir a área do Núcleo: cadastrar celulares e números, acompanhar o '
      + 'aquecimento e receber o que os setores relançarem',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: { assistente_adm: true },
  },
  {
    key: 'numeros_administrar', label: 'Números: cadastrar e alterar situação',
    descricao:
      'Cadastrar celular e número, corrigir cadastro, mover a situação entre '
      + 'Em aquecimento, Ativo e Banido, e excluir e restaurar pela Lixeira de Números',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: { assistente_adm: true },
    depende: {
      chaves: ['ver_controle_numeros'],
      motivo: 'Só se administra o que se enxerga — sem a aba não há o que cadastrar.',
    },
  },
  {
    key: 'numeros_liberar_ao_setor', label: 'Números: liberar ao setor',
    descricao:
      'Disponibilizar ao setor dono um número que já está ativo. Só número '
      + 'ativo sai do Núcleo',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: { assistente_adm: true },
    depende: {
      chaves: ['ver_controle_numeros'],
      motivo: 'Liberar é uma ação sobre a lista do Núcleo, que a aba abre.',
    },
  },
  {
    /*
     * Concessão nominal, como `ignorar_fechamento_mes` e
     * `rh_reabrir_fechamento`.
     *
     * Quem muda `numeros_config` decide qual setor manda no módulo inteiro.
     * Apontar para outro setor entregaria a ele todos os números de todos os
     * setores de uma vez — é escalonamento de privilégio, e o acesso total do
     * administrador não deve concedê-lo por herança.
     */
    key: 'numeros_configurar', label: 'Números: definir o setor do Núcleo',
    descricao:
      'Apontar qual setor é o Núcleo de Inteligência e Gestão. Decide quem '
      + 'administra o módulo inteiro',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: {},
  },
  {
    /*
     * Excluir DE VEZ o que está na Lixeira de Números (migration 20260911150000).
     *
     * Mandar um número para a lixeira é `numeros_administrar`: nada se perde, e
     * restaurar devolve tudo. Esta chave é o passo seguinte, o que não tem
     * volta — por isso nasce desligada para todo cargo configurável, e alguém
     * precisa decidir quem pode.
     */
    key: 'numeros_lixeira_esvaziar', label: 'Números: excluir de vez da lixeira',
    descricao:
      'Tirar números e aparelhos da Lixeira de Números sem poder restaurar, um '
      + 'a um ou esvaziando tudo',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['numeros_administrar'],
      motivo: 'A lixeira é de quem administra os números — sem isso ela nem aparece.',
    },
  },
  {
    key: 'ver_meus_chips', label: 'Aba Meus Chips',
    descricao:
      'Abrir a área do próprio setor e consultar os números que o Núcleo já '
      + 'liberou para ele',
    // O Assistente ADM também: acompanha por aqui onde cada número está.
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: { ...TODOS, assistente_adm: true },
  },
  {
    key: 'chips_escopo_individual', label: 'Meus Chips: os números lançados para mim',
    descricao:
      'Ver em Meus Chips apenas os números que a liderança lançou para a '
      + 'própria pessoa',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: TODOS,
  },
  {
    key: 'chips_escopo_setor', label: 'Meus Chips: o setor inteiro',
    descricao:
      'Ver em Meus Chips todos os números do próprio setor, inclusive os que '
      + 'ainda não foram lançados a ninguém — a visão da liderança',
    // O Assistente ADM entra com a visão ampla: o setor dele não recebe número,
    // e `fn_numeros_visivel` entrega ao Núcleo a distribuição de todos os
    // setores. Na visão individual a tela ficaria vazia.
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: { ...LIDERANCA, assistente_adm: true },
  },
  {
    key: 'chips_lancar_ao_operador', label: 'Meus Chips: lançar a um operador',
    descricao:
      'Entregar um número do setor a um operador do mesmo setor, ou passá-lo '
      + 'de uma pessoa para outra',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: LIDERANCA,
    depende: {
      chaves: ['chips_escopo_setor'],
      motivo: 'Só se lança o que se enxerga, e lançar é sobre o setor inteiro.',
    },
  },
  {
    key: 'chips_relancar_ao_nucleo', label: 'Meus Chips: relançar ao Núcleo',
    descricao:
      'Devolver um número ao Núcleo com o motivo, preservando o registro e o '
      + 'histórico',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: LIDERANCA,
    depende: {
      chaves: ['chips_escopo_setor'],
      motivo: 'Relançar tira o número do setor — é decisão de quem responde pelo setor.',
    },
  },
  {
    /*
     * O passo curto do operador, e ele é separado de `chips_relancar_ao_nucleo`
     * de propósito: devolver à liderança NÃO tira o número do setor. O líder
     * continua com ele e decide se vale relançar.
     *
     * Sem essa separação, o operador que teve um número banido teria de
     * escolher entre avisar alguém por fora do sistema ou mandar o número
     * embora do setor sem o líder saber.
     */
    key: 'chips_devolver_a_lideranca', label: 'Meus Chips: devolver à liderança',
    descricao:
      'Soltar um número lançado para a própria pessoa, informando o motivo. O '
      + 'número continua no setor',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: TODOS,
    depende: {
      chaves: ['chips_escopo_individual'],
      motivo: 'Só se devolve o número que se recebeu, e é o alcance individual que o mostra.',
    },
  },
  /*
   * Chips Físicos (21/09/2026): o inventário de chips que cada pessoa tem na
   * mão, separado do caminho dos números do Núcleo. Migration 20260921160000.
   *
   * As três nascem em `{}` — o pedido foi não liberar ao operador antes de ver
   * a tela. Administrador e super_admin enxergam por acesso total.
   *
   * Ver o SETOR inteiro não tem chave própria: é `chips_escopo_setor`, a
   * mesma escada da aba, que a liderança já tem.
   */
  {
    key: 'ver_chips_fisicos', label: 'Meus Chips: Chips Físicos',
    descricao:
      'Abrir a separação Chips Físicos e cadastrar os chips que a própria '
      + 'pessoa tem, com status (Ativo, Restrição, Banido, Recuperar) e tempo de até 24 horas. '
      + 'Com «o setor inteiro», vê também os chips dos colegas do setor',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['ver_meus_chips'],
      motivo: 'A separação mora dentro da aba Meus Chips.',
    },
  },
  {
    key: 'chips_fisicos_gerenciar_setor', label: 'Chips Físicos: cuidar dos chips dos colegas',
    descricao:
      'Cadastrar, alterar status, passar para outra pessoa e excluir os chips '
      + 'físicos das pessoas que a própria pessoa enxerga',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['ver_chips_fisicos'],
      motivo: 'Só se cuida do que se enxerga — sem a separação não há chip nenhum na tela.',
    },
  },
  {
    key: 'chips_fisicos_todos_setores', label: 'Chips Físicos: todos os setores',
    descricao:
      'Ver os chips físicos de todos os setores, com o filtro de setor disponível',
    grupo: 'Controle de Números', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['ver_chips_fisicos'],
      motivo: 'Amplia o alcance da separação, que precisa estar aberta.',
    },
  },

  // ── Fechamento ───────────────────────────────────────────────────────────
  //
  // As quatro nascem em `{}`: nenhum cargo configurável abre a aba. Foi o
  // pedido de 14/09/2026 — só a administração por enquanto, e a gerência entra
  // depois, ligando as chaves no painel. Administrador e super_admin enxergam
  // por acesso total, como toda chave não explícita. Migration 20260914170000.
  {
    key: 'ver_fechamento', label: 'Aba Fechamento',
    descricao:
      'Abrir o fechamento mensal por operador: fechamento, meta, alcance, quartil, '
      + 'D.U. trabalhado e situação',
    grupo: 'Fechamento', tenants: ['bookplay'], padrao: {},
  },
  {
    key: 'fechamento_escopo_setor', label: 'Fechamento: o próprio setor',
    descricao: 'Ver no Fechamento os operadores do setor da própria pessoa',
    grupo: 'Fechamento', tenants: ['bookplay'], padrao: {},
  },
  {
    key: 'fechamento_escopo_todos_setores', label: 'Fechamento: todos os setores',
    descricao: 'Ver no Fechamento qualquer setor, com o filtro de setor disponível',
    grupo: 'Fechamento', tenants: ['bookplay'], padrao: {},
  },
  {
    /*
     * Preencher o que a planilha deixava à mão: D.U. trabalhado e a situação do
     * operador no fechamento. Essa situação é da aba — não é `perfis.situacao`
     * e não mexe em login, ranking nem cadastro.
     */
    key: 'fechamento_editar', label: 'Fechamento: preencher D.U. e situação',
    descricao:
      'Informar os dias úteis trabalhados e a situação de cada operador no '
      + 'fechamento do mês',
    grupo: 'Fechamento', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['fechamento_escopo_setor', 'fechamento_escopo_todos_setores'],
      motivo: 'Só se preenche o fechamento de quem aparece na aba, e é o alcance que mostra.',
    },
  },
  {
    /*
     * O selo do mês (31/10/2026): os números oficiais de cada mês fechado,
     * gravados na virada (`fechamento_mes`, 20261029201000) e imutáveis. Nasce
     * com o valor de `ver_fechamento` de cada cargo (20261031230200). Selar de
     * novo é só do super admin, no banco.
     */
    key: 'fechamento_sub_selo', label: 'Fechamento: aba Selo do mês',
    descricao:
      'Ver os números oficiais do mês fechado (recebido, H.O., meta) gravados na '
      + 'virada, com as versões e o motivo de cada uma',
    grupo: 'Fechamento', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['fechamento_escopo_setor', 'fechamento_escopo_todos_setores'],
      motivo: 'O selo mostra o alcance da própria aba Fechamento.',
    },
  },

  // ── Banco de Horas ───────────────────────────────────────────────────────
  //
  // 18/11/2026. O relatório HRBH102 do DP, que era um HTML solto, virou aba do
  // menu com alcance próprio: o líder vê o banco de horas do setor dele, a
  // gerência vê todos. Todas nascem em `{}` — migration 20261118180000.
  {
    key: 'ver_banco_horas', label: 'Aba Banco de Horas',
    descricao:
      'Abrir o banco de horas do DP: horas positivas, negativas e o que vence, por '
      + 'pessoa e por setor',
    grupo: 'Banco de Horas', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['banco_horas_escopo_setor', 'banco_horas_escopo_todos_setores'],
      motivo: 'A aba mostra o alcance que estiver ligado: o próprio setor ou todos.',
    },
  },
  {
    key: 'banco_horas_escopo_setor', label: 'Banco de Horas: o próprio setor',
    descricao: 'Ver os setores do DP ligados ao setor da pessoa',
    grupo: 'Banco de Horas', tenants: ['bookplay'], padrao: {},
  },
  {
    key: 'banco_horas_escopo_todos_setores', label: 'Banco de Horas: todos os setores',
    descricao: 'Ver todos os setores que o DP mandou, com o filtro de setor',
    grupo: 'Banco de Horas', tenants: ['bookplay'], padrao: {},
  },
  {
    key: 'banco_horas_gerenciar', label: 'Banco de Horas: importar e ligar setores',
    descricao:
      'Importar os arquivos do DP, apagar um relatório e escolher qual setor do '
      + 'gestão vê cada setor do DP',
    grupo: 'Banco de Horas', tenants: ['bookplay'], padrao: {},
    depende: {
      chaves: ['banco_horas_escopo_todos_setores'],
      motivo: 'Quem importa precisa ver todos os setores que está importando.',
    },
  },

  // ── Vendas (Comercial) ───────────────────────────────────────────────────
  // Migration 20260915100000. Primeiro grupo do painel fora da cobrança:
  // `produtos: SO_COMERCIAL` faz as chaves não aparecerem na BookPlay nem na
  // PaguePlay, onde venda não significa nada.
  //
  // Os padrões NÃO são vazios, ao contrário do Fechamento. Lá a gerência
  // ganharia a aba depois, pelo painel; aqui o operador precisa lançar a venda
  // dele no primeiro dia, senão a aba nasce inútil. O que nasce fechado é o
  // que decide dinheiro alheio — confirmar, excluir e restaurar.
  {
    key: 'ver_vendas', label: 'Aba Vendas',
    descricao: 'Abrir a aba Vendas do Comercial',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { operador: true, lider: true, elite: true, gerencia: true, diretoria: true },
  },
  {
    key: 'vendas_escopo_individual', label: 'Vendas: as próprias',
    descricao: 'Ver na aba Vendas somente as vendas lançadas pela própria pessoa',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { operador: true },
  },
  {
    key: 'vendas_escopo_equipe', label: 'Vendas: a equipe',
    descricao: 'Ver na aba Vendas as vendas das equipes em que a pessoa está ou que ela lidera',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: {},
  },
  {
    key: 'vendas_escopo_setor', label: 'Vendas: o setor',
    descricao: 'Ver na aba Vendas as vendas dos setores da própria pessoa',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { lider: true, elite: true },
  },
  {
    key: 'vendas_escopo_todos_setores', label: 'Vendas: todos os setores',
    descricao: 'Ver na aba Vendas as vendas de qualquer setor da empresa',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'criar_vendas', label: 'Vendas: lançar',
    descricao: 'Lançar uma venda nova, que entra em aberto e espera o líder',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { operador: true, lider: true, elite: true, gerencia: true },
  },
  {
    key: 'editar_vendas', label: 'Vendas: corrigir',
    descricao:
      'Corrigir NR, cliente, valor, entrada, estado e data de uma venda. Não muda '
      + 'situação nem assinatura',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { operador: true, lider: true, elite: true, gerencia: true },
  },
  {
    /*
     * A chave que separa quem produz de quem valida.
     *
     * Confirmar é o ato do líder, e por isso não mora em `editar_vendas`: se
     * morasse, o operador com permissão de corrigir a própria venda poderia
     * dá-la como confirmada e assinada — que é exatamente a régua da meta.
     */
    key: 'confirmar_vendas', label: 'Vendas: confirmar e assinar',
    descricao:
      'Decidir a situação da venda e marcar o contrato como assinado — é o que '
      + 'faz a venda contar para a meta',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true },
  },
  {
    key: 'excluir_vendas', label: 'Vendas: excluir',
    descricao: 'Mandar uma venda para a lixeira, onde ela fica sete dias',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true },
  },
  {
    // 21/09/2026: «vendas que estão na meta não permitir que seja excluído por
    // operador e nem líder». Chave própria, e não o cargo escrito na tela: o
    // painel continua sendo quem decide (migration 20260921150000).
    key: 'excluir_vendas_na_meta', label: 'Vendas: excluir venda na meta',
    descricao: 'Mandar para a lixeira uma venda confirmada e assinada, que já conta no placar',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { elite: true, gerencia: true },
  },
  {
    key: 'ver_lixeira_vendas', label: 'Vendas: ver a lixeira',
    descricao: 'Abrir a lixeira de vendas e ver o que foi excluído',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true, diretoria: true },
  },
  {
    key: 'restaurar_vendas', label: 'Vendas: restaurar da lixeira',
    descricao: 'Devolver uma venda excluída, se o NR dela ainda não voltou pelo relatório',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true },
    depende: {
      chaves: ['ver_lixeira_vendas'],
      motivo: 'Só se restaura o que se enxerga, e quem mostra é a lixeira.',
    },
  },

  // ── Vendas: importação e de-para (migration 20260915110000) ──────────────
  // Poderes de liderança, e nascem só nela. Uma importação errada troca o
  // retrato do mês inteiro; um vínculo errado move o faturamento de um setor
  // para outro sem que nada apareça quebrado.
  {
    key: 'importar_vendas', label: 'Vendas: importar o relatório',
    descricao:
      'Carregar o relatório de prospecção e promovê-lo a retrato do mês, '
      + 'substituindo a carga anterior',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true },
  },
  {
    key: 'ver_importacoes_vendas', label: 'Vendas: ver as importações',
    descricao:
      'Abrir o histórico de cargas e as linhas cruas do relatório, para conferir '
      + 'o que entrou',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true, diretoria: true },
  },
  {
    /*
     * Franquia não é setor: o relatório recorta por franquia e o sistema pensa
     * em setor, equipe e operador. São 80 códigos, e ligar cada um ao setor
     * certo é o que faz o faturamento cair no lugar.
     *
     * Nasce só na gerência — é a mesma gravidade do de-para do 59
     * (`mestre_grupos`), onde vincular o grupo errado move dinheiro de setor.
     */
    key: 'vendas_vincular_franquia', label: 'Vendas: vincular franquia a setor',
    descricao:
      'Decidir de qual setor é cada franquia do relatório, ou marcá-la como '
      + 'ignorada',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { gerencia: true },
    depende: {
      chaves: ['ver_importacoes_vendas'],
      motivo: 'A franquia aparece pelo relatório; sem ver as importações não há o que vincular.',
    },
  },
  {
    /*
     * Separada de `importar_vendas` de propósito.
     *
     * Importar troca o retrato do RELATÓRIO, que não conta para meta nenhuma —
     * o pior que um erro faz é um retrato errado, que a próxima carga
     * substitui. Projetar escreve em `vendas`, que é o placar do operador, e
     * pode **reverter venda que estava contando**.
     *
     * Dois poderes de gravidade diferente não devem morar na mesma chave.
     */
    key: 'projetar_vendas', label: 'Vendas: lançar o relatório sobre o placar',
    descricao:
      'Escrever o relatório geral em cima das vendas — cria, atualiza e pode '
      + 'reverter venda que estava contando para a meta',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { gerencia: true },
    depende: {
      chaves: ['importar_vendas'],
      motivo: 'Só se projeta um relatório que já foi importado.',
    },
  },

  // ── Vendas: a meta de duas réguas (migration 20260915140000) ─────────────
  {
    /*
     * Ver a meta é de todo mundo: o operador precisa saber o que se espera
     * dele. Chave própria, e não `ver_metas` da cobrança, porque a de lá abre
     * uma tela com quartis, dias úteis, metas extras e validação por setor —
     * vocabulário que não é de Vendas.
     */
    key: 'ver_metas_vendas', label: 'Vendas: ver a meta',
    descricao: 'Abrir a meta do mês por setor e por equipe, e o andamento dela',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { operador: true, lider: true, elite: true, gerencia: true, diretoria: true },
  },
  {
    key: 'editar_metas_vendas', label: 'Vendas: definir a meta e a régua',
    descricao:
      'Escolher se o recorte é medido por quantidade de vendas ou por valor de '
      + 'faturamento, e informar a meta',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { gerencia: true },
    depende: {
      chaves: ['ver_metas_vendas'],
      motivo: 'Só se edita a meta de quem aparece na tela.',
    },
  },

  /*
   * A aba IAs de Usuários — 02/10/2026, migration 20261002150000.
   *
   * Até aqui a aba não tinha chave: abria para quem via a lista de usuários,
   * mostrava toda IA da empresa e vincular pedia `usuarios_editar_cargo`, que
   * ninguém procuraria para isso. Pedido: «não estou a localizar a permissão em
   * usuários sobre a IA para permitir ou não vincular», e «cada setor vê o
   * próprio, só caso alterado nas permissões».
   *
   * O alcance tem só dois níveis: IA é cadastro de setor, não de pessoa nem de
   * equipe. `vincular_ias_vendas` nasceu, nos cargos que já existiam, com o
   * valor de `usuarios_editar_cargo` — quem vinculava continua vinculando.
   */
  {
    key: 'ver_ias_vendas', label: 'Aba IAs',
    descricao: 'Abrir a aba IAs de Usuários: os logins de IA, o tipo e com quem cada um está vinculado',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true, diretoria: true },
  },
  {
    key: 'ias_escopo_setor', label: 'IAs: as do próprio setor',
    descricao: 'Ver e vincular na aba IAs só as IAs dos setores da própria pessoa',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { lider: true, elite: true },
    depende: {
      chaves: ['ver_ias_vendas'],
      motivo: 'O alcance vale dentro da aba IAs.',
    },
  },
  {
    key: 'ias_escopo_todos_setores', label: 'IAs: todos os setores',
    descricao: 'Ver e vincular na aba IAs as IAs de qualquer setor da empresa',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { gerencia: true, diretoria: true },
    depende: {
      chaves: ['ver_ias_vendas'],
      motivo: 'O alcance vale dentro da aba IAs.',
    },
  },
  {
    key: 'vincular_ias_vendas', label: 'IAs: vincular a operador',
    descricao:
      'Vincular, trocar e desvincular uma IA de um operador, e definir o tipo dela. '
      + 'Só nas IAs que o alcance acima mostra',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { gerencia: true, diretoria: true },
    depende: {
      chaves: ['ver_ias_vendas'],
      motivo: 'Só se vincula a IA que aparece na aba.',
    },
  },

  /*
   * Indicações — Fase 7, 15/09/2026.
   *
   * Escopo PRÓPRIO, e não o de Vendas. Alcance em Vendas responde «de quem eu
   * vejo a venda»; aqui, «de quem eu vejo a indicação». Um operador que só vê a
   * própria carteira pode perfeitamente precisar ver o ranking do setor — é a
   * mesma distinção que separou Monitoria de Chat.
   */
  {
    key: 'ver_indicacoes', label: 'Aba Indicações',
    descricao: 'Abrir a aba Indicações do Comercial',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { operador: true, lider: true, elite: true, gerencia: true, diretoria: true },
  },
  {
    key: 'indicacoes_escopo_individual', label: 'Indicações: as próprias',
    descricao: 'Ver em Indicações somente as que a própria pessoa indicou',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { operador: true },
  },
  {
    key: 'indicacoes_escopo_equipe', label: 'Indicações: a equipe',
    descricao: 'Ver em Indicações as das equipes em que a pessoa está ou que ela lidera',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: {},
  },
  {
    key: 'indicacoes_escopo_setor', label: 'Indicações: o setor',
    descricao: 'Ver em Indicações as dos setores da própria pessoa',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { lider: true, elite: true },
  },
  {
    key: 'indicacoes_escopo_todos_setores', label: 'Indicações: todos os setores',
    descricao: 'Ver em Indicações as de qualquer setor da empresa',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'criar_indicacoes', label: 'Indicações: cadastrar',
    descricao:
      'Cadastrar indicações, várias de uma vez. Sem «corrigir», só em nome próprio',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { operador: true, lider: true, elite: true, gerencia: true },
  },
  {
    /*
     * Corrigir é ato de liderança por um motivo concreto: o nome da instituição
     * É a chave única. Editá-lo muda quem pode cadastrá-la depois.
     *
     * A mesma chave libera cadastrar EM NOME DE OUTRA PESSOA. Sem ela, um
     * operador poderia encher o ranking de um colega — ou esvaziar o próprio.
     */
    key: 'editar_indicacoes', label: 'Indicações: corrigir e cadastrar por outro',
    descricao:
      'Corrigir uma indicação e cadastrar em nome de outra pessoa — o nome da '
      + 'instituição é a chave que impede contá-la duas vezes',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true },
    depende: {
      chaves: ['ver_indicacoes'],
      motivo: 'Só se corrige o que aparece na tela.',
    },
  },
  {
    key: 'excluir_indicacoes', label: 'Indicações: excluir',
    descricao: 'Apagar uma indicação de vez — não há lixeira aqui, e ela sai do ranking',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { gerencia: true },
    depende: {
      chaves: ['ver_indicacoes'],
      motivo: 'Só se exclui o que aparece na tela.',
    },
  },

  /*
   * Acompanhamento (feedback e ausências) — Fase 8, 15/09/2026.
   *
   * O operador fica FORA por padrão, decidido em 15/09: os feedbacks são nota
   * de acompanhamento escrita para a liderança. `ver_feedbacks` é separada da
   * aba para duas coisas poderem mudar sem migration — quem lança atestado não
   * precisar ler coaching, e o operador um dia ganhar a aba sem os textos.
   *
   * O alcance é pela equipe de HOJE, ao contrário de Vendas e Indicações: o
   * líder que recebe um transferido precisa do histórico dele desde o início.
   */
  {
    key: 'ver_acompanhamento', label: 'Aba Acompanhamento',
    descricao: 'Abrir a aba de feedback e ausências do Comercial, pessoa por pessoa',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true, diretoria: true },
  },
  {
    key: 'acompanhamento_escopo_individual', label: 'Acompanhamento: só a própria pessoa',
    descricao: 'Ver em Acompanhamento somente as ausências (e, com a chave, os feedbacks) sobre si',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: {},
  },
  {
    key: 'acompanhamento_escopo_equipe', label: 'Acompanhamento: a equipe',
    descricao: 'Ver em Acompanhamento as pessoas das equipes em que está ou que lidera, pela equipe de hoje',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: {},
  },
  {
    key: 'acompanhamento_escopo_setor', label: 'Acompanhamento: o setor',
    descricao: 'Ver em Acompanhamento as pessoas dos setores da própria pessoa, pelo setor de hoje',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { lider: true, elite: true },
  },
  {
    key: 'acompanhamento_escopo_todos_setores', label: 'Acompanhamento: todos os setores',
    descricao: 'Ver em Acompanhamento as pessoas de qualquer setor da empresa',
    grupo: 'Vendas', produtos: SO_COMERCIAL, padrao: { gerencia: true, diretoria: true },
  },
  {
    key: 'ver_feedbacks', label: 'Acompanhamento: ler os feedbacks',
    descricao:
      'Ler o texto dos feedbacks das pessoas que alcança. Sem ela, a aba mostra só as ausências',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true, diretoria: true },
    depende: {
      chaves: ['ver_acompanhamento'],
      motivo: 'Os feedbacks moram dentro da aba Acompanhamento.',
    },
  },
  {
    key: 'registrar_feedbacks', label: 'Acompanhamento: registrar feedback',
    descricao: 'Escrever feedback sobre outra pessoa. Corrigir depois é só de quem escreveu',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true },
    depende: {
      chaves: ['ver_feedbacks'],
      motivo: 'Quem não lê os feedbacks não vê o que acabou de escrever.',
    },
  },
  {
    key: 'excluir_feedbacks', label: 'Acompanhamento: excluir feedback',
    descricao: 'Apagar um feedback de vez — é histórico de acompanhamento, e não há lixeira',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { gerencia: true },
    depende: {
      chaves: ['ver_feedbacks'],
      motivo: 'Só se exclui o que aparece na tela.',
    },
  },
  {
    /*
     * Férias lançadas aqui MANDAM em `perfis.situacao`: a pessoa sai do ranking
     * no primeiro dia e volta sozinha no dia seguinte ao último.
     */
    key: 'registrar_ausencias', label: 'Acompanhamento: lançar e corrigir ausência',
    descricao:
      'Lançar férias, atestado, INSS, banco de horas e afins. Férias daqui mudam a '
      + 'situação da pessoa no cadastro',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true },
    depende: {
      chaves: ['ver_acompanhamento'],
      motivo: 'Só se lança ausência para quem aparece na tela.',
    },
  },
  {
    key: 'excluir_ausencias', label: 'Acompanhamento: excluir ausência',
    descricao: 'Apagar uma ausência lançada errada. Se eram férias em curso, a pessoa volta a ativa',
    grupo: 'Vendas', produtos: SO_COMERCIAL,
    padrao: { lider: true, elite: true, gerencia: true },
    depende: {
      chaves: ['ver_acompanhamento'],
      motivo: 'Só se exclui o que aparece na tela.',
    },
  },

  // ── Calendário do setor (06/10/2026, migration 20261006170000) ────────────
  //
  // O mês do setor: dias úteis, banco de horas, feriados, aniversariantes e
  // avisos. A liderança monta, o operador consulta. O dia útil NÃO é decidido
  // aqui — vem das Metas (cobrança) ou do calendário de Vendas (Comercial).
  {
    key: 'ver_calendario', label: 'Aba Calendário',
    descricao: 'Abrir o calendário do mês do próprio setor: dias úteis, banco de horas, feriados e avisos',
    grupo: 'Calendário', produtos: COBRANCA_E_COMERCIAL, padrao: TODOS,
  },
  {
    key: 'calendario_editar', label: 'Calendário: montar o mês',
    descricao: 'Lançar banco de horas, feriados, aniversários e avisos, e escolher o tema do mês',
    grupo: 'Calendário', produtos: COBRANCA_E_COMERCIAL, padrao: { lider: true, gerencia: true },
    depende: {
      chaves: ['ver_calendario'],
      motivo: 'Monta-se o calendário dentro da própria aba.',
    },
  },
  {
    key: 'calendario_todos_setores', label: 'Calendário: todos os setores',
    descricao: 'Ver (e montar, com a chave acima) o calendário de qualquer setor da empresa, e não só dos próprios',
    grupo: 'Calendário', produtos: COBRANCA_E_COMERCIAL, padrao: { gerencia: true, diretoria: true },
    depende: {
      chaves: ['ver_calendario'],
      motivo: 'O alcance vale dentro da aba.',
    },
  },

  // ── Cantina (22/10/2026) ────────────────────────────────────────────────
  // Pedir lanche é de quem trabalha em qualquer operação, inclusive RH e o
  // Núcleo. A fila é só da empresa Cantina: a chave nasce desligada para todo
  // cargo e a migration 20261022153000 a liga no cargo `cantina`, lá.
  {
    key: 'ver_cantina', label: 'Aba Cantina',
    descricao: 'Fazer pedidos na cantina e acompanhar os próprios pedidos',
    grupo: 'Cantina', produtos: TODA_OPERACAO, padrao: { ...CHAT_TODOS },
  },
  {
    key: 'cantina_painel', label: 'Painel da Cantina',
    descricao: 'Atender a fila de pedidos da cantina: preparar, entregar, conversar e exportar o mês',
    grupo: 'Cantina', produtos: SO_CANTINA, padrao: {},
  },
];

/** Índice por chave, para consulta direta. */
export const PERMISSOES_POR_CHAVE: Record<string, PermissaoMeta> =
  Object.fromEntries(PERMISSOES.map(p => [p.key, p]));

export const CHAVES_PERMISSAO: string[] = PERMISSOES.map(p => p.key);

/**
 * Em que produtos esta chave existe. Ausente = só cobrança.
 *
 * O padrão não é descuido: este catálogo NASCEU sendo o da cobrança. As 100
 * chaves falam de acordo, recebimento, meta, tabulação, Pix — vocabulário que
 * não significa nada em Vendas ou RH. Declarar `produtos` em cada uma delas
 * seria repetir cem vezes a mesma informação que a ausência já dá.
 *
 * E a omissão falha do lado seguro: chave nova sem `produtos` fica presa na
 * cobrança. O pior que acontece é ela não aparecer onde deveria — nunca
 * aparecer onde não deveria, que é o erro que a Fase 0 veio fechar.
 */
export function produtosDaPermissao(p: PermissaoMeta): readonly Produto[] {
  return p.produtos ?? ['cobranca'];
}

/**
 * A permissão vale nesta operação?
 *
 * Duas perguntas em sequência, e a ordem importa:
 *
 *   1. o PRODUTO tem esta chave? (`ver_acordos` não existe no Comercial)
 *   2. dentro da cobrança, esta EMPRESA tem? (`tenants`, o eixo antigo)
 *
 * A segunda só faz sentido depois da primeira. Ouvidoria não existe na
 * BookPlay — mas antes disso, Ouvidoria não existe fora da cobrança.
 */
export function permissaoNoTenant(p: PermissaoMeta, slug: string | null | undefined): boolean {
  const produto = produtoDoSlug(slug);
  // Slug indefinido (dev sem `VITE_TENANT_SLUG`) mostra tudo, como sempre fez:
  // é ambiente de desenvolvimento, e esconder metade do painel ali só atrapalha.
  if (slug && !produto) return false;
  if (produto && !produtosDaPermissao(p).includes(produto)) return false;

  if (!p.tenants) return true;
  if (!slug) return true;
  return p.tenants.includes(slug as TenantSlug);
}

/** O catálogo recortado para uma operação. */
export function catalogoDoTenant(slug: string | null | undefined): PermissaoMeta[] {
  return PERMISSOES.filter(p => permissaoNoTenant(p, slug));
}

/** Os grupos que têm ao menos uma permissão nesta operação, na ordem oficial. */
export function gruposDoTenant(slug: string | null | undefined): GrupoPermissao[] {
  const presentes = new Set(catalogoDoTenant(slug).map(p => p.grupo));
  return GRUPOS_PERMISSAO.filter(g => presentes.has(g));
}

/**
 * O mapa completo de um cargo, com todo o catálogo — nunca parcial.
 *
 * É o que a migration semeia e o que a tela usa quando o banco ainda não tem a
 * linha. Chave ausente do `padrao` nasce `false`: depois de 2026-08-15, ausência
 * significa NEGADO, e não mais "provavelmente pode".
 *
 * Acesso total nasce com tudo ligado, exceto as chaves de `PERMISSOES_EXPLICITAS`
 * — inclusive para o super admin. Não é contradição: o que libera o super admin
 * do cadeado do mês é `CARGOS_QUE_IGNORAM_FECHAMENTO`, em código, justamente para
 * que a saída de emergência não dependa de uma linha de tabela que alguém possa
 * desligar sem querer.
 */
export function permissoesPadraoDoCargo(cargo: string): Record<string, boolean> {
  const total = (CARGOS_ACESSO_TOTAL as readonly string[]).includes(cargo);
  return Object.fromEntries(
    PERMISSOES.map(p => [
      p.key,
      total && !exigeConcessaoExplicita(p.key)
        ? true
        : (p.padrao[cargo as CargoConfiguravel] ?? false),
    ]),
  );
}
