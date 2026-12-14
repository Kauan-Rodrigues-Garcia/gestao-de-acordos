import { getHoPercentual, repassePercentuais } from './hoPercentual';
import { CARGOS_DERIVADOS } from './cargos';
import type { PerfilUsuario } from './supabase';
import { varianteDoSlug } from './variante';
import { regraDaSessao } from './regraDoSetor';
/**
 * Quem monta painel de TV (Modo TV 2): líder, elite e acima — Cleber, 27/10/2026.
 * O super admin entra sempre. Mesma régua de `fn_tv_alvo_no_meu_alcance`.
 */
export const CARGOS_MODO_TV: readonly string[] = ['lider', 'elite', 'gerencia', 'diretoria', 'administrador'];

export const ROUTE_PATHS = {
  LOGIN: '/login',
  REGISTRO: '/registro',
  DASHBOARD: '/',
  ACORDOS: '/acordos',
  ACORDO_NOVO: '/acordos/novo',
  ACORDO_EDITAR: '/acordos/:id/editar',
  ACORDO_DETALHE: '/acordos/:id',
  IMPORTAR_EXCEL: '/acordos/importar',
  /**
   * O Pix automático em tela própria (16/10/2026). Era uma aba DENTRO de
   * Acordos (`/acordos?tab=pix`), e o link antigo — que as notificações já
   * gravadas no banco carregam — continua chegando aqui pelo redirecionamento
   * da página Acordos.
   */
  PIX_AUTOMATICO: '/pix-automatico',
  PAINEL_LIDER: '/lider',
  PAINEL_LIDER_OPERADOR: '/lider/operador/:id',
  PAINEL_DIRETORIA: '/diretoria',
  /** Modo TV 2 (27/10/2026): a montagem do painel. Atrás do login. */
  MODO_TV: '/modo-tv',
  /**
   * A TV na parede. SEM login, de propósito: o que abre o painel é o token do
   * pareamento, guardado só no navegador da TV (`fn_tv_ver`). O endereço sozinho
   * não mostra nada além de um código.
   */
  TV_PALCO: '/tv',
  ADMIN_USUARIOS: '/admin/usuarios',
  ADMIN_SETORES: '/admin/setores',
  ADMIN_EQUIPES: '/admin/equipes',
  ADMIN_METAS: '/admin/metas',
  ADMIN_LIXEIRA: '/admin/lixeira',
  ADMIN_CONFIGURACOES: '/admin/configuracoes',
  ADMIN_LOGS: '/admin/logs',
  ADMIN_CARGOS: '/admin/cargos',
  ANALITICO: '/analitico',
  CAMPANHA_FACIL: '/campanha-facil',
  CAMPANHAS_WHATSAPP: '/campanhas-whatsapp',
  /** Não é tela: abre o chat na conversa «Autorizações» e volta (15/10/2026). */
  AUTORIZACOES: '/autorizacoes',
  /** Não é tela: abre o chat no canal «Transferências» e volta (03/11/2026). */
  TRANSFERENCIAS: '/transferencias',
  /** Não é tela: abre o chat no canal «Senhas» e volta (05/11/2026). */
  SENHAS: '/senhas',
  SOLICITACOES_WHATSAPP: '/solicitacoes-whatsapp',
  TICKETS: '/tickets',
  RH_GESTAO: '/rh-gestao',
  /** Jornada (04/11/2026): aba do subgrupo Suporte — NR + data de acesso, com meta. */
  JORNADA_ACESSO: '/acesso',
  /** Jornada (04/11/2026): aba do subgrupo Retenção — NR + data. */
  JORNADA_RETENCAO: '/retencao',
  /** Ouvidoria da regra Cofen (06/11/2026): reclamações do 0800 e o acompanhamento delas. */
  OUVIDORIA: '/ouvidoria',
  /** Quadro de Pessoal — a visão do RH sobre setores e equipes, só leitura (20/10/2026). */
  RH_QUADRO: '/quadro-pessoal',
  /** Usuários do sistema do RH: todas as operações, online por cidade (13/11/2026). */
  RH_USUARIOS: '/rh/usuarios',
  /**
   * A cantina (22/10/2026). `/cantina` é onde o colaborador pede, em qualquer
   * operação; `/cantina/painel` é a fila de quem atende — a tela inicial da
   * empresa Cantina. Ver a migration 20261022153000.
   */
  CANTINA: '/cantina',
  CANTINA_PAINEL: '/cantina/painel',
  /** A cantina se configura sozinha: funcionamento, aviso e cardápio (14/12/2026). */
  CANTINA_CONFIGURAR: '/cantina/configurar',
  /**
   * O fechamento mensal por operador — a planilha de fechamento da gerência.
   * Não confundir com o relatório de fechamento (`BotaoFechamento`), que é um
   * arquivo baixado e não tem rota.
   */
  FECHAMENTO: '/fechamento',
  /** Banco de Horas (18/11/2026): o relatório HRBH102 do DP, por pessoa e setor. */
  BANCO_HORAS: '/banco-de-horas',
  /**
   * A aba Vendas, do Comercial. É a primeira rota do produto `comercial` — até
   * ela, `/` abria em `ProdutoEmMontagem` e não havia mais nada.
   *
   * Não tem par `/vendas/nova`: o lançamento é um diálogo dentro da própria
   * aba, porque a unidade de trabalho aqui é o DIA, e sair da pilha de dias
   * para voltar a ela a cada venda seria atrito num fluxo que se repete dezenas
   * de vezes por turno. É o contrário do acordo, que tem tela própria.
   */
  VENDAS: '/vendas',
  /**
   * A importação do prospecção e o de-para de franquia, na mesma tela.
   *
   * Juntas porque é assim que o trabalho acontece: importa-se, aparecem
   * franquias novas, e liga-se cada uma ao setor. Separá-las faria a pessoa
   * descobrir a pendência só se lembrasse de abrir a outra aba.
   */
  VENDAS_IMPORTAR: '/vendas/importar',
  /**
   * A meta do Comercial. Rota própria, e não a `/admin/metas` da cobrança: a
   * de lá tem quartis, dias úteis, metas extras e validação por setor — e nada
   * disso é vocabulário de Vendas. Aqui a pergunta é uma só: este recorte é
   * medido por quantidade ou por valor?
   */
  VENDAS_METAS: '/vendas/metas',
  /**
   * A conta do setor, e a prova de que ela fecha.
   *
   * Rota própria, e não uma aba dentro de Importar: quem importa e quem cobra
   * o número do setor não são a mesma pessoa no mesmo momento. A importação é
   * tarefa; o fechamento é a pergunta que a liderança faz depois — «de onde
   * veio esse número, e ele bate?».
   */
  VENDAS_FECHAMENTO: '/vendas/fechamento',
  /**
   * Indicações. Rota própria, e não uma aba dentro de Vendas: indicação
   * acontece ANTES da venda e não vira venda sozinha. Misturá-las faria a aba
   * do dia a dia responder duas perguntas que não se encontram.
   */
  VENDAS_INDICACOES: '/vendas/indicacoes',
  /**
   * Acompanhamento — feedback e ausências, pessoa por pessoa (Fase 8). Rota
   * própria, e não aba dentro de Vendas: a pergunta é sobre a PESSOA, não sobre
   * a venda, e o alcance é pela equipe de hoje, não pela da gravação.
   */
  VENDAS_ACOMPANHAMENTO: '/vendas/acompanhamento',
  /*
   * Os quatro endereços da Fase 9 — painéis e herança.
   *
   * Todos com rota PRÓPRIA, e nenhum reaproveitando a URL da cobrança. O
   * motivo é o mesmo nos quatro: `/painel-lider` desenha recebimento, acordo e
   * quartil, e `/admin/lixeira` restaura acordo. Fazer a mesma URL trocar de
   * tela por produto criaria um componente com dois modos e um `if` de
   * produto no meio — que é exatamente o que `menuLateral` e `ProtectedRoute`
   * existem para não precisar.
   *
   * As CHAVES, ao contrário das rotas, são reaproveitadas: `ver_painel_lider`,
   * `ver_painel_diretoria`, `ver_lixeira` e `analitico_sub_desafios` já
   * existem, com escopo próprio, e a pergunta que fazem é a mesma dos dois
   * lados. Criar chave nova exigiria encostar na cadeia de
   * `fn_permissoes_catalogo()`, que já se partiu uma vez aqui.
   */
  VENDAS_PAINEL_LIDER: '/vendas/painel-lider',
  VENDAS_PAINEL_DIRETORIA: '/vendas/painel-diretoria',
  VENDAS_LIXEIRA: '/vendas/lixeira',
  VENDAS_DESAFIOS: '/vendas/desafios',
  /**
   * O Controle de Números, do setor Núcleo de Inteligência e Gestão.
   *
   * Duas rotas, e não uma que muda de cara: são telas com finalidades
   * diferentes — uma cadastra e prepara, a outra consulta e distribui — e
   * dividir uma URL entre as duas faria um componente carregar dois modos.
   */
  CONTROLE_NUMEROS: '/controle-numeros',
  MEUS_CHIPS: '/meus-chips',
  /** O painel do Núcleo, separado do Dashboard da cobrança (11/09/2026). */
  DASHBOARD_ADM: '/dashboard-adm',
  /**
   * A tela mínima do celular (PWA). No celular, quem recebe no próprio nome cai
   * aqui depois do login — ver `lib/mobile/preferencia.ts` e a spec
   * docs/superpowers/specs/2026-09-30-mobile-pwa-push-design.md.
   */
  MOBILE: '/m',
  /**
   * A visão da EQUIPE no celular: líder cai aqui; o elite chega pela troca
   * Eu / Equipe da `/m`. Spec: docs/superpowers/specs/2026-09-30-mobile-lideranca-design.md.
   */
  MOBILE_EQUIPE: '/m/equipe',
  MOBILE_SETOR: '/m/setor',
  COMEMORACOES: '/comemoracoes',
  /**
   * Área dos criadores. NÃO entra em menu nenhum de propósito — chega-se aqui
   * por cinco cliques rápidos no logo (ver `useEasterEggCriadores`). A rota
   * existir não é falha de segurança: não há dado do Gestão nela.
   */
  CREATORS_LAB: '/creators',
  /** Desafio Cobrança (folgar mais cedo): configuração, ajustes e hora a hora. Só super_admin. */
  DESAFIO_COBRANCA: '/desafio-cobranca',
  DESAFIO_VALE: '/desafio-vale',
} as const;

