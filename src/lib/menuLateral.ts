/**
 * menuLateral.ts — QUAIS abas o menu tem, e quem enxerga cada uma.
 *
 * ## Por que isto saiu do `Layout.tsx`
 *
 * A lista e o filtro moravam dentro do componente, e enquanto o menu só era
 * desenhado para quem estava logado isso bastava. O editor de ordem mudou a
 * pergunta: ele precisa mostrar **o menu de OUTRO cargo**, para o super_admin
 * arrastar as abas na ordem que aquele cargo vai ver.
 *
 * Reescrever o filtro dentro do editor daria duas réguas para a mesma decisão,
 * e a segunda envelheceria: aba nova entra no `NAV_ITEMS`, o menu de verdade
 * passa a mostrá-la e a prévia do editor continua com a lista de ontem. Aqui a
 * régua é uma só, parametrizada por quem pergunta.
 *
 * ## O que o filtro NÃO é
 *
 * Não é barreira de segurança. Quem manda no dado é a RLS; esconder um item de
 * menu é conforto. É por isso que a prévia por cargo pode ser aproximada nas
 * duas concessões que dependem de PESSOA (ver `ContextoMenu` abaixo) sem que
 * isso vire um risco: errar a prévia mostra uma aba a mais num desenho, nunca
 * concede acesso a coisa nenhuma.
 *
 * ## O recorte por setor que existiu aqui
 *
 * Entre 10 e 11/09/2026 houve um terceiro eixo, o SETOR (`nucleo: 'so' |
 * 'fora'`), para o Núcleo de Inteligência e Gestão não herdar a cobrança
 * inteira pelo cargo `operador`. O Núcleo ganhou cargo próprio,
 * `assistente_adm`, sem as chaves da cobrança, e o eixo saiu:
 * `menuLateral.nucleo.contrato.test.ts` trava que ele não volta.
 */
import {
  LayoutDashboard, FileText, Plus, Users, Settings, Trash2, TrendingUp,
  BarChart3, Upload, BarChart2, Megaphone, MessageSquarePlus,
  Ticket, ClipboardList, ClipboardCheck, Smartphone, MessageCircle, Gauge,
  ShoppingBag, Handshake, Send, Zap, Network, Tv, KeyRound, ShieldCheck, Headset, Clock,
  UtensilsCrossed, ChefHat, SlidersHorizontal,
} from 'lucide-react';
import { CARGOS_MODO_TV, ROUTE_PATHS } from '@/lib/index';
import { passaTravaBancoHoras } from '@/lib/bancoHoras/liberacao';
import { atendeCantina, passaTravaCantina } from '@/lib/cantinaLiberacao';
import { produtoPermite, type Produto } from '@/lib/produto';

export interface NavItem {
  label: string;
  icon: React.ElementType;
  to: string;
  roles?: string[];
  /**
   * Em quais PRODUTOS esta aba existe. Obrigatório na prática: sem a lista, a
   * aba não aparece em lugar nenhum.
   *
   * É uma lista BRANCA, e essa é a mudança de 25/08. Antes a régua era por
   * exclusão (`hiddenForPaguePay`), e uma aba sem marcação aparecia em todo
   * tenant — o Comercial abriu mostrando Acordos, Novo Acordo e Campanha
   * Fácil, a cobrança inteira, vazia. Com lista branca, esquecer de declarar
   * some com a aba: o erro fica visível em vez de vazar.
   *
   * Não confundir com os dois campos abaixo. Aqui se decide QUAL PRODUTO; lá,
   * qual das duas empresas de cobrança.
   */
  produtos?: readonly Produto[];
  /**
   * Oculta na PaguePlay. Distinção INTERNA da cobrança — as duas empresas
   * cobram, mas nem toda tela serve às duas. Não tem efeito fora de `cobranca`,
   * porque fora dela a aba já não existe.
   */
  hiddenForPaguePay?: boolean;
  /** Oculta na BookPlay. Mesma natureza do campo acima. */
  hiddenForBookplay?: boolean;
  /** Chave de `cargos_permissoes` que precisa estar true (admin bypassa) */
  permissaoKey?: string;
  /**
   * Rota da aba que esta segue de perto. Só pesa quando o cargo tem uma ordem
   * de menu SALVA anterior a esta aba: em vez de ir para o fim da lista, ela
   * entra logo abaixo da vizinha. Ver `ordenarMenu`.
   */
  depoisDe?: string;
}

