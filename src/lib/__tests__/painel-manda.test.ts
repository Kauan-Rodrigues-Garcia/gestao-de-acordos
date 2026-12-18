/**
 * painel-manda.test.ts — o painel de permissões é a autoridade única.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * ## A regra
 *
 * Ditada pelo Cleber em 23/08/2026:
 *
 *   «Eu quero ter o poder absoluto dessa aba de permissões. Não quero nenhum
 *    tipo de regra que bloqueie uma decisão minha. Eu quero definir o teto.»
 *
 * Ligar uma chave no painel tem de abrir a coisa. Desligar tem de fechá-la, sem
 * caminho alternativo. Isso só é verdade enquanto **nenhuma decisão de acesso
 * perguntar o cargo**.
 *
 * ## Por que uma guarda, e não só a conversão
 *
 * A conversão já foi feita no banco: `20260823010000` matou o teto por cargo,
 * `20260823020000` criou `fn_user_tem`/`fn_user_escopo`, e `030000`–`060000`
 * converteram ~76 policies em 40 tabelas.
 *
 * E mesmo assim a queixa voltou. Porque o cargo continuou sendo consultado no
 * FRONTEND — e uma tela que decide por cargo produz exatamente o mesmo sintoma
 * de uma policy que decide por cargo: «eu libero e não acontece nada».
 *
 * Sem esta guarda, a próxima pessoa (ou IA) reintroduz `isPerfilLider(cargo)`
 * numa tela nova, ninguém percebe, e daqui a um mês a queixa volta pela décima
 * primeira vez. **A conversão sozinha não é solução; é um estado que decai.**
 *
 * ## Como ela funciona
 *
 * Varre `src/` procurando decisão por cargo. Todo arquivo que ainda tem uma
 * precisa estar em `EXCECOES`, com contagem exata e motivo escrito.
 *
 * A contagem é exata de propósito: um arquivo já listado não vira porta de
 * entrada para casos novos. Acrescentar uma linha de cargo em `useAnalytics.ts`
 * reprova, mesmo o arquivo já estando na lista.
 *
 * ## Como mexer nesta lista
 *
 * Converteu um caso? **Baixe o número.** O teste reprova se a contagem não
 * bater — inclusive para menos, porque um número desatualizado esconde quanta
 * dívida sobrou.
 *
 * Precisa acrescentar? Só com motivo escrito, e o motivo precisa ser uma das
 * três famílias legítimas abaixo. «É mais fácil assim» não é motivo.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '../..');

/**
 * O que conta como «decidir por cargo».
 *
 * Os helpers (`isPerfilLider` e família) e a comparação literal com um nome de
 * cargo. `podeAutorizarTabulacao` entra porque é a mesma coisa com outro nome:
 * uma lista de cargos fechada, em `lib/index.ts`, decidindo quem pode agir.
 */