export const STATUS_LABELS: Record<string, string> = {
  verificar_pendente: 'Verificar',
  pago: 'Pago',
  nao_pago: 'Não Pago',
};

export const STATUS_COLORS: Record<string, string> = {
  verificar_pendente: 'bg-warning/15 text-warning border-warning/30',
  pago: 'bg-success/15 text-success border-success/30',
  nao_pago: 'bg-destructive/15 text-destructive border-destructive/30',
};

export const TIPO_LABELS: Record<string, string> = {
  boleto: 'Boleto',
  cartao_recorrente: 'Cartão Recorrente',
  pix_automatico: 'Pix automático',
  cartao: 'Cartão',
  pix: 'Pix',
};

export const TIPO_COLORS: Record<string, string> = {
  boleto: 'bg-chart-1/15 text-chart-1 border-chart-1/30',
  cartao_recorrente: 'bg-chart-3/15 text-chart-3 border-chart-3/30',
  pix_automatico: 'bg-chart-2/15 text-chart-2 border-chart-2/30',
  cartao: 'bg-chart-3/15 text-chart-3 border-chart-3/30',
  pix: 'bg-chart-2/15 text-chart-2 border-chart-2/30',
};

/**
 * Rótulo de cada cargo — a coluna `nome` de `public.cargos`, via o espelho
 * `lib/cargos.ts`. `rh` (migration 20260823200000) e `assistente_adm`
 * (20260911120000) não entram em lista de liderança nem de escopo: o alcance
 * deles sai das chaves do painel.
 */