/**
 * As abas que toda operação tem, seja qual for o produto.
 *
 * Três, e a lista é curta de propósito: a porta de entrada, cadastrar gente e
 * configurar a empresa. Todo o resto — acordo, recebimento, meta, analítico —
 * é vocabulário da cobrança e não significa nada em Vendas ou RH.
 *
 * A Lixeira esteve aqui por um dia e saiu: ela lista ACORDOS excluídos, não
 * "coisas apagadas" em geral. Foi o tipo de engano que a lista branca torna
 * barato — reclassificar é mudar uma constante, e nada vazou enquanto isso,
 * porque a tela é isolada por empresa.
 */
const TODOS_OS_PRODUTOS: readonly Produto[] = ['cobranca', 'comercial', 'rh'];

/** Só cobrança. O apelido existe para a lista abaixo ficar legível. */
const SO_COBRANCA: readonly Produto[] = ['cobranca'];

/**
 * Só o Comercial. Nasceu com a aba Vendas, em 15/09/2026.
 *
 * É o primeiro apelido que aponta para fora da cobrança, e a existência dele é
 * a prova de que a lista branca de 25/08 valeu: acrescentar a primeira aba de
 * um produto novo não exigiu revisar aba nenhuma das outras — o que não declara
 * `comercial` continua sem aparecer lá.
 */
const SO_COMERCIAL: readonly Produto[] = ['comercial'];

/**
 * As duas operações que já existem de verdade.
 *
 * Não é «todos menos RH»: é a lista das abas cuja tela é neutra o bastante
 * para servir às duas, e que alguém conferiu que serve. Tickets é a primeira
 * — chamado, fila e chat não têm vocabulário de produto.
 *
 * Escrever `TODOS_OS_PRODUTOS` aqui seria mais curto e estaria errado: o RH
 * não tem tela nenhuma, nem cargo, nem gente, e uma aba que aparece lá é uma
 * aba que ninguém revisou aparecendo para ninguém.
 */
const COBRANCA_E_COMERCIAL: readonly Produto[] = ['cobranca', 'comercial'];

/**
 * A primeira aba do produto RH: o Quadro de Pessoal (20/10/2026). Ela mora nos
 * dois porque o RH entra por qualquer um — pela empresa Recursos Humanos, de
 * onde vê todas as operações, ou pela cobrança, de onde vê a sua.
 */
const COBRANCA_E_RH: readonly Produto[] = ['cobranca', 'rh'];

/** Só o sistema do RH (a empresa Recursos Humanos). Nasceu com os Usuários do RH, 13/11/2026. */
const SO_RH: readonly Produto[] = ['rh'];

/**
 * Só a Cantina (22/10/2026): a empresa de quem atende os pedidos de lanche.
 * Ela vê o painel e mais nada — nem Dashboard, nem Usuários, nem o chat.
 */
const SO_CANTINA: readonly Produto[] = ['cantina'];