const PADROES = [
  /\bisPerfil(?:Lider|Admin|Diretoria|AdminOuLider)\s*\(/,
  /\bpodeAutorizarTabulacao\s*\(/,
  /(?:perfil|cargo|usuario_cargo)\s*(?:!==|===)\s*'[a-z_]+'/,
  /*
   * `PERFIL_NIVEL[cargo] <= PERFIL_NIVEL.operador` é a mesma decisão com outra
   * roupa: hierarquia de cargo em vez de nome de cargo. Escapou da primeira
   * versão desta varredura e estava viva no Campanha Fácil, onde produzia o
   * defeito completo — ligar `ver_campanha_facil` num operador abria o menu,
   * deixava a rota passar e mostrava uma tela de bloqueio no fim.
   */
  /\bPERFIL_NIVEL\s*\[/,
];

/** Por que este arquivo ainda pode decidir por cargo. */
type Familia =
  /** Chave-mestra do `super_admin` — a única exceção que o painel não reduz. */
  | 'chave-mestra'
  /** A definição dos próprios helpers, ou um filtro de DADO (quem é líder de equipe). */
  | 'definicao-ou-dado'
  /** Dívida: é decisão de acesso e ainda não pergunta ao painel. */
  | 'divida';

interface Excecao {
  /** Quantas linhas com decisão por cargo o arquivo tem HOJE. Exato. */
  linhas: number;
  familia: Familia;
  motivo: string;
}

const EXCECOES: Record<string, Excecao> = {
  // ── Chave-mestra do super_admin ───────────────────────────────────────────
  //
  // A única exceção que o painel não reduz, e ela é deliberada: é a garantia de
  // que ninguém se tranca para fora do sistema editando o próprio painel.
  // Existe para proteger quem configura, nunca para limitá-lo.
  'components/ProtectedRoute.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'super_admin atravessa qualquer rota; sem isso um painel mal configurado tranca o dono do sistema para fora.',
  },
  'hooks/useAuth.tsx': {
    linhas: 2, familia: 'chave-mestra',
    motivo: 'super_admin entra em empresa de outro tenant (impersonação) e não é barrado por situação «desligado».',
  },
  'hooks/useLogs.ts': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'super_admin vê os logs das duas operações; administrador vê só a própria empresa.',
  },
  'components/Chat/comum.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'a etiqueta ADM do chat ROTULA o super_admin, não libera nada — não há acesso a conceder, e uma chave de painel para "mostrar quem é o dono do sistema" seria uma permissão que ninguém deveria poder desligar.',
  },
  'components/Chat/BolhaChat.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'a conversa de Autorizações fica DISCRETA para o super_admin (decisão do Cleber em 15/10/2026): sem aviso de pedido novo, sem contar na bolha. Não libera nem tira acesso — quem decide se ele vê a fila e se pode autorizar continua sendo `temPermissao`. A mesma linha mostra o «Gerenciar grupos» (29/10/2026): o banco deixa o super admin administrar qualquer grupo (`fn_chat_grupo_administro`), e o botão só aparece para quem o banco aceita.',
  },
  'pages/AdminLogs/index.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'idem useLogs: o seletor de empresa da trilha só existe para super_admin.',
  },
  'components/DesafioVale/aoVivo/index.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'espelho do banco: só o super_admin conduz o sorteio ao vivo do Desafio do Vale (as RPCs de abrir/começar/revelar barram com «Só super_admin sorteia.», 20261126150000). A linha só mostra os controles a quem o servidor aceita; não libera dado.',
  },
  'providers/PresenceProvider.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'presença entre empresas: só super_admin enxerga quem está on-line fora da própria.',
  },
  'providers/RealtimeAcordosProvider.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'espelho da policy `acordos_sinal_empresa` (`OR fn_user_is_super_admin()`): decide só se vale ASSINAR o aviso da empresa, para não pedir um join que o servidor recusaria. Não libera dado — a releitura passa pela RLS de acordos.',
  },
  'components/Layout.tsx': {
    linhas: 2, familia: 'chave-mestra',
    motivo: 'o editor do menu lateral configura o que os outros cargos veem — quem edita o painel não pode ser configurável por ele. '
      + 'E o Creators Lab, fora do ar para todos desde 28/10/2026: só o super admin abre (o logo só conta clique para ele).',
  },
  'components/Corrida/cavalos/PalcoCavalos.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'o Cavalo da Guerra (Guerra na Corrida, 23/10/2026) faz com o super_admin o que a Bruxa do Pântano fazia: '
      + 'ouve o chefe a 100% (operador a 12%) e fica sem escudo — o clique dele no Gestão continua sendo clique, só vira '
      + 'tiro em cima de um alvo. Não libera tela nem dado: quem decide são as RPCs fn_corrida_guerra_*.',
  },
  'lib/mobile/preferencia.ts': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'super_admin abre a tela do celular só para TESTE e escolhe um operador antes (impersonação); não concede dado nenhum — a tela passa a ser a do operador escolhido.',
  },
  'lib/menuLateral.ts': {
    linhas: 4, familia: 'chave-mestra',
    motivo: 'fallback do item sem chave de permissão: só o Dashboard cai nele, e super_admin sempre passa. '
      + 'E as abas Acesso/Retenção do Jornada (04/11/2026): quem as vê é o banco (fn_jornada_minhas_abas, pela '
      + 'equipe/subgrupo); o super_admin vê sempre para abrir a prévia com dados de exemplo — não libera dado, '
      + 'o painel real continua pedindo fn_jornada_gere/membro. '
      + 'E o Quadro de Pessoal (13/11/2026), só na PRÉVIA por cargo do editor de menu: a chave ver_quadro_pessoal é '
      + 'explícita, então o administrador não a herda (por isso sai) e o super_admin é a chave-mestra (por isso entra). '
      + 'No menu real quem manda é a resposta da pessoa (ctx.quadroPessoal, de temPermissaoExplicita).',
  },
  'hooks/useVeQuadroPessoal.ts': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'Quadro de Pessoal (13/11/2026): a chave ver_quadro_pessoal é EXPLÍCITA — o acesso total não a concede, '
      + 'e a semeadura não a liga em cargo de acesso total. O Cleber quer o super_admin sempre dentro (é quem libera '
      + 'a aba para os outros); para todo o resto manda temPermissaoExplicita. O banco faz o mesmo em '
      + 'fn_rh_historico_mes (fn_user_tem OR fn_user_is_super_admin).',
  },
  'lib/bancoHoras/liberacao.ts': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'Banco de Horas (18/11/2026, liberado 19/11/2026): só a liderança entra (CARGOS_DO_BANCO_HORAS, '
      + 'decisão do usuário), mesmo com a chave ligada em outro cargo. Uma linha só (o super_admin sempre '
      + 'passa); dentro da liderança, manda ver_banco_horas. O banco faz o mesmo (20261118200000, '
      + 'fn_banco_horas_cargo_passa; interruptor virado em 20261119140000).',
  },
  'pages/Jornada/index.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'sem equipe/subgrupo Suporte ou Retenção, o super_admin vê a PRÉVIA com dados inventados (nada vai ao '
      + 'banco), pedida em 04/11/2026 para ver a aba antes de existir o grupo. Não concede dado: o painel real '
      + 'só abre pelo que fn_jornada_minhas_abas devolve.',
  },
  'lib/cantinaLiberacao.ts': {
    linhas: 2, familia: 'chave-mestra',
    motivo: 'Cantina (14/12/2026): até o Cleber liberar (CANTINA_LIBERADA), só o super_admin vê a aba de '
      + 'pedir, para testar. Depois de liberada, manda ver_cantina. O banco faz o mesmo (20261214190000, '
      + 'fn_cantina_liberada + gatilho cantina_pedidos_trava_liberacao). Painel e configuração da cantina '
      + 'são da chave cantina_painel E, por decisão do Cleber (14/12/2026), só do cargo cantina e do '
      + 'super_admin (atendeCantina): o administrador, que tem toda chave por construção, fica de fora. '
      + 'O banco faz o mesmo em fn_cantina_atende().',
  },
  'components/Natal/previa.ts': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'o tema de Natal: antes da liberação (`natal_liberacao`, card de Configurações) só o super_admin '
      + '(e o `npm run dev`) vê enfeite, trem e presente; depois, todo mundo (a prévia, seletor de estilo e '
      + 'testes da abertura, é só do `npm run dev`). Não concede dado nem tela — é decoração por cima das '
      + 'abas que o painel já liberou. Quando o Natal acabar, esta linha vai junto.',
  },
  'pages/PainelDiretoria/index.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo:
      'a aba do relatório 59 é conferência: o mestre roda em paralelo e ainda não alimenta '
      + 'tela nenhuma. Uma chave de painel existe para ser ligada, e ligá-la daria a alguém '
      + 'um total que ainda pode mudar — número visto uma vez vira referência mesmo depois de '
      + 'corrigido. O alcance passa a ser configurável quando o 59 virar fonte de verdade, que '
      + 'é quando existir decisão de produto sobre quem deve ver.',
  },
  'pages/AdminConfiguracoes.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'a aba Multiempresa só existe para super_admin — quem decide são as RPCs e o trigger em perfis.',
  },
  'pages/AdminSetoresAba.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'a cidade do setor é do super_admin (decisão do kauan em 02/10/2026) — quem decide é o gatilho de 20261003140000.',
  },
  'pages/PainelDiretoria/visaoGeral/VisaoGeralPorCidade.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'definir cidade e regra de carteira do 59 sem setor é do super_admin (decisão do Cleber em 04/10/2026) — '
      + 'quem decide é `fn_mestre_carteira_classificar` (20261004120000); a tela só não oferece o campo que o banco recusaria.',
  },
  /*
   * Era `pages/AdminSetoresAba.tsx`. A transferência saiu daquela aba em
   * 06/09/2026 — junto com a lista de pessoas que duplicava a aba Usuários — e
   * virou este componente. A exceção viajou com ela; não é dívida nova.
   */
  'components/admin/DialogTransferencia.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo:
      'escolher a empresa de DESTINO da transferência é privilégio de super_admin: '
      + '`setores_select` usa `fn_can_access_empresa`, que só abre a outra empresa para ele. '
      + 'Um administrador comum veria a lista de setores vazia e o UPDATE seria barrado pela '
      + 'RLS de `perfis` — oferecer o campo a quem não pode usar é pior que não oferecer.',
  },
  'pages/AdminUsuarios.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'a lista atravessa empresas só para super_admin; o resto da tela já pergunta ao painel.',
  },
  'services/acessoMultiempresa.service.ts': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'super_admin alterna entre as operações sem depender da flag nem da chave de cargo.',
  },
  'pages/CampanhaFacil/campanhaFacilEnvios.service.ts': {
    linhas: 1, familia: 'definicao-ou-dado',
    motivo: 'marca a Elite com o rótulo «Elite» na lista de quem recebe a campanha (16/10/2026) — é dado da '
      + 'pessoa listada, não decisão de acesso. Quem pode liberar segue no painel (`ver_campanha_facil`, '
      + 'conferido por `fn_cf_pode_liberar`).',
  },
  'App.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo: 'ReactQueryDevtools. Ferramenta de desenvolvimento, não dado do produto — não há o que o painel governe aqui.',
  },
  'pages/ControleNumeros/index.tsx': {
    linhas: 1, familia: 'chave-mestra',
    motivo:
      'o super_admin exclui qualquer número ou celular, com setor ou operador; o Núcleo só o '
      + 'que está em casa. A régua de verdade é `fn_numeros_excluir`, que usa a mesma '
      + 'chave-mestra (`fn_user_is_super_admin`) — a tela só não oferece o botão que o banco recusaria.',
  },

  // ── Definição dos helpers, e filtros de DADO ──────────────────────────────
  //
  // «Quem é líder de equipe» é uma pergunta sobre o CADASTRO, não sobre acesso:
  // a resposta não muda o que a pessoa que olha consegue ver.
  'lib/index.ts': {
    linhas: 5, familia: 'definicao-ou-dado',
    motivo: 'é onde os helpers são definidos. Nenhuma tela os consome mais — some quando alguém apagar as funções.',
  },
  'pages/AdminEquipes.tsx': {
    linhas: 2, familia: 'definicao-ou-dado',
    motivo: 'seleciona QUEM pode ser líder de uma equipe. Filtro de cadastro: não decide o que quem olha enxerga.',
  },
  'components/admin/equipes/partes.tsx': {
    linhas: 1, familia: 'definicao-ou-dado',
    motivo: 'esconde a etiqueta «Operador» no quadro de equipes (03/11/2026): só o cargo que foge do comum '
      + '(elite, líder…) ganha etiqueta, e o nome fica com o espaço. É rótulo da pessoa LISTADA, não decide '
      + 'o que quem olha vê nem pode — mover segue em `podeMover`, que vem do painel.',
  },
  'pages/Tickets/PainelAtendentes.tsx': {
    linhas: 1, familia: 'definicao-ou-dado',
    motivo: 'exclui admin da LISTA de quem pode ser cadastrado como atendente. Filtro de cadastro, não de acesso.',
  },
  'components/VotacaoLideres/AvisoVotacao.tsx': {
    linhas: 2, familia: 'definicao-ou-dado',
    motivo: 'espelho de `fn_vl_eh_diretoria` (09/11/2026): quem apura a Votação da Liderança é decidido no BANCO '
      + 'pelo cargo diretoria, e não por chave — uma chave no painel acenderia o card «Abrir a apuração» para '
      + 'quem o servidor recusa. A linha só decide se vale pedir `fn_votacao_lideranca_listar`; não libera nada: '
      + 'desempatar e liberar o resultado são barrados no banco. O super_admin apura por Configurações. '
      + 'A 2ª linha (`ehGerente`, 16/12/2026) é o mesmo espelho de `fn_vl_administra` (20261216140000), que '
      + 'deixa o gerente ativo (cargo gerencia) administrar os Destaques do setor dele: só decide se pede a '
      + 'lista, e o banco devolve só as votações que ele administra.',
  },
  'lib/relatoriosDoSetor.ts': {
    linhas: 2, familia: 'definicao-ou-dado',
    motivo: 'espelho de `fn_relatorio_setor_importar` (12/11/2026): o Cleber decidiu que o relatório do setor '
      + '(1017 da Manutenção) só é importado pelo líder do PRÓPRIO setor e pelo super admin — «nenhuma '
      + 'permissão de cargo abre isto». O banco recusa qualquer outro; uma chave no painel mostraria o botão '
      + 'a quem a RPC barra. A linha só decide se o botão aparece; não libera nada.',
  },
  'components/BuracoNegro/creditos.ts': {
    linhas: 3, familia: 'definicao-ou-dado',
    motivo: 'os créditos do encerramento do ano (18/12/2026) AGRUPAM os nomes por cargo (diretoria, gerência) '
      + 'e conferem o formato do `perfil` que vem da RPC. É texto na tela, não libera nem tira acesso: quem '
      + 'comanda o evento é o banco (`fn_buraco_negro_comandar`, só super_admin).',
  },
  'components/DesafioVale/visao.ts': {
    linhas: 1, familia: 'definicao-ou-dado',
    motivo: 'quem CONCORRE no Desafio do Vale (23/11/2026): operador e Elite fazem as médias e juntam cupons, '
      + 'espelho de `fn_desafio_vale_ranking` (`perfil IN (\'operador\', \'elite\')`). A Elite tem o Analítico do '
      + 'setor e a gaveta a tratava como líder, escondendo «Meu desafio». Não libera nem tira acesso: o que a '
      + 'pessoa vê do setor continua vindo de `niveisLiberados(\'analitico\', temPermissao)`.',
  },

  /*
   * ── Dívida: ZERO ──────────────────────────────────────────────────────────
   *
   * Em 24/08/2026 eram 39 decisões de acesso por cargo, em 22 arquivos. Todas
   * foram convertidas — o que era `isPerfilLider(cargo)` virou
   * `temPermissao(chave)` ou `niveisLiberados(aba, temPermissao)`.
   *
   * Se alguma voltar, ela cai no primeiro teste («nenhum arquivo novo decide
   * acesso por cargo») e não aqui. Acrescentar uma entrada `familia: 'divida'`
   * é admitir que uma tela voltou a não obedecer ao painel — e isso precisa de
   * uma decisão consciente, não de uma linha a mais numa lista.
   */
};