export const PERFIL_LABELS: Record<string, string> = CARGOS_DERIVADOS.rotulos;

export const PERFIL_COLORS: Record<string, string> = {
  operador:      'bg-role-operador/10 text-role-operador border-role-operador/30',
  lider:         'bg-role-lider/10 text-role-lider border-role-lider/30',
  elite:         'bg-role-elite/10 text-role-elite border-role-elite/30',
  gerencia:      'bg-role-gerencia/10 text-role-gerencia border-role-gerencia/30',
  diretoria:     'bg-role-diretoria/10 text-role-diretoria border-role-diretoria/30',
  administrador: 'bg-role-admin/10 text-role-admin border-role-admin/30',
  super_admin:   'bg-role-super/10 text-role-super border-role-super/30',
  ouvidoria:     'bg-teal-500/10 text-teal-600 border-teal-500/30',
  rh:            'bg-fuchsia-500/10 text-fuchsia-600 border-fuchsia-500/30',
  /*
   * Vermelho, no tom claro dos outros cargos.
   *
   * Nasceu sólido (`bg-red-600 text-white` com sombra) para casar com a etiqueta
   * ADM do chat. No header ficou gritando e mais alto que a linha do texto,
   * desalinhando o bloco do perfil — pedido de 14/09/2026 foi manter o vermelho
   * e perder o peso. O que ainda o separa do administrador (rosado, matiz 10) é
   * o vermelho puro e a borda mais marcada.
   */
  assistente_adm: 'bg-red-500/10 text-red-600 border-red-500/50 dark:text-red-400',
};