export const NAV_ITEMS: NavItem[] = [
  // A única aba que existe em todo produto por necessidade: é a rota `/`, a
  // porta de entrada. O que ela DESENHA muda por produto — ver `Dashboard`.
  // O RH não tem Dashboard (13/11/2026): a `/` dele é o Quadro de Pessoal.
  { label: 'Dashboard',        icon: LayoutDashboard, to: ROUTE_PATHS.DASHBOARD,           produtos: COBRANCA_E_COMERCIAL, permissaoKey: 'ver_dashboard' },
  // Dashboard – ADM — o painel do Núcleo de Inteligência e Gestão, separado do
  // da cobrança. `hiddenForPaguePay` porque o Núcleo existe só na BookPlay. Quem
  // abre é a chave, que nasce só no Assistente ADM; para ele é também a tela
  // inicial — ver a `alternativa` da rota `/`, em App.tsx.
  { label: 'Dashboard – ADM',  icon: Gauge,           to: ROUTE_PATHS.DASHBOARD_ADM,       produtos: SO_COBRANCA, hiddenForPaguePay: true, permissaoKey: 'ver_dashboard_adm' },
  // Visibilidade especial (PaguePlay + gate de rollout) — ver filtro abaixo
  { label: 'Solicitar Atendimento', icon: MessageSquarePlus, to: ROUTE_PATHS.SOLICITACOES_WHATSAPP, produtos: SO_COBRANCA, permissaoKey: 'ver_solicitacoes_whatsapp' },
  // `ver_tickets` decide quem tem a porta; o interruptor em `tickets_config` e o
  // cadastro de atendentes decidem quando ela abre. Ate 23/08 nao havia chave
  // nenhuma aqui, e o cargo escrito na rota era o unico dono da decisao.
  // Tickets — nas DUAS operações desde a Fase 9 (15/09/2026). Nada na tela é
  // de cobrança: ela é chamado, fila, atendente e chat, tudo por empresa. O que
  // era de cobrança eram duas CATEGORIAS do formulário, e elas ganharam
  // `produtos` em `Tickets/categorias.ts` — quem vende escolhe «erro em venda»
  // e «divergência no fechamento» no lugar delas.
  { label: 'Tickets',          icon: Ticket,          to: ROUTE_PATHS.TICKETS,             produtos: COBRANCA_E_COMERCIAL, permissaoKey: 'ver_tickets' },
  // RH Gestão. Sem lista de cargo: quem abre é a chave, e o alcance de dentro
  // vem dos níveis da aba. É o padrão das abas já convertidas.
  //
  // Fica em `cobranca` e NÃO no produto `rh`: esta aba é a gestão de pessoal
  // DA cobrança (célula, fechamento, lançamento), construída sobre os setores
  // e equipes dela. O produto `rh`, quando tiver tela, terá a sua — com a
  // visão das quatro empresas, que esta não tem.
  { label: 'RH Gestão',        icon: ClipboardList,   to: ROUTE_PATHS.RH_GESTAO,           produtos: SO_COBRANCA, permissaoKey: 'ver_rh_gestao' },
  // Quadro de Pessoal (20/10/2026) — setores e equipes vistos pelo RH, só
  // leitura. A chave é a do RH Gestão, e o filtro abaixo pede também o alcance
  // «todos os setores» daquela aba: é ele que faz do cargo «o RH», e não o
  // líder que preenche a premiação da própria equipe.
  { label: 'Quadro de Pessoal', icon: Network,        to: ROUTE_PATHS.RH_QUADRO,           produtos: COBRANCA_E_RH, permissaoKey: 'ver_quadro_pessoal', depoisDe: ROUTE_PATHS.RH_GESTAO },
  // Usuários do RH (13/11/2026): todas as operações, com o online por cidade.
  // Não é a aba de administrar cadastro — essa é das operações.
  { label: 'Usuários',         icon: Users,           to: ROUTE_PATHS.RH_USUARIOS,         produtos: SO_RH, permissaoKey: 'ver_quadro_pessoal', depoisDe: ROUTE_PATHS.RH_QUADRO },
  // Fechamento — a planilha de fechamento da gerência. Só BookPlay. A chave
  // nasce desligada para todo cargo configurável: hoje o item aparece só para
  // quem tem acesso total, e a gerência entra quando alguém ligar no painel.
  { label: 'Fechamento',       icon: ClipboardCheck,  to: ROUTE_PATHS.FECHAMENTO,          produtos: SO_COBRANCA, hiddenForPaguePay: true, permissaoKey: 'ver_fechamento' },
  // Banco de Horas (18/11/2026) — o relatório do DP, aba própria. Só BookPlay,
  // como o Fechamento. Nasce desligada para todo cargo configurável.
  { label: 'Banco de Horas',   icon: Clock,           to: ROUTE_PATHS.BANCO_HORAS,         produtos: SO_COBRANCA, hiddenForPaguePay: true, permissaoKey: 'ver_banco_horas', depoisDe: ROUTE_PATHS.FECHAMENTO },
  // Controle de Números — a área do Núcleo de Inteligência e Gestão.
  // `hiddenForPaguePay` porque o setor existe só na BookPlay. Quem abre é a
  // chave, e ela nasce só no cargo do Núcleo, `assistente_adm` (11/09/2026). A
  // RLS ainda exige o setor apontado em `numeros_config`, então a chave ligada
  // por engano em outro cargo abre uma tela vazia, e não o módulo.
  { label: 'Controle de Números', icon: Smartphone,     to: ROUTE_PATHS.CONTROLE_NUMEROS,  produtos: SO_COBRANCA, hiddenForPaguePay: true, permissaoKey: 'ver_controle_numeros' },
  // Meus Chips — a outra ponta, e esta nasce LIGADA: todo cargo de setor
  // enxerga a aba, e o escopo de dentro decide se ela mostra o setor ou só o que
  // foi lançado para a pessoa. Operador sem número nenhum vê a tela vazia, com a
  // explicação. O Assistente ADM também a recebe, com a visão do setor, para
  // acompanhar a distribuição.
  { label: 'Meus Chips',       icon: MessageCircle,  to: ROUTE_PATHS.MEUS_CHIPS,        produtos: SO_COBRANCA, hiddenForPaguePay: true, permissaoKey: 'ver_meus_chips' },
  // Comemorações virou aba dentro de Usuários (BookPlay e PaguePlay) — sem
  // item de menu. A rota antiga redireciona para lá.
  // `diretoria` estava fora da lista, embora `ver_acordos` seja true para o
  // cargo na BookPlay: a rota abria por URL e o item não aparecia no menu.
  // A aba Vendas — Comercial. O que Acordos é para a cobrança, ela é para o
  // comercial: a tela do dia a dia de quem produz. E, como Acordos, é uma aba
  // de produto só — venda não significa nada em cobrança nem em RH.
  { label: 'Vendas',           icon: ShoppingBag,     to: ROUTE_PATHS.VENDAS,              produtos: SO_COMERCIAL, permissaoKey: 'ver_vendas' },
  // Indicações — o que acontece ANTES da venda. Chave própria, e não
  // `ver_vendas`: quem prospecta pode precisar do ranking do setor sem ver a
  // carteira de ninguém.
  { label: 'Indicações',       icon: Handshake,       to: ROUTE_PATHS.VENDAS_INDICACOES,   produtos: SO_COMERCIAL, permissaoKey: 'ver_indicacoes' },
  // ## O menu do Comercial encolheu duas vezes
  //
  // **16/09/2026** — «criou várias abas que não têm sentido ser separadas.» O
  // menu tinha 14 itens, e a BookPlay já havia resolvido o mesmo problema
  // dobrando telas da mesma família numa só:
  //
  //   Metas de Vendas .. aba «Metas» de Usuários, como a Metas da BookPlay
  //   Acompanhamento ... aba de Usuários — é feedback e ausência de PESSOA
  //   Fechamento ....... aba de Importar Vendas
  //   Desafios ......... aba do Painel Líder; na cobrança mora no Analítico,
  //                      que o Comercial não tem
  //
  // **21/09/2026** — «tira a aba Importar Vendas e joga o que tem dentro, de
  // forma estruturada, lá no painel diretoria.» O item saiu daqui, e o que
  // havia nele virou aba do Painel Diretoria, cada pergunta na sua:
  //
  //   carregar o arquivo ........... aba «Importar relatório»
  //   de qual setor é cada franquia  aba «Setores a vincular»
  //   conferir as camadas .......... aba «Geral × prévia»
  //   histórico de cargas .......... aba «Histórico de importações»
  //   fechamento do setor .......... aba «Fechamento do setor»
  //
  // ⚠️ Consequência: importar passou a exigir `ver_painel_diretoria` ALÉM de
  // `ver_importacoes_vendas`. Quem tinha só a segunda perdeu o caminho — a
  // rota `/vendas/importar` redireciona para o painel, e o painel recusa quem
  // não o pode abrir. Era o pedido: um lugar só para o relatório.
  //
  // As rotas antigas continuam existindo e redirecionam (App.tsx), e cada aba
  // interna pede a MESMA chave que o item de menu pedia.
  //
  // Fase 9 — os painéis do Comercial.
  //
  // Rota própria e CHAVE COMPARTILHADA com a cobrança. As duas decisões andam
  // juntas: a tela é outra (aqui não há recebimento, acordo nem quartil), mas
  // a pergunta que a chave faz — «esta pessoa enxerga o painel da liderança?»
  // — é a mesma nas duas operações, e um cargo que já a tem lá não deveria
  // precisar de outra configuração aqui.
  //
  // Criar chave nova também custaria encostar na cadeia de
  // `fn_permissoes_catalogo()`, que congela o catálogo a cada elo e já se
  // partiu uma vez neste projeto (`tickets_excluir` sumiu).
  { label: 'Painel Líder',     icon: BarChart3,       to: ROUTE_PATHS.VENDAS_PAINEL_LIDER,     produtos: SO_COMERCIAL, roles: ['lider','administrador','elite','gerencia'], permissaoKey: 'ver_painel_lider' },
  { label: 'Painel Diretoria', icon: TrendingUp,      to: ROUTE_PATHS.VENDAS_PAINEL_DIRETORIA, produtos: SO_COMERCIAL, roles: ['diretoria','administrador'], permissaoKey: 'ver_painel_diretoria' },
  // A lixeira do Comercial é outra TABELA (`lixeira_vendas`), não outro filtro.
  // `ver_lixeira` abre; `restaurar_vendas` é que deixa mexer.
  { label: 'Lixeira',          icon: Trash2,          to: ROUTE_PATHS.VENDAS_LIXEIRA,          produtos: SO_COMERCIAL, permissaoKey: 'ver_lixeira_vendas' },
  // Acordos: a mesa de trabalho, nas DUAS regras desde 05/11/2026 (Cleber). Na
  // regra Cofen ela morava dentro do Dashboard e esta aba era escondida; agora
  // quem decide é a chave `ver_acordos` do painel, como em Nosso produto. A
  // mesa de cada regra é escolhida em `pages/Acordos/index.tsx`.
  // «Novo Acordo» continua fora da regra Cofen: lá o acordo nasce na própria
  // tabela (o «+ Novo Acordo» da mesa), como sempre foi.
  { label: 'Acordos',          icon: FileText,        to: ROUTE_PATHS.ACORDOS,             produtos: SO_COBRANCA, roles: ['operador','lider','administrador','elite','gerencia','diretoria'], permissaoKey: 'ver_acordos' },
  { label: 'Novo Acordo',      icon: Plus,            to: ROUTE_PATHS.ACORDO_NOVO,         produtos: SO_COBRANCA, roles: ['operador','lider','administrador','elite','gerencia'], hiddenForPaguePay: true, permissaoKey: 'criar_acordos' },
  // Pix Automático — tela própria desde 16/10/2026. Era a quinta aba DENTRO de
  // Acordos, e tudo (registro, metas, fila de NR, premiação, ranking, tabela)
  // dividia uma página só. A chave é a mesma que já abria a aba; a marca segue
  // a de Acordos, de onde ela saiu. `depoisDe` a mantém embaixo de Novo Acordo
  // também para quem já tinha arrumado o menu antes dela existir.
  { label: 'Pix Automático',   icon: Zap,             to: ROUTE_PATHS.PIX_AUTOMATICO,      produtos: SO_COBRANCA, hiddenForPaguePay: true, permissaoKey: 'ver_pix_automatico', depoisDe: ROUTE_PATHS.ACORDO_NOVO },
  // Jornada (04/11/2026): Acesso para quem está no grupo Suporte, Retenção para o
  // grupo Retenção (equipe ou subgrupo), só do setor Jornada. A chave liga ou
  // desliga por cargo; por baixo, quem decide é o GRUPO da pessoa (ou a
  // liderança do setor dele) — ver `abasJornada` abaixo.
  { label: 'Acesso',           icon: KeyRound,        to: ROUTE_PATHS.JORNADA_ACESSO,      produtos: SO_COBRANCA, permissaoKey: 'ver_jornada_acesso', depoisDe: ROUTE_PATHS.PIX_AUTOMATICO },
  { label: 'Retenção',         icon: ShieldCheck,     to: ROUTE_PATHS.JORNADA_RETENCAO,    produtos: SO_COBRANCA, permissaoKey: 'ver_jornada_retencao', depoisDe: ROUTE_PATHS.JORNADA_ACESSO },
  // Ouvidoria (06/11/2026): só em setor de regra Cofen (hoje o Conecta Play). A
  // chave nasce só no líder; o atendente ganha a exceção por pessoa na própria
  // aba. Por baixo, quem decide é o SETOR da pessoa — ver `ouvidoria` abaixo.
  { label: 'Ouvidoria',        icon: Headset,         to: ROUTE_PATHS.OUVIDORIA,           produtos: SO_COBRANCA, permissaoKey: 'ver_ouvidoria_cofen', depoisDe: ROUTE_PATHS.ACORDOS },
  { label: 'Painel Líder',     icon: BarChart3,       to: ROUTE_PATHS.PAINEL_LIDER,        produtos: SO_COBRANCA, roles: ['lider','administrador','elite','gerencia'], permissaoKey: 'ver_painel_lider' },
  // Modo TV 2 (27/10/2026). Por CARGO, sem chave: só líder, elite e acima
  // (Cleber, 27/10). É a régua de `fn_tv_alvo_no_meu_alcance` no banco — uma
  // chave configurável deixaria o menu dizer «pode» onde a RLS diz «não».
  { label: 'Modo TV',          icon: Tv,              to: ROUTE_PATHS.MODO_TV,             produtos: SO_COBRANCA, roles: [...CARGOS_MODO_TV], depoisDe: ROUTE_PATHS.PAINEL_LIDER },
  { label: 'Painel Diretoria', icon: TrendingUp,      to: ROUTE_PATHS.PAINEL_DIRETORIA,    produtos: SO_COBRANCA, roles: ['diretoria','administrador'], permissaoKey: 'ver_painel_diretoria' },
  // Cadastrar gente é necessidade de qualquer operação, e a tela é sobre
  // pessoa, setor e equipe — vocabulário que Vendas e RH também usam.
  // No RH, Usuários é a visão de leitura (RH_USUARIOS, acima).
  { label: 'Usuários',         icon: Users,           to: ROUTE_PATHS.ADMIN_USUARIOS,      produtos: COBRANCA_E_COMERCIAL, roles: ['lider','administrador','elite','gerencia'], permissaoKey: 'ver_usuarios' },
  // Metas é aba dentro de Usuários. O item avulso que ficava aqui estava
  // escondido nas duas empresas de cobrança e saiu em 12/11/2026; a rota
  // `/admin/metas` redireciona para a aba (App.tsx).
  { label: 'Configurações',    icon: Settings,        to: ROUTE_PATHS.ADMIN_CONFIGURACOES, produtos: TODOS_OS_PRODUTOS, roles: ['administrador'], permissaoKey: 'ver_configuracoes' },
  { label: 'Lixeira',          icon: Trash2,          to: '/admin/lixeira',                produtos: SO_COBRANCA, roles: ['administrador','lider','operador','elite','gerencia','diretoria'], permissaoKey: 'ver_lixeira' },
  // Estes três eram renderizados À MÃO abaixo do laço, com condição só de slug
  // e cargo. Analítico e Campanha Fácil não consultavam permissão nenhuma:
  // desligar a aba na tela de Permissões bloqueava a rota e o item continuava
  // no menu. Dentro da lista, todo item passa pelo mesmo filtro.
  { label: 'Analítico',        icon: BarChart2,       to: ROUTE_PATHS.ANALITICO,           produtos: SO_COBRANCA, permissaoKey: 'ver_analitico' },
  { label: 'Campanha Fácil',   icon: Megaphone,       to: ROUTE_PATHS.CAMPANHA_FACIL,      produtos: SO_COBRANCA, hiddenForPaguePay: true, permissaoKey: 'ver_campanha_facil' },
  { label: 'Campanha', icon: Send, to: ROUTE_PATHS.CAMPANHAS_WHATSAPP, produtos: SO_COBRANCA, hiddenForPaguePay: true, permissaoKey: 'ver_campanhas_whatsapp' },
  { label: 'Importar Excel',   icon: Upload,          to: '/acordos/importar',             produtos: SO_COBRANCA, permissaoKey: 'importar_excel' },
  // Cantina (22/10/2026). Pedir lanche é da cobrança e do Comercial (o sistema
  // do RH fica só com as duas abas dele, decisão de 13/11/2026); a fila e a
  // configuração são só da empresa Cantina. Pedir passa pela trava de
  // liberação (`lib/cantinaLiberacao.ts`). Ver 20261022153000 e 20261214190000.
  { label: 'Cantina',          icon: UtensilsCrossed, to: ROUTE_PATHS.CANTINA,             produtos: COBRANCA_E_COMERCIAL, permissaoKey: 'ver_cantina' },
  { label: 'Painel da Cantina', icon: ChefHat,        to: ROUTE_PATHS.CANTINA_PAINEL,      produtos: SO_CANTINA, permissaoKey: 'cantina_painel' },
  { label: 'Configurar Cantina', icon: SlidersHorizontal, to: ROUTE_PATHS.CANTINA_CONFIGURAR, produtos: SO_CANTINA, permissaoKey: 'cantina_painel' },
];