/** Todo `.ts`/`.tsx` de `src`, menos testes. */
function arquivosFonte(dir: string, saida: string[] = []): string[] {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, item.name);
    if (item.isDirectory()) {
      if (item.name === 'node_modules' || item.name === '__tests__') continue;
      arquivosFonte(completo, saida);
    } else if (/\.(ts|tsx)$/.test(item.name) && !item.name.includes('.test.')) {
      saida.push(completo);
    }
  }
  return saida;
}

/**
 * As linhas com decisão por cargo, por arquivo.
 *
 * `split(/\r?\n/)`: o repositório grava CRLF no Windows, e em JavaScript o `.`
 * de uma expressão regular NÃO casa `\r`. Com `split('\n')` cada linha termina
 * em `\r`, o `//.*$` de tirar comentário não casa, e toda linha comentada
 * entraria na contagem — a lista nasceria inflada e o teste passaria a medir
 * comentário. Aconteceu na primeira versão desta varredura.
 */
function ocorrencias(): Map<string, number[]> {
  const achados = new Map<string, number[]>();
  for (const arquivo of arquivosFonte(SRC)) {
    const linhas = fs.readFileSync(arquivo, 'utf8').split(/\r?\n/);
    const hits: number[] = [];
    linhas.forEach((linha, i) => {
      // Linha que começa em `*`, `//` ou `/*` é comentário inteiro.
      if (/^\s*[*/]/.test(linha)) return;
      const codigo = linha.replace(/\/\/.*/, '');
      if (PADROES.some(p => p.test(codigo))) hits.push(i + 1);
    });
    if (hits.length > 0) {
      achados.set(path.relative(SRC, arquivo).split(path.sep).join('/'), hits);
    }
  }
  return achados;
}