// Perfis com acesso de líder (visão de setor + equipe).
// Ouvidoria herda os gates de líder também no banco (fn_user_has_any_role,
// migration 20260717b) — manter os dois lados espelhados.
export const PERFIS_LIDER = ['lider', 'elite', 'gerencia', 'ouvidoria'] as const;
// Perfis com acesso de admin (visão global)
export const PERFIS_ADMIN: readonly PerfilUsuario[] = CARGOS_DERIVADOS.acessoTotal;
// Perfis com acesso de diretoria (analíticos globais sem edição)
export const PERFIS_DIRETORIA = ['diretoria'] as const;

// Hierarquia numérica de cargos (quanto maior, mais alto)
// Sai de `cargos.nivel`. `rh` e `assistente_adm` não têm nível: a hierarquia
// numérica nunca os incluiu, e definir um é decisão, não cópia.
export const PERFIL_NIVEL: Record<string, number> = CARGOS_DERIVADOS.niveis as Record<string, number>;

// `PERFIS_VISAO_SETOR` e `PERFIS_VISAO_EMPRESA_RESTRITA` saíram na fase 3 da
// reorganização de cargos (02/10/2026): a única tela que perguntava "este
// cargo está preso ao setor?" (Campanha Fácil) passou a perguntar ao painel,
// pela chave `campanha_escopo_todos_setores`.

export function isPerfilLider(perfil: string): boolean {
  return PERFIS_LIDER.includes(perfil as typeof PERFIS_LIDER[number]);
}
export function isPerfilAdmin(perfil: string): boolean {
  return PERFIS_ADMIN.includes(perfil as PerfilUsuario);
}
export function isPerfilDiretoria(perfil: string): boolean {
  return PERFIS_DIRETORIA.includes(perfil as typeof PERFIS_DIRETORIA[number]);
}
export function isPerfilAdminOuLider(perfil: string): boolean {
  return isPerfilAdmin(perfil) || isPerfilLider(perfil);
}

// Quem pode AUTORIZAR uma tabulação é a chave `acordos_autorizar_tabulacao`
// do painel, conferida também por `fn_transferir_acordo_nr` (20260824200000).
// A lista `PERFIS_AUTORIZADORES` e `podeAutorizarTabulacao`, que vieram antes
// dela, saíram na fase 3 da reorganização de cargos (02/10/2026).