/**
 * Tudo o que a decisão «esta aba aparece?» precisa saber.
 *
 * As duas últimas dependem de PESSOA, e não de cargo. No menu de verdade elas
 * chegam resolvidas pelos hooks; na prévia por cargo do editor, o super_admin
 * escolhe um cargo e não uma pessoa, então elas chegam pelo que vale para o
 * cargo — e o editor diz isso na tela, em vez de fingir precisão que não tem.
 */
export interface ContextoMenu {
  /** O cargo de quem está vendo (ou o cargo que a prévia simula). */
  cargo: string;
  /**
   * O produto da empresa onde a pessoa está. `null` enquanto carrega — e nesse
   * estado o menu sai VAZIO, de propósito: meio segundo sem abas é melhor do
   * que meio segundo com as abas do produto errado.
   */
  produto: Produto | null;
  isPaguePlay: boolean;
  isBookplay: boolean;
  /**
   * A permissão configurável. No menu real é `temPermissao` (da pessoa); na
   * prévia é `valorDoCargo` (do cargo escolhido). Os dois já respondem `true`
   * para administrador e super_admin, que têm acesso total por construção.
   */
  temPermissao: (chave: string) => boolean;
  /** Interruptor da empresa + cadastro de atendentes de Tickets. */
  acessoTickets: boolean;
  /**
   * As abas do Jornada que a PESSOA alcança pela equipe/subgrupo (Suporte → Acesso,
   * Retenção → Retenção) ou pela liderança do setor. Depende de pessoa, não de
   * cargo: na prévia por cargo do editor vem ausente, e as duas aparecem para
   * o super_admin poder posicioná-las.
   */
  abasJornada?: { acesso: boolean; retencao: boolean };
  /**
   * A pessoa alcança algum setor de regra Cofen na Ouvidoria
   * (`fn_ouvidoria_cofen_setores`). Depende de pessoa e do SETOR dela, não de
   * cargo: na prévia por cargo do editor vem ausente, e a aba aparece para o
   * super_admin poder posicioná-la.
   */
  ouvidoria?: boolean;
  /**
   * A pessoa abre o Quadro de Pessoal (`ver_quadro_pessoal`, chave EXPLÍCITA:
   * o acesso total do administrador não a concede; nasce só no RH e no
   * super_admin — pedido do Cleber, 13/11/2026). Na prévia por cargo do
   * editor vem ausente, e vale a chave do cargo, menos para o administrador.
   */
  quadroPessoal?: boolean;
}