describe('o painel de permissões é a autoridade única', () => {
  const achados = ocorrencias();

  it('nenhum arquivo novo decide acesso por cargo', () => {
    const novos = [...achados.entries()]
      .filter(([arquivo]) => !(arquivo in EXCECOES))
      .map(([arquivo, linhas]) => `${arquivo}:${linhas.join(',')}`);

    expect(
      novos,
      'Estes arquivos decidem por CARGO e não estão na lista de exceções.\n'
      + 'Ligar a chave no painel não vai ter efeito aqui — que é exatamente a\n'
      + 'queixa que esta guarda existe para impedir.\n\n'
      + 'Pergunte ao painel: `temPermissao(chave)` ou\n'
      + '`niveisLiberados(aba, temPermissao)`. Só acrescente à lista com motivo\n'
      + 'escrito, e só se for chave-mestra do super_admin ou filtro de dado:\n  '
      + novos.join('\n  '),
    ).toEqual([]);
  });

  it('a contagem de cada exceção está exata', () => {
    const divergentes: string[] = [];
    for (const [arquivo, esperado] of Object.entries(EXCECOES)) {
      const reais = achados.get(arquivo)?.length ?? 0;
      if (reais === esperado.linhas) continue;
      divergentes.push(
        reais > esperado.linhas
          ? `${arquivo}: ${reais} ocorrências, a lista diz ${esperado.linhas}. `
            + 'Um arquivo já listado não é porta de entrada para casos novos.'
          : `${arquivo}: ${reais} ocorrências, a lista diz ${esperado.linhas}. `
            + 'Converteu? Baixe o número — lista inflada esconde quanta dívida sobrou.',
      );
    }
    expect(divergentes, divergentes.join('\n  ')).toEqual([]);
  });

  it('toda exceção tem motivo escrito e família declarada', () => {
    for (const [arquivo, e] of Object.entries(EXCECOES)) {
      expect(e.motivo.length, `${arquivo} sem motivo`).toBeGreaterThan(30);
      expect(['chave-mestra', 'definicao-ou-dado', 'divida'])
        .toContain(e.familia);
    }
  });

  /*
   * O placar. Não reprova nada — existe para o número aparecer no relatório da
   * CI, porque dívida que ninguém vê é dívida que ninguém paga.
   */
  it('nenhuma decisão de acesso por cargo sobrou', () => {
    const divida = Object.entries(EXCECOES).filter(([, e]) => e.familia === 'divida');
    const linhas = divida.reduce((s, [, e]) => s + e.linhas, 0);
    /*
     * Zero, e o zero é o ponto.
     *
     * Começou em 39 (24/08/2026), medido logo depois de a conversão do BANCO
     * terminar — era o tamanho exato do que sobrava no frontend. Foram todas
     * convertidas no mesmo dia.
     *
     * Este teste é o que impede a próxima sessão de «só desta vez» acrescentar
     * uma linha de cargo com um motivo plausível. Não há teto folgado onde
     * caiba uma: o único número aceito é 0, e voltar a permitir dívida exige
     * mexer nesta asserção — que é um ato consciente, e não um descuido.
     */
    expect(
      linhas,
      `${linhas} decisão(ões) de acesso por cargo em ${divida.length} arquivo(s). `
      + 'Converta para `temPermissao` / `niveisLiberados` em vez de listar aqui.',
    ).toBe(0);
  });
});