/**
 * Cargos que CONTAM como operador no recebimento.
 *
 * `elite` é operador que também lidera: ele atende, tabula e o dinheiro dele
 * entra no relatório como o de qualquer um. Por isso aparece no filtro de
 * operadores, no ranking, nos quartis e no Painel do Líder — e por isso pode
 * receber o vínculo de um acordo registrado por outra pessoa.
 *
 * ⚠️ Esta lista existe porque a mesma pergunta estava respondida em QUATRO
 * lugares, e um deles discordava:
 *
 *   • `QuartisOperadores`  → `['operador', 'elite']`
 *   • `PainelLider`        → `['operador', 'elite']`
 *   • `pixAutomaticoView`  → `=== 'operador'`  ← elite sumia do Pix
 *   • `useAnalytics`       → `['operador', 'elite', 'gerencia']`
 *
 * O efeito era um usuário `elite` visível no ranking e nos quartis, mas ausente
 * do filtro de operadores do Pix Automático e das sugestões de vínculo — apesar
 * de o recebimento dele contar em todos os lados. Mesmo defeito que
 * `PERFIS_AUTORIZADORES` documenta para a autorização de tabulação.
 *
 * NÃO inclui `lider`, `gerencia`, `diretoria`, `administrador` nem `super_admin`:
 * esses supervisionam, não recebem em nome próprio.
 *
 * O mapa de NOMES de `useAnalytics` continua mais amplo de propósito — ele
 * resolve rótulo para exibição, e um acordo antigo pode apontar para alguém que
 * hoje é gerência. Rotular é diferente de contar.
 *
 * As telas de GESTÃO de pessoas (`AdminEquipes`, `AdminDiretoExtra`) também têm
 * lista própria com `lider`: lá a pergunta é "quem pode ser membro de equipe",
 * e não "quem conta no recebimento".
 */
export const PERFIS_QUE_CONTAM_NO_RECEBIMENTO: readonly PerfilUsuario[] = CARGOS_DERIVADOS.contamNoRecebimento;

/**
 * Cargos de LIDERANÇA que podem receber um ajuste manual de recebimento.
 *
 * Não é a mesma pergunta de `PERFIS_QUE_CONTAM_NO_RECEBIMENTO`, e por isso é
 * outra lista. Lá a pergunta é "quem produz recebimento", e a resposta exclui
 * quem supervisiona — um líder no ranking disputaria quartil com o próprio
 * time. Aqui a pergunta é "quem pode receber um lançamento por fora", e um
 * valor no nome do líder ou do gerente do setor é lançamento legítimo: foi o
 * pedido de 03/09/2026.
 *
 * `diretoria`, `administrador` e `super_admin` ficam de fora: eles não
 * pertencem a um setor (ver `CARGOS_DA_EMPRESA`), e um ajuste precisa cair em
 * algum setor para entrar na soma.
 */
export const PERFIS_LIDERANCA_AJUSTE = ['lider', 'gerencia'] as const;

/**
 * Cargos que LIDERAM equipe sem receber em nome próprio.
 *
 * Responde uma pergunta de DADO, não de acesso: «esta pessoa tem recebimento
 * pessoal para mostrar?». No celular (`lib/mobile/preferencia.ts`), quem está
 * aqui abre a visão da equipe em vez da tela pessoal — porque a pessoal dele
 * seria vazia. O ACESSO à visão da equipe continua sendo a chave
 * `ver_painel_lider` na rota, como o Painel do Líder.
 *
 * É o complemento de `PERFIS_QUE_CONTAM_NO_RECEBIMENTO` para quem lidera: o
 * elite está lá (recebe e lidera), o líder está aqui (só lidera).
 */
export const PERFIS_QUE_SO_LIDERAM: readonly PerfilUsuario[] = CARGOS_DERIVADOS.soLideram;

/**
 * Cuidam de um setor sem receber nem liderar equipe — a gerência. No app do
 * celular abrem na tela do setor (06/10/2026). Derivado dos atributos do cargo.
 */
export const PERFIS_QUE_SUPERVISIONAM_SETOR: readonly PerfilUsuario[] = CARGOS_DERIVADOS.supervisionamSetor;