/**
 * As abas que este contexto enxerga, na ordem do código.
 *
 * Itens COM `permissaoKey` são controlados exclusivamente pela permissão:
 *   - admin/super_admin sempre veem (`temPermissao` retorna true);
 *   - outros cargos: visível se e somente se a permissão estiver ativa.
 *   Isso mantém a nav consistente com o `ProtectedRoute` da rota correspondente.
 *
 * Itens SEM `permissaoKey` são controlados pelo cargo (`roles`).
 */
export function abasDoMenu(ctx: ContextoMenu): NavItem[] {
  return NAV_ITEMS.filter(item => {
    // PRIMEIRO de tudo, e por lista branca: a aba existe neste produto?
    //
    // Vem antes de cargo e de permissão porque é uma pergunta de outra ordem.
    // Cargo e permissão respondem «esta pessoa pode ver?»; esta responde «isto
    // sequer existe aqui?». Um vendedor com `ver_acordos` ligado por engano
    // continua sem ver Acordos, porque acordo não é coisa do Comercial.
    if (!produtoPermite(item.produtos, ctx.produto)) return false;

    // As duas empresas de cobrança. Só têm efeito dentro de `cobranca` — fora
    // dela a aba já saiu na linha acima.
    if (item.hiddenForPaguePay && ctx.isPaguePlay) return false;
    if (item.hiddenForBookplay && ctx.isBookplay) return false;

    // A permissão configurável vem PRIMEIRO e vale para todo item que a
    // declara. Ela ficava depois dos casos especiais abaixo, que retornam cedo
    // — então Solicitar Atendimento nunca chegava a consultá-la, e o menu
    // continuava mostrando a aba de quem tinha a permissão desligada.
    if (item.permissaoKey && !ctx.temPermissao(item.permissaoKey)) return false;

    // Solicitar Atendimento: PaguePlay. O operador enxerga só os pedidos dele,
    // e quem garante isso é a RLS, não este filtro.
    if (item.to === ROUTE_PATHS.SOLICITACOES_WHATSAPP) {
      return ctx.isPaguePlay;
    }

    // Tickets: nasce só para administrador. A liderança entra quando a chave
    // `tickets_config.liberado_para_lideranca` for virada na própria aba.
    if (item.to === ROUTE_PATHS.TICKETS) {
      // A permissao ja foi conferida acima (o item declara `ver_tickets`).
      // O que sobra aqui e o interruptor da empresa e o cadastro de
      // atendentes — dois controles que o proprio admin liga na tela.
      return ctx.acessoTickets;
    }

    // Jornada: pela equipe/subgrupo da pessoa (ou liderança do setor dele),
    // como o banco responde. O super_admin vê sempre — sem grupo, a tela
    // mostra a prévia com dados de exemplo.
    if (item.to === ROUTE_PATHS.JORNADA_ACESSO || item.to === ROUTE_PATHS.JORNADA_RETENCAO) {
      if (ctx.cargo === 'super_admin') return true;
      const abas = ctx.abasJornada;
      return (item.to === ROUTE_PATHS.JORNADA_ACESSO ? abas?.acesso : abas?.retencao) ?? true;
    }

    // Ouvidoria: só em setor de regra Cofen, como o banco responde (a chave
    // ligada num setor Nosso produto não abre nada).
    if (item.to === ROUTE_PATHS.OUVIDORIA) {
      return ctx.ouvidoria ?? true;
    }

    // Banco de Horas: só a liderança (liberado em 19/11/2026), mesmo com a
    // chave ligada em outro cargo. Ver `lib/bancoHoras/liberacao.ts`.
    if (item.to === ROUTE_PATHS.BANCO_HORAS) {
      return passaTravaBancoHoras(ctx.cargo);
    }

    // Cantina (pedir): até o Cleber liberar, só o super_admin. Ver
    // `lib/cantinaLiberacao.ts`.
    if (item.to === ROUTE_PATHS.CANTINA) {
      return passaTravaCantina(ctx.cargo);
    }
    // Painel e Configuração da cantina: só o cargo `cantina` e o super_admin.
    if (item.to === ROUTE_PATHS.CANTINA_PAINEL || item.to === ROUTE_PATHS.CANTINA_CONFIGURAR) {
      return atendeCantina(ctx.cargo);
    }

    // Quadro de Pessoal: chave própria e explícita (só RH e super_admin de
    // fábrica). A tela confere o mesmo por dentro, e o banco na RPC.
    if (item.to === ROUTE_PATHS.RH_QUADRO || item.to === ROUTE_PATHS.RH_USUARIOS) {
      if (ctx.quadroPessoal !== undefined) return ctx.quadroPessoal;
      if (ctx.cargo === 'super_admin') return true;
      return ctx.cargo !== 'administrador' && ctx.temPermissao('ver_quadro_pessoal');
    }

    if (item.permissaoKey) return true;

    return !item.roles || item.roles.includes(ctx.cargo) || ctx.cargo === 'super_admin';
  });
}