describe('a doutrina antiga não voltou aos documentos', () => {
  /*
   * O cabeçalho de `permissoes-catalogo.ts` dizia, até 24/08/2026, que forçar
   * uma chave num operador «não faz ele enxergar acordo de outra pessoa — e
   * isso é o comportamento correto».
   *
   * Era o oposto do que o dono do projeto pediu, e estava escrito no arquivo
   * que toda IA abre primeiro ao mexer em permissões. Enquanto esteve lá, cada
   * sessão reimplementava o modelo antigo achando que seguia o projeto.
   */
  const CATALOGO = fs.readFileSync(path.join(SRC, 'lib/permissoes-catalogo.ts'), 'utf8');

  it('o catálogo afirma que o painel manda', () => {
    expect(CATALOGO).toMatch(/autoridade única/i);
  });

  it('o catálogo não diz mais que a permissão é só cosmética', () => {
    // A frase exata que causou o estrago, e as variações próximas dela.
    expect(CATALOGO).not.toMatch(/NÃO são barreira de segurança/i);
    expect(CATALOGO).not.toMatch(/quem manda no dado é a RLS/i);
    expect(CATALOGO).not.toMatch(/a permissão nunca amplia/i);
  });

  it('o levantamento antigo está marcado como histórico', () => {
    const analise = fs.readFileSync(
      path.resolve(SRC, '../docs/PERMISSOES-ANALISE-ATUAL.md'), 'utf8');
    // Ele descreve o modelo invertido, e descreve-o como correto. Sem o aviso
    // no topo, continua sendo lido como especificação vigente.
    expect(analise.slice(0, 800)).toMatch(/DOCUMENTO HISTÓRICO/);
  });
});