/** Este cargo conta como operador no recebimento? Ver a lista acima. */
export function contaNoRecebimento(perfil: string | null | undefined): boolean {
  return (PERFIS_QUE_CONTAM_NO_RECEBIMENTO as readonly string[])
    .includes(String(perfil ?? '').toLowerCase().trim());
}

/**
 * Cargos que pertencem à EMPRESA, não a um setor.
 *
 * Diretoria, administrador e super_admin supervisionam a operação inteira. Ter
 * um `setor_id` neles não descrevia nada verdadeiro — era um valor de
 * preenchimento, herdado do formulário de criação, que escolhia sozinho o
 * primeiro setor da lista.
 *
 * E não era inofensivo. Duas telas resolvem o setor com
 * `setorId ?? perfil?.setor_id`: o pai passava `null` querendo dizer "todos os
 * setores", o `??` caía no setor de preenchimento e a diretoria via UM setor —
 * exatamente o contrário do que a tela pretendia. O sintoma aparecia em
 * `DesempenhoEquipes` e em `QuartisOperadores`, onde a opção "Todos os setores"
 * voltava calada para um setor só.
 *
 * Com `setor_id` nulo, esse `??` não tem para onde cair e a intenção do pai
 * sobrevive. O nulo é sustentado em três frentes que precisam concordar:
 *
 *   • `perfis.setor_id` é nullable desde sempre — nada no banco exigia valor;
 *   • `ver_todos_setores` é `true` para os três cargos nas DUAS empresas, então
 *     todo guarda `if (!perfil?.setor_id && !verTodosSetores) return` passa;
 *   • o gatilho `fn_perfis_escopo_empresa` (migration 20260817160000) zera
 *     `setor_id`/`equipe_id` na gravação, para o nulo não depender de nenhuma
 *     tela lembrar de mandá-lo.
 *
 * ⚠️ Não confunda com `PERFIS_ADMIN` (quem tem visão global) nem com
 * `PERFIS_VISAO_EMPRESA_RESTRITA` (quem vê a empresa mas só do próprio cargo
 * para cima). Aqui a pergunta é uma só: **esta pessoa pertence a um setor?**
 * `gerencia` responde SIM — tem `ver_todos_setores = false` e continua sendo de
 * um setor.
 */
export const PERFIS_ESCOPO_EMPRESA: readonly PerfilUsuario[] = CARGOS_DERIVADOS.escopoEmpresa;

/** Este cargo pertence à empresa em vez de a um setor? Ver a lista acima. */
export function ehEscopoEmpresa(perfil: string | null | undefined): boolean {
  return (PERFIS_ESCOPO_EMPRESA as readonly string[])
    .includes(String(perfil ?? '').toLowerCase().trim());
}

export const TODAS_EMPRESAS_SELECT_VALUE = 'all';

/**
 * Data de hoje (yyyy-MM-dd) no fuso de São Paulo, seja qual for o fuso da máquina.
 *
 * ⚠️  A versão anterior estava errada justamente nas máquinas dos usuários. Ela
 * fazia `now.getTime() + (getTimezoneOffset() + (-180)) * 60000` e depois
 * `toISOString()`. Mas `getTime()` já é um instante ABSOLUTO — somar o offset
 * local a ele não converte fuso nenhum, só desloca o instante. Numa máquina em
 * BRT (`getTimezoneOffset() === 180`) o termo zerava e o `toISOString()` devolvia
 * a data em **UTC**: das 21h à meia-noite, "hoje" virava amanhã. Isso afetava
 * `isAtrasado` (acordo do dia aparecia atrasado), o filtro "apenas hoje" e o dia
 * inicial do recebimento diário.
 *
 * `Intl` com `timeZone` faz a conversão de verdade e continua correto se o fuso
 * da máquina mudar (ou se o Brasil voltar a ter horário de verão).
 */
export function getTodayISO(): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year:  'numeric',
    month: '2-digit',
    day:   '2-digit',
  }).formatToParts(new Date());

  const parte = (tipo: string): string => partes.find(p => p.type === tipo)?.value ?? '';
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}