/**
 * Tickets para um CARGO, sem olhar pessoa.
 *
 * `useTicketsAcesso` responde pela pessoa logada e soma um caminho que é
 * individual: estar em `tickets_atendentes`. Numa prévia por cargo esse caminho
 * não existe — não há pessoa —, e o que sobra são as duas chaves do painel.
 *
 * Recebe `temPermissao` e não `cargo` desde 24/08/2026. Antes eram
 * `isPerfilAdmin`/`isPerfilLider` escritos aqui, e a prévia mentia assim que
 * alguém mexesse em Tickets no painel: a réplica mostrava a aba pela lista de
 * cargo enquanto a tela real já a escondia pela chave.
 */
export function ticketsVisivelParaCargo(
  temPermissao: (chave: string) => boolean,
  liberadoParaLideranca: boolean,
): boolean {
  if (temPermissao('tickets_administrar')) return true;
  return liberadoParaLideranca && temPermissao('tickets_abrir');
}

/**
 * Qual item do menu está aceso nesta rota — um só.
 *
 * O `NavLink` acende por prefixo, e cada item decidia sozinho: `/vendas`
 * casava `/vendas/painel-lider`, `/vendas/indicacoes` e `/vendas/lixeira`, e
 * «Vendas» ficava azul junto com a aba aberta (02/10/2026). Agora decide a
 * lista inteira: entre os itens cujo caminho é prefixo da rota, vence o mais
 * longo. `/vendas/lixeira` acende «Lixeira»; `/acordos/123`, sem item mais
 * específico, continua acendendo «Acordos». A raiz `/` só acende nela mesma.
 */
export function itemAcesoDoMenu(
  pathname: string, itens: readonly Pick<NavItem, 'to'>[],
): string | null {
  let aceso: string | null = null;
  for (const { to } of itens) {
    const casa = to === '/'
      ? pathname === '/'
      : pathname === to || pathname.startsWith(`${to.replace(/\/+$/, '')}/`);
    if (casa && (aceso === null || to.length > aceso.length)) aceso = to;
  }
  return aceso;
}