export function formatCurrency(value: unknown): string {
  // Aceita number | string | null | undefined — delega para safeNum internamente
  const n = typeof value === 'number' ? value : Number(String(value ?? '0').replace(/[^\d,.-]/g,'').replace(',','.')) || 0;
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}

export function formatDate(date: string): string {
  if (!date) return '-';
  const [year, month, day] = date.split('T')[0].split('-');
  return `${day}/${month}/${year}`;
}

export function formatPhone(phone: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) return `(${digits.slice(0,2)}) ${digits.slice(2,7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0,2)}) ${digits.slice(2,6)}-${digits.slice(6)}`;
  return phone;
}

/** Normaliza e formata telefone para PaguePlay: aceita 11 dígitos ou 13 com prefixo +55. */
export function formatarTelefonePP(raw: string): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('55')) d = d.slice(2);
  if (d.length !== 11) return raw.trim() || null;
  return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
}

export function gerarLinkWhatsapp(whatsapp: string, mensagem: string): string {
  const numero = whatsapp.replace(/\D/g, '');
  const texto = encodeURIComponent(mensagem);
  return `https://wa.me/55${numero}?text=${texto}`;
}

export function interpolarMensagem(
  template: string,
  dados: { nome_cliente: string; nr_cliente: string; valor: number; vencimento: string }
): string {
  return template
    .replace(/\{\{nome_cliente\}\}/g, dados.nome_cliente)
    .replace(/\{\{nr_cliente\}\}/g, dados.nr_cliente)
    .replace(/\{\{valor\}\}/g, formatCurrency(dados.valor))
    .replace(/\{\{vencimento\}\}/g, formatDate(dados.vencimento));
}

export { parseBRL as parseCurrencyInput } from '@/lib/money';

export function isAtrasado(vencimento: string, status: string): boolean {
  if (['pago', 'nao_pago'].includes(status)) return false;
  return vencimento < getTodayISO();
}

// ─────────────────────────────────────────────────────────────────────────────
// PaguePlay-specific constants and helpers
// ─────────────────────────────────────────────────────────────────────────────

// PaguePlay salva 'boleto' no banco para Boleto/PIX; 'cartao' para Cartão de Crédito
export const TIPO_OPTIONS_PAGUEPLAY = ['boleto', 'cartao'] as const;
export const PARCELAS_MAX_PAGUEPLAY = 12;
export const ESTADOS_BRASIL = [
  'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG',
  'PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO',
] as const;

export const STATUS_LABELS_PAGUEPLAY: Record<string, string> = {
  verificar_pendente: 'Pendente',
  pago: 'Pago',
  nao_pago: 'Não Pago',
};

export const TIPO_LABELS_PAGUEPLAY: Record<string, string> = {
  boleto: 'Boleto / PIX',
  cartao: 'Cartão de Crédito',
  // Manter pix para compatibilidade com registros legados
  pix: 'Boleto / PIX',
};

/**
 * Segue a regra Cofen (o jeito PaguePlay)? Para a empresa da pessoa logada,
 * responde pela regra do setor dela (`lib/regraDoSetor.ts`); sem setor, ou
 * para outra empresa, pela `empresas.variante` (`lib/variante.ts`).
 */
export function isPaguePlay(slug: string): boolean {
  const regra = regraDaSessao(slug);
  if (regra) return regra === 'cofen';
  return varianteDoSlug(slug) === 'pagueplay';
}

// ─────────────────────────────────────────────────────────────────────────────
// PaguePlay — Distribuição de receita (Cofen/Coren/H.O.)
//
// O H.O. (Honorários Operacionais) é o que fica na PaguePlay e é a base das
// metas. O percentual deixou de ser constante em 29/09/2026: mora em
// `empresas.config.ho_percentual` (padrão 22,60%) — ver `lib/hoPercentual.ts`.
// No analítico ele nem é usado: o H.O. vem pronto da coluna do relatório.
//
// Coren/Cofen são o restante, na proporção 3:1 de sempre — ver
// `repassePercentuais`.
// ─────────────────────────────────────────────────────────────────────────────

/** H.O. de um valor bruto, no percentual configurado da empresa. */
export function calcHO(valorBruto: number): number {
  return valorBruto * getHoPercentual();
}

/** Repasse ao Coren a partir do valor bruto. */
export function calcCoren(valorBruto: number): number {
  return valorBruto * repassePercentuais().coren;
}

/** Repasse ao Cofen a partir do valor bruto. */
export function calcCofen(valorBruto: number): number {
  return valorBruto * repassePercentuais().cofen;
}

export function getStatusLabels(slug: string): Record<string, string> {
  return isPaguePlay(slug) ? STATUS_LABELS_PAGUEPLAY : STATUS_LABELS;
}

export function getTipoLabels(slug: string): Record<string, string> {
  return isPaguePlay(slug) ? TIPO_LABELS_PAGUEPLAY : TIPO_LABELS;
}

export function getTipoOptions(slug: string): readonly string[] {
  return isPaguePlay(slug) ? TIPO_OPTIONS_PAGUEPLAY : (Object.keys(TIPO_LABELS) as string[]);
}

export const PARCELAS_MAX_DEFAULT = 99;   // 2 digitos: o campo da BookPlay e digitavel e ignora o 3o

export const INSTITUICOES_OPTIONS = [
  'MUNDIAL EDITORA',
  'BOOKPLAY',
  'FACULDADE BOOKPLAY',
  'FACULDADE PLAY',
] as const;

export function getMaxParcelas(slug: string): number {
  return isPaguePlay(slug) ? PARCELAS_MAX_PAGUEPLAY : PARCELAS_MAX_DEFAULT;
}

/**
 * Extracts the Brazilian state code stored as a prefix in the observacoes field.
 * Format: "[ESTADO:SP]\nRest of text"
 */
export function extractEstado(observacoes: string | null | undefined): string {
  if (!observacoes) return '';
  const match = observacoes.match(/^\[ESTADO:([A-Z]{2})\]/);
  return match ? match[1] : '';
}

/**
 * Returns the state (UF) for an acordo.
 * Prefers the dedicated estado_uf column (populated after the DB migration).
 * Falls back to the legacy regex extraction from observacoes.
 */
export function getEstadoFromAcordo(
  acordo: { estado_uf?: string | null; observacoes?: string | null }
): string {
  return acordo.estado_uf ?? extractEstado(acordo.observacoes);
}

/**
 * UF do acordo, ou `null` quando não há nenhuma.
 *
 * Diferente de `getEstadoFromAcordo`, que devolve `''` para "sem estado" e usa
 * `??` — o que deixa passar `estado_uf: ''`, gravado como string vazia, como se
 * fosse um estado válido. Aqui vazio e espaços contam como ausente, e a saída é
 * `null`, que é o que uma checagem de obrigatoriedade precisa.
 *
 * A coluna é `char(2)`, então o Postgres devolve valor preenchido com espaço —
 * o `trim` não é decorativo.
 */
export function ufDoAcordo(
  acordo: { estado_uf?: string | null; observacoes?: string | null },
): string | null {
  const daColuna = (acordo.estado_uf ?? '').trim().toUpperCase();
  if (daColuna) return daColuna;
  const doPrefixo = extractEstado(acordo.observacoes).trim().toUpperCase();
  return doPrefixo || null;
}

/**
 * Extracts the link/observation text from observacoes, stripping any estado prefix.
 */
export function extractLinkAcordo(observacoes: string | null | undefined): string {
  if (!observacoes) return '';
  return observacoes.replace(/^\[ESTADO:[A-Z]{2}\]\n?/, '');
}

/**
 * Builds the observacoes string from estado + link for PaguePlay storage.
 */
export function buildObservacoesComEstado(estado: string, link: string): string | null {
  const parts: string[] = [];
  if (estado) parts.push(`[ESTADO:${estado}]`);
  if (link?.trim()) parts.push(link.trim());
  return parts.length > 0 ? parts.join('\n') : null;
}
