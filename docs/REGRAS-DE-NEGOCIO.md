# Regras de Negócio — Gestão de Acordos

Documento de referência das **lógicas de negócio** do sistema, cobrindo as duas
operações que rodam sobre o mesmo código e o mesmo banco: **Pague Play** e
**Book Play**.

Este arquivo é complementar ao [`ARQUITETURA.md`](../ARQUITETURA.md):

| Documento | Responde |
|---|---|
| `ARQUITETURA.md` | *Como o sistema é construído* — pastas, camadas, stack, padrões de código |
| **`REGRAS-DE-NEGOCIO.md`** (este) | *Como o sistema decide* — quem vê o quê, como um acordo é tabulado, como equipes e metas funcionam |

> **Convenção de leitura.** Cada regra aponta o arquivo onde ela vive. Quando a
> regra muda de comportamento entre as duas empresas, há um marcador explícito:
> **`[PP]`** = só Pague Play · **`[BP]`** = só Book Play · **`[Ambos]`** = igual
> nas duas. Regras sem marcador valem para as duas.

> **Aviso.** Documento descritivo, não normativo: ele descreve o que o código
> faz hoje. Se código e documento divergirem, o código é a verdade — e o
> documento deve ser corrigido no mesmo commit que mudou a regra.

---

## Índice

1. [Multi-tenant: as duas operações](#1-multi-tenant-as-duas-operações)
2. [Perfis, hierarquia e permissões](#2-perfis-hierarquia-e-permissões)
3. [Segurança no banco (RLS)](#3-segurança-no-banco-rls)
4. [Setores](#4-setores)
5. [Equipes, líderes e clones](#5-equipes-líderes-e-clones)
6. [Situação do usuário: ativo, férias, desligado](#6-situação-do-usuário-ativo-férias-desligado)
7. [Tabulação de acordos](#7-tabulação-de-acordos)
8. [Direto e Extra](#8-direto-e-extra)
9. [Exclusão, lixeira e parcelas](#9-exclusão-lixeira-e-parcelas)
10. [Analítico de recebimentos](#10-analítico-de-recebimentos)
11. [Recebimento diário](#11-recebimento-diário)
12. [Metas, dias úteis e quartis](#12-metas-dias-úteis-e-quartis)
13. [Módulos auxiliares](#13-módulos-auxiliares) — inclui a versão para celular (13.10)
14. [Mapa: onde cada regra vive](#14-mapa-onde-cada-regra-vive)

---

## 1. Multi-tenant: as duas operações

### 1.1 Um código, dois deploys

Pague Play e Book Play são **deploys separados do mesmo código**, apontando para
o **mesmo banco Supabase**. O que separa as duas é o *slug* do tenant, fixado no
build:

```
VITE_TENANT_SLUG=pagueplay    # deploy Pague Play
VITE_TENANT_SLUG=bookplay     # deploy Book Play
```

Resolução do slug, em ordem de prioridade (`src/lib/tenant.ts`):

1. `VITE_TENANT_SLUG` (variável de build);
2. o hostname — se contiver `pagueplay` ou `bookplay`;
3. o slug da empresa do perfil logado.

**Duas exceções invertem a ordem**, porque nas duas o slug do build descreve o
*domínio* e não onde a pessoa está:

**Impersonação.** Quando um `super_admin` está impersonando alguém, a empresa
**real do usuário impersonado** manda no branding e nas capacidades. Sem isso, o
admin logado no site da Pague Play veria um usuário Book Play com regras de
Pague Play.

**Troca de empresa** (`empresaAtiva.service.ts`). Um seletor no cabeçalho permite
alternar entre as empresas sem trocar de domínio. Quem vê o botão está em
§1.1-b. No banco quem decide é `fn_can_access_empresa`.

> **O gate é QUEM É A PESSOA, não a leitura da tabela.** `empresas_select` é
> `(ativo = true)`: qualquer usuário autenticado lê a linha de qualquer empresa.
> Conseguir ler não prova nada. Quem não atende as duas empresas, com a chave
> forçada no `localStorage`, veria o nome e as cores da outra com todas as telas
> vazias — os dados seguem bloqueados pela RLS. Por isso a escolha é conferida e
> **apagada** quando a conferência falha. A barreira de segurança continua sendo
> a RLS; a conferência existe para a tela não mentir.

A troca **recarrega a página** em vez de chamar `refresh()`: resumos, listas,
metas, permissões de cargo e assinaturas de realtime filtradas por `empresa_id`
ficariam apontando para a empresa anterior. Um estado misto é pior que meio
segundo de recarga — impersonação faz igual.

### 1.1-b Quem enxerga as duas empresas

Dois caminhos, e só dois:

| Quem | Como |
|---|---|
| `super_admin` | pelo cargo. Não se concede nem se remove |
| `gerencia`, `diretoria` | liberado nominalmente pelo super_admin em **Configurações → Multiempresa** |

A liberação vive em `perfis.acesso_multiempresa` (+ `_por_id` e `_em`, que
guardam de quem foi a decisão). Quem escreve são as RPCs
`fn_multiempresa_definir` / `_listar` / `_elegiveis`, todas `SECURITY DEFINER`
exigindo super_admin. A coluna tem trigger (`trg_perfis_guardar_multiempresa`)
que recusa escrita de qualquer outro — inclusive de `administrador`, que tem
UPDATE em `perfis` por outra policy.

> **A flag sozinha não vale.** `fn_user_acesso_multiempresa()` exige a flag **E**
> o cargo atual em (`gerencia`, `diretoria`). Quem for rebaixado perde o acesso
> no mesmo instante, sem depender de alguém lembrar de revogar. O cliente aplica
> a mesma regra em `perfilVeDuasEmpresas` — os dois lados TÊM que concordar, ou
> a tela oferece a troca e o banco recusa os dados.

**O gate de empresa tem TRÊS dialetos no schema**, e os três precisam saber da
liberação:

| Dialeto | Onde | Quantas |
|---|---|---|
| A | `fn_can_access_empresa(empresa_id)` | 68 policies |
| B | `fn_user_is_super_admin() OR empresa_id = fn_user_empresa_id()` | 51 policies |
| C | `empresa_id IN (select empresa_id from perfis where id = auth.uid())` | 11 policies |

A migration `20260818300000` fechou A e B; a `20260818320000` fechou C — que só
apareceu quando o primeiro liberado trocou de empresa e o menu ficou só com
Dashboard (a policy de `cargos_permissoes` é do dialeto C, e sem as permissões do
cargo todo item do menu com `permissaoKey` some).

Nos dialetos B e C a exceção é acrescentada **ao lado** da comparação, não
trocada por `fn_can_access_empresa(empresa_id)`: a forma `( SELECT
fn_user_empresa_id())` vira InitPlan e roda uma vez por consulta; uma função que
recebe `empresa_id` rodaria uma vez por linha, e `analitico_recebimentos` tem 24
mil.

Quatro policies do dialeto C ficam **de fora de propósito** — `cargos_admin_write`
e as três de `tags` têm a checagem de cargo (`administrador`/`super_admin`)
dentro da subconsulta. Quem recebe multiempresa é gerência ou diretoria, então
elas já negam por cargo nas duas empresas. Converter ali daria poder de
administrador a quem não tem.

**As permissões são as da empresa em que a pessoa está.** `cargos_permissoes` é
por empresa, e o menu muda ao trocar: em agosto/2026, `gerencia` tem
`ver_painel_lider` = true na BookPlay e false na PaguePlay. É o comportamento
certo — cada operação define o que seus cargos veem.

**O que o liberado vê:** a outra empresa **com o próprio cargo**, não como super
admin. Onde a policy exige setor (`acordos_select` para gerência na BookPlay), o
setor da empresa de origem não corresponde a nenhum setor da outra e a lista vem
curta. `diretoria`, liberada por cargo na maioria das telas, atravessa inteira.

> **A empresa do crachá não é a empresa da linha.** As quatro policies de
> `acordos` ramificam entre regra BookPlay e regra PaguePlay. Elas perguntavam
> `fn_user_empresa_is_bookplay()` — que responde sobre a empresa do **perfil**.
> Antes do multiempresa as duas eram sempre a mesma coisa, porque o gate de
> empresa garantia que toda linha visível era da empresa do usuário. Depois,
> não: uma diretoria da PaguePlay olhando a BookPlay caía no ramo da PaguePlay
> (`lider`/`administrador`) e via **zero acordos**. Desde
> `20260818360000` a pergunta é sobre a linha: `empresa_id =
> fn_empresa_id_bookplay()`. A função não recebe argumento de propósito — assim
> vira InitPlan e roda uma vez por consulta, não por linha.
>
> Ao escrever policy nova, a pergunta é sempre sobre a **linha**. Sobre o
> usuário, só cargo, setor e permissão.

> **Cargo de empresa não mora dentro do ramo da operação.** `administrador` e
> `diretoria` enxergam a operação inteira; `lider`/`elite`/`gerencia` é que
> dependem de setor e de qual operação é. A condição de cargo de empresa estava
> repetida DENTRO dos dois ramos de `acordos_select`, com lista diferente em cada
> um — `['administrador','diretoria']` na BookPlay e `['lider','administrador']`
> na PaguePlay. Foi assim que a diretoria ficou sem ver acordo nenhum na
> PaguePlay, inclusive no Dashboard. Desde `20260818380000` a condição está no
> topo, uma vez só, e os ramos guardam apenas o que de fato varia por operação.

`acordos_insert`, `acordos_update` e `acordos_delete_admin` **não** foram
mexidas: ali a diretoria tem escrita na BookPlay e não tem na PaguePlay. Abrir
escrita é outra decisão.

**A tela de Acordos não existe na PaguePlay.** Além de `hiddenForPaguePay` no
menu, `src/pages/Acordos/index.tsx` faz `if (isPP) return <Navigate to="/" />` e
a chave `ver_acordos` nem existe em `cargos_permissoes` da PaguePlay. São três
travas independentes, de propósito: lá os acordos são vistos pelo Dashboard e
pelo Analítico. Reviver a tela é decisão de produto, não ajuste de permissão.

Três funções seguem presas à empresa de origem por não receberem empresa por
parâmetro: `fn_wpp_diretorio`, `fn_creators_lab_ranking` e
`fn_creators_lab_descobridores`. São diretório de nomes e ranking de easter egg.

`fn_log_registrar` e `fn_uso_registrar` carimbam log e telemetria com a empresa
do **perfil**, não com a que a pessoa está olhando. É de propósito: log é
registro de quem fez, e quem fez pertence a uma empresa só.

`fn_direto_extra_definir` ainda compara a empresa na mão e só abre para
super_admin. Não foi convertida porque a única tela que a chama vive em
Configurações, cuja rota exige cargo `administrador` — ninguém que recebe
multiempresa alcança. Se Configurações abrir para gerência, converter.

### 1.2 Isolamento no login

`src/hooks/useAuth.tsx` valida, **a cada sessão**, que o slug da empresa do
perfil bate com o slug configurado no site. Não batendo, o login é recusado e a
sessão é limpa. Isso impede que um usuário Book Play entre pelo endereço da
Pague Play, e vice-versa.

Duas exceções: `super_admin` nunca é bloqueado, e a impersonação ativa atravessa
tenant de propósito.

> **Acesso multiempresa não é exceção aqui.** Quem foi liberado continua entrando
> pelo domínio da empresa de origem e trocando **dentro** do app (§1.1-b). Não é
> descuido: o login é o ponto onde o isolamento entre as duas operações é mais
> barato de garantir, e o seletor já resolve a necessidade.

### 1.3 Diferenças de comportamento entre as operações

Centralizadas em `src/lib/tenant-config.ts` (`useTenant()`), que substituiu mais
de 130 chamadas espalhadas a `isPaguePlay(slug)`.

| Comportamento | Pague Play | Book Play |
|---|---|---|
| **Chave do cliente** | `instituicao`, exibido como **"Código"** | `nr_cliente`, exibido como **"NR"** |
| **Formas de pagamento** | Boleto/PIX e Cartão de Crédito (2 opções) | Boleto, Cartão Recorrente, Pix Automático, Cartão, Pix |
| **Máx. de parcelas** | 12 (`PARCELAS_MAX_PAGUEPLAY`) | 99 (`PARCELAS_MAX_DEFAULT`) — o campo é digitável e aceita 2 dígitos |
| **Campo Estado (UF)** | Sim | Não |
| **Distribuição de receita (H.O./Coren/Cofen)** | Sim | Não |
| **Label do status pendente** | "Pendente" | "Verificar" |
| **Instituições** | — | `MUNDIAL EDITORA`, `BOOKPLAY`, `FACULDADE BOOKPLAY`, `FACULDADE PLAY` |

### 1.4 Distribuição de receita `[PP]`

A Pague Play retém **24,96%** do valor recebido; o restante é repasse. Os
percentuais são constantes em `src/lib/index.ts`:

| Fatia | Percentual | Constante |
|---|---:|---|
| H.O. (Honorários Operacionais — fica na Pague Play) | 24,96 % | `PP_HO_PERCENTUAL` |
| Coren | 56,28 % | `PP_COREN_PERCENTUAL` |
| Cofen | 18,76 % | `PP_COFEN_PERCENTUAL` |

#### A meta é PENSADA em H.O. e GRAVADA em bruto

Esta linha dizia "o H.O. é a base de cálculo das metas — não o valor bruto", e
induzia ao erro. O que acontece de fato:

| | |
|---|---|
| `metas.meta_valor` de operador, agosto/2026 | R$ 72.115,38 |
| × `PP_HO_PERCENTUAL` | **R$ 18.000,00** |

O alvo que a operação combina é o H.O. redondo; o que vai para o banco é o
bruto equivalente. Portanto:

- **Comparar `bruto` contra `meta_valor` está correto** — é o que
  `MetaProgressoHeader` e o painel de metas fazem. Comparar o H.O. contra a
  meta gravada faria ninguém bater meta nunca (os primeiros colocados ficariam
  em ~13%).
- A aba Metas lê e grava **em bruto**. Nenhuma tela converte antes de salvar.
- Para **exibir** a meta em H.O., converte-se na hora de mostrar
  (`metaNaUnidade`, em `src/lib/unidadeValor.ts`). É o que o alternador
  H.O./Bruto do dashboard da Pague Play faz.

> **`total_ho` é derivado da constante — no banco, não na tela.** O trigger
> `trg_analitico_recebimentos_ho` calcula a coluna a partir de `valor_recebido`
> a cada gravação (migration `20260818280000_ho_calculado_2496.sql`). O valor
> que o relatório do ERP manda nessa coluna é **descartado**: ele traz 25,00%
> (o ERP divide por 4), não os 24,96% que a PaguePlay retém de fato.
>
> Consequência para quem lê o código: **use a coluna** para o recebido e a
> constante só para meta e agendado, que não têm coluna de H.O. Nunca aplique a
> constante em cima de `total_ho` — daria 6,23% do bruto.

### 1.5 Módulos exclusivos de cada operação

| Módulo | Operação |
|---|---|
| Analítico de recebimentos, Recebimento diário, Metas/quartis | `[PP]` (origem) |
| Pix Automático (comissão), Campanha Fácil, Setor alternativo, Clones de equipe, Líder por equipe | `[BP]` (origem) |

> Vários desses módulos foram espelhados para a outra operação depois de
> nascerem em uma delas. O marcador indica a **origem**, não uma exclusividade
> permanente — confira o código antes de assumir que um recurso não existe do
> outro lado.

---

## 2. Perfis, hierarquia e permissões

### 2.1 Os oito perfis

Definidos em `src/lib/index.ts` (`PERFIL_NIVEL`):

| Nível | Perfil | Alcance |
|---:|---|---|
| 1 | **operador** | Apenas os próprios acordos |
| 2 | **ouvidoria** | Herda os gates de líder. A aba própria foi removida em 05/09/2026; o cargo ficou |
| 2 | **lider** | Setor próprio (`[BP]`) / toda a empresa (`[PP]`, legado) |
| 3 | **elite** | Como líder, com visões adicionais |
| 4 | **gerencia** | Como líder, escopo gerencial |
| 5 | **diretoria** | Analíticos globais, sem edição |
| 6 | **administrador** | Acesso total dentro da empresa |
| 7 | **super_admin** | Cross-tenant: todas as empresas |

Agrupamentos usados no código:

```ts
PERFIS_LIDER     = ['lider', 'elite', 'gerencia', 'ouvidoria']
PERFIS_ADMIN     = ['administrador', 'super_admin']
PERFIS_DIRETORIA = ['diretoria']
```

`ouvidoria` está dentro de `PERFIS_LIDER` **de propósito** — e o banco espelha
isso em `fn_user_has_any_role` (migration `20260717b`). Os dois lados precisam
ser alterados juntos.

> A fonte da verdade dos níveis é `PERFIL_NIVEL`, em `src/lib/index.ts`. As
> tabelas do `README.md` e do `ARQUITETURA.md` são cópias por conveniência —
> ao mudar um cargo, mude os três no mesmo commit.

### 2.2 Visibilidade de usuários por perfil

```ts
PERFIS_VISAO_SETOR            = ['operador', 'lider', 'elite', 'ouvidoria']
PERFIS_VISAO_EMPRESA_RESTRITA = ['gerencia', 'diretoria']
```

- **Visão de setor**: enxerga só usuários do próprio setor.
- **Visão de empresa restrita**: enxerga todos os usuários da empresa, mas
  limitado ao próprio cargo ou acima.

### 2.3 Permissões configuráveis por cargo

Além do perfil, há um mapa de permissões por cargo em `cargos_permissoes`
(uma linha por `empresa_id` + `cargo`, com um JSON de chaves booleanas),
editável em **Admin → Configurações → Permissões**.

Catálogo completo (`src/pages/AdminCargos.tsx`):

| Grupo | Chave | O que libera |
|---|---|---|
| **Acordos** | `ver_acordos_proprios` | Ver os próprios acordos |
| | `acordos_escopo_<nível>` | O alcance da aba Acordos — §2.4-c |
| | `criar_acordos` | Cadastrar acordos |
| | `editar_acordos` | Editar acordos existentes |
| | `excluir_acordos` | Excluir (mover para lixeira) |
| | `excluir_em_lote` | Excluir vários de uma vez |
| | `importar_excel` | Importação em lote via planilha |
| **Painéis** | `ver_painel_lider` | Painel do líder |
| | `ver_todos_setores` | Dados de todos os setores (só Acordos, em desmonte) |
| | `gerenciar_metas` | Criar/editar/acompanhar metas |
| | `importar_analitico` | Importar o relatório analítico do ERP |
| | `importar_diario` | Importar o relatório de recebimento diário |
| **Filtros** | `filtrar_por_usuario` | Habilita o filtro de pessoa em Acordos |
| **Escopo por aba** | `<aba>_escopo_<nível>` | O alcance daquela aba, e só dela — §2.4-c |
| **Gestão** | `ver_usuarios`, `ver_equipes`, `ver_metas`, `ver_operadores` | Acesso de leitura às telas de gestão |
| | `editar_usuarios`, `editar_equipes` | Acesso de escrita |
| **Lixeira & Logs** | `ver_lixeira`, `ver_logs`, `ver_configuracoes` | Lixeira, auditoria e configurações |

### 2.4 Como uma permissão é resolvida

`src/hooks/useCargoPermissoes.ts` → `temPermissao(chave)`:

1. **`administrador` e `super_admin` recebem `true` sempre** — o painel de
   permissões não os limita.
2. Se a chave **existe** no JSON do banco, o valor salvo vale — inclusive
   `false`, que bloqueia.
3. Se a chave **não existe** → `false`. Sem exceção.

> ⚠️ **Isto mudou em 2026-08-15, e a versão antiga desta seção circulou por
> um tempo.** Existia um `PERMISSOES_LEGADAS_PADRAO_TRUE` com 13 chaves que
> valiam `true` quando ausentes. Ele foi removido: a tela lia a mesma
> ausência e desenhava o toggle DESLIGADO, então a tela dizia "não" e o
> sistema dizia "sim" — 25 casos medidos em produção, incluindo operador da
> BookPlay com `editar_usuarios` e `editar_equipes`.
>
> A migration `20260815154058` acabou com a ausência: todo cargo passou a ter
> o catálogo inteiro gravado. Sem ausência, o fallback não tinha função.
> Quem escrever migration de permissão deve usar **`false` como padrão de
> chave ausente**, sempre.

> ⚠️ **Armadilha do seed.** O seed de permissões usa `ON CONFLICT DO NOTHING`,
> então uma empresa pode terminar com `cargos_permissoes` vazio — e aí toda
> permissão não-legada cai no padrão `false`. Se um cargo inteiro "perdeu"
> acessos numa empresa, verifique primeiro se existe linha na tabela.

> ⚠️ **`ver_logs` não é uma permissão como as outras.** Ela abre a ABA; quem
> decide a LEITURA é o RLS de `logs_sistema` (política `logs_sis_admin`), que
> admite apenas `super_admin` e o cargo legado `administrador`. Conceder
> `ver_logs` a outro cargo não dá acesso: dá uma aba vazia, porque o RLS devolve
> zero linhas e `fn_logs_resumo` — que é `SECURITY INVOKER` — devolve zeros. Sem
> erro na tela.
>
> Foi o que se via até 17/08/2026: dois diretores da PaguePlay com a aba e nada
> dentro dela. O padrão passou a ser **ninguém**, nos dois catálogos (TypeScript
> e SQL), e a política segue sendo o piso. Para abrir a trilha a mais gente,
> mexa nos **dois lados na mesma migration** — o teste
> `src/lib/__tests__/logs-permissao-vs-rls.test.ts` quebra se só um mudar.

### 2.4-b Regra permanente: toda ferramenta nova passa pelo catálogo

> 📌 **Vale para toda atualização, sem exceção.** Ao criar uma aba, aba interna,
> função, filtro, ação ou qualquer ferramenta nova, é **obrigatório** decidir
> — e registrar na própria PR — se ela precisa de permissão nova nas
> Configurações.

Checklist antes de dar a tarefa por concluída:

1. A ferramenta nova aparece para todo mundo hoje? Se sim, isso é intencional?
2. Se precisa de permissão, a chave foi criada nos **dois** catálogos
   (`src/lib/permissoes-catalogo.ts` e `fn_permissoes_catalogo()`)? Os testes de
   contrato quebram a CI se divergirem.
3. A chave nova nasce com qual padrão por cargo? O padrão **não pode** conceder
   acesso que ninguém tinha antes nem remover acesso que já existia.
4. A ferramenta é filha de outra aba? Então desligar a aba-mãe precisa torná-la
   inefetiva — sem exceção "funcionando por fora".
5. A permissão está de fato **consultada no código**, e não só declarada na
   tela? Chave declarada e nunca lida vira permissão morta — foi exatamente o
   que gerou a lista `PERMISSOES_LEGADAS_PADRAO_TRUE` de §2.4.
6. Se a ferramenta lê dados, o escopo dela é o **da própria aba** e não herdado
   de outra (§2.4-c).

Permissão esquecida não aparece como erro: aparece como aba vazia, filtro sem
opção, ou gente vendo dado que não devia. Nenhum desses casos quebra teste
sozinho.

### 2.4-c Escopo por aba: uma aba nunca fala pela outra

Até 2026-08-22 o alcance era **global**: `ver_acordos_gerais`,
`ver_todos_setores` e `ver_analiticos_global` decidiam, de uma vez, o que a
pessoa via em Acordos, Dashboard, Lixeira, Analítico e Painel Líder. Mexer no
alcance de uma tela mexia nas outras sem ninguém pedir — foi o pedido de
reestruturação que encerrou esse desenho.

**Cada aba carrega os próprios níveis.** Um cargo pode ser `individual` em
Acordos e `setor` na Lixeira sem contradição.

| Forma | Significa | Exemplo |
| --- | --- | --- |
| `<aba>_escopo_<nível>` | Alcance de dados **daquela aba** | `lixeira_escopo_setor` |
| `<aba>_sub_<nome>` | Aba interna daquela aba | `analitico_sub_colchao` |
| `<aba>_<ação>` | Ação dentro da aba | `lixeira_restaurar` |

Níveis, do mais estreito ao mais amplo: `individual`, `equipe`, `setor`,
`todos_setores`. **Nem toda aba usa os quatro** — o Painel Líder tem dois e o
Analítico tem três, porque os outros nunca existiram como alcance ali.
Registrar um nível que a tela não usa cria um toggle que liga, desliga e não
muda nada.

Quatro regras que o código já garante, e que os testes travam:

1. **Os níveis são chaves independentes, não uma escada.** Um cargo pode ter
   `individual` e `setor` sem `equipe`, e o filtro mostra exatamente esses dois.
2. **Desligar a aba-mãe torna toda chave `<aba>_*` inefetiva**, resolvido na
   LEITURA (`niveisLiberados`) e nunca gravando `false` nas filhas. Religar a
   aba devolve a configuração que já existia.
3. **Nenhuma chave de outra aba concede nada aqui.** É o contrato central de
   `src/lib/permissoes-escopo.test.ts`.
4. **Aba interna escondida não pode ser a tela de entrada.** Quem esconde o
   botão da régua e serve o conteúdo dela por padrão não escondeu nada — cada
   página resolve a aba realmente visível antes de renderizar.
5. **Linha de `administrador`/`super_admin` não tem chave desligada**, fora as
   de concessão explícita. O app já responde `true` para elas por
   curto-circuito; gravar `false` é inerte hoje e vira restrição real quando o
   RLS passar a ler o JSON. As migrations verificam esse invariante.

> ⚠️ **O mesmo nível não quer dizer a mesma coisa em duas abas.** No Dashboard,
> `todos_setores` acende um seletor de setor. Em Acordos não existe seletor de
> setor: lá o nível amplia as **listas** de equipe e de pessoa. O nível diz o
> alcance; o que a tela faz com ele é da tela.

Onde está: registro em `src/lib/permissoes-escopo.ts` (`ABAS_COM_ESCOPO`),
catálogo nos dois lados, desenho e fases em
[PERMISSOES-POR-ABA-PROJETO.md](PERMISSOES-POR-ABA-PROJETO.md).

> ⚠️ **O escopo por aba também AMPLIA, e isso tem custo.** Uma política de RLS
> não sabe de qual aba veio a consulta. O teto de `acordos` é o MAIOR escopo
> entre as abas daquele cargo — na tela cada aba continua estreitando, mas uma
> chamada direta à API alcança o teto, não o recorte da aba. Escopo amplo numa
> aba é decisão sobre o **dado**, não sobre a **tela**.

#### O painel manda no banco, sem teto

> 📌 **REGRA ABSOLUTA DO PROJETO** (Cleber, 2026-08-23): o painel de
> permissões tem poder total. Nenhuma regra de código ou de banco pode passar
> por cima de uma decisão tomada nele. Quem define o teto é quem edita o
> painel — não o código.

`acordos_select` consulta `fn_user_escopo_acordos()`: o maior escopo entre as
abas que leem `acordos` (Dashboard, Acordos, Lixeira, Pix, Painel Líder, Painel
Diretoria), **sem teto**. O que a tela diz vale no banco.

As duas únicas regras acima do painel, e o motivo de cada uma:

1. **Os próprios acordos da pessoa.** Não é regra de cargo — é o piso de
   qualquer um sobre o próprio trabalho.
2. **A chave-mestra do `super_admin`.** Existe para que ninguém se tranque para
   fora editando o painel. É o único cargo que a tela não consegue reduzir.

⚠️ **Ainda não obedecem ao painel:** outras 39 tabelas decidem por cargo dentro
das próprias policies (`analitico_recebimentos`, `diario_recebimentos`,
`perfis`, `equipes`, `metas`, Pix, Tickets…). Liberar uma aba dessas na tela
continua sem efeito no banco.

`analitico_escopo_*` e `usuarios_escopo_*` **não** entram nessa conta: leem
outras tabelas, com RLS própria. Misturar as famílias daria alcance de acordos
a quem só precisa do relatório.

### 2.5 Proteção de rotas

`src/components/ProtectedRoute.tsx` combina as duas camadas. Com
`requiredPermissao` informado:

1. admin/super_admin → passa;
2. permissão explicitamente `true` → passa;
3. permissão explicitamente `false` → **bloqueia, mesmo que o cargo permitiria**;
4. permissão ausente no banco → cai no `allowedProfiles` (compatibilidade).

Sem `requiredPermissao`, vale só o cargo — e `super_admin` sempre passa.

Rotas e seus gates (`src/App.tsx`):

| Rota | Cargos | Permissão |
|---|---|---|
| `/acordos/novo` | operador, lider, administrador, elite, gerencia | `criar_acordos` |
| `/acordos/:id/editar` | + diretoria | `editar_acordos` |
| `/acordos/importar` | + diretoria | `importar_excel` |
| `/lider` | lider, administrador, elite, gerencia | `ver_painel_lider` |
| `/admin/usuarios` | lider, administrador, elite, gerencia | `ver_usuarios` |
| `/admin/configuracoes` | administrador | `ver_configuracoes` |
| `/admin/metas` | administrador, lider, elite, gerencia | `ver_metas` |
| `/admin/lixeira` | todos os cargos operacionais | `ver_lixeira` |
| `/diretoria` | diretoria, administrador | — |

> As permissões do frontend controlam **navegação e interface**. Elas não são
> barreira de segurança: quem manda no dado é a RLS (seção 3).

---

## 3. Segurança no banco (RLS)

### 3.1 A regra única de acordos

Toda visibilidade e escrita de acordos passa por **uma função só**,
`fn_pode_gerir_acordo(setor_id, operador_id)` (migration `20260723f`), usada nas
políticas de `SELECT`, `INSERT`, `UPDATE` e `DELETE`. Centralizar impede que as
políticas divirjam entre si.

```
pode gerir o acordo SE:
  é o dono (operador_id = auth.uid())
  OU é super_admin
  OU é administrador
  OU (empresa é PaguePlay  E  cargo = lider)              → PP: líder vê tudo (legado)
  OU (empresa NÃO é PaguePlay  E  (                        → BookPlay e demais
        cargo = diretoria                                  → vê tudo
        OU (cargo ∈ {lider, elite, gerencia}
            E setor do acordo = setor do usuário)          → preso ao próprio setor
     ))
```

### 3.2 Por que é *fail-closed*

A versão anterior (`20260723b`) chaveava pelo **positivo de Book Play**: se
`fn_user_empresa_is_bookplay()` retornasse `false` por qualquer motivo, o
usuário caía no ramo "não-Book Play → líder vê tudo". Uma falha de detecção
virava **mais** acesso.

A versão atual inverte: chaveia pelo positivo de **Pague Play**. Qualquer
empresa não identificada cai no ramo restritivo. Falha de detecção agora custa
**menos** acesso, nunca mais.

> **Dependência crítica.** A listagem lê da view `acordos_deduplicados`. A RLS
> acima só tem efeito porque a view é `security_invoker` (migration
> `20260723d`). Sem essa flag a view roda como dona e **ignora todas as
> políticas** acima.

### 3.3 Consequências práticas

Duas políticas causam a maior parte dos comportamentos "estranhos" para o
operador — e ambas são intencionais:

- **`acordos_select` fail-closed**: um operador só enxerga os próprios acordos.
  Nenhuma tela do operador consegue ler o acordo de outro operador para agir
  sobre ele.
- **`perfis_select`** (`step4_fix_rls_recursion`): um operador só lê a **própria
  linha** de perfil. Ou seja: o cliente não consegue nem descobrir a situação de
  outro usuário.

**Padrão obrigatório daí em diante:** toda operação que precisa agir sobre o
acordo ou o perfil de outra pessoa passa por uma **RPC `SECURITY DEFINER`**, com
a autorização verificada no servidor. Fazer `select`/`update` direto na tabela
falha silenciosamente sob a RLS.

### 3.4 Autorização de líder — como o token viaja

Quando um operador precisa de autorização superior, `autorizarLider` autentica o
líder por `fetch` direto no endpoint do GoTrue — **sem trocar a sessão do
operador logado** (`src/services/autorizacao_lider.service.ts`). Aceita usuário
ou e-mail (resolvendo o usuário via RPC, igual ao login) e valida o cargo contra
`isPerfilAdminOuLider`.

> 🔒 **Regra de segurança que não pode ser afrouxada.** A autorização viaja como
> **JWT do líder** (`Authorization: Bearer <token>`), nunca como um id de líder
> em parâmetro. Passar o id permitiria a qualquer operador informar um UUID de
> líder conhecido e pular a senha inteira.

---

## 4. Setores

Setores padrão criados no seed (`src/services/setores.service.ts`): `Em dia`,
`Play 1` … `Play 6`.

Cada perfil tem `setor_id`. O acordo carimba `setor_id` na criação, a partir do
setor do operador — acordos legados podem ter `setor_id` nulo, e nesse caso a
RLS cai no setor do operador dono.

### 4.0 Quem NÃO pertence a setor nenhum

**Diretoria, administrador e super_admin pertencem à empresa, não a um setor.**
`setor_id` e `equipe_id` são sempre nulos para esses três cargos
(migration `20260817160000`).

Sustentado em três frentes, que precisam concordar:

| Onde | O quê |
|---|---|
| `PERFIS_ESCOPO_EMPRESA` (`src/lib/index.ts`) | a lista, lida pelo formulário de usuários para esconder o campo Setor |
| `fn_perfis_escopo_empresa` | gatilho `BEFORE INSERT OR UPDATE` que zera os dois campos na gravação |
| `perfis_cupula_sem_vinculo` | `CHECK` que recusa a linha se o gatilho for derrubado |

O gatilho se chama `a_trg_perfis_escopo_empresa`: gatilhos do mesmo tipo disparam
em ordem alfabética, e o prefixo garante que o vínculo é normalizado antes de
`trg_impedir_escalada_de_cargo` julgar um valor que seria descartado.

> **Por que isso não é cosmético.** Duas telas resolviam o setor com
> `setorId ?? perfil?.setor_id`. O componente pai passava `null` querendo dizer
> "todos os setores", o `??` caía no setor de preenchimento — que o formulário de
> criação escolhia sozinho, o primeiro da lista — e a **diretoria via um setor
> só**. Em Quartis, a opção "Todos os setores" voltava calada para um setor. Com
> `setor_id` nulo o `??` não tem para onde cair.

Rebaixar alguém de cúpula para líder **não** devolve setor: a pessoa fica sem
vínculo e precisa de uma transferência explícita (aba Setores). Adivinhar um
setor no rebaixamento reintroduziria o valor de preenchimento.

### 4.1 Setor alternativo `[BP]`

Flag `setores.alternativo` (migration `20260724a`). Ela muda **como o acumulado
do setor é calculado**:

| Tipo | Total do setor |
|---|---|
| **Normal** | Total do **relatório analítico** importado — a soma de todas as linhas carimbadas com aquele `setor_id`. Clones **não** afetam o total. |
| **Alternativo** | Soma dos **usuários que pertencem a ele** (membros + clonados nas equipes dele). |

O caso que originou a flag é o "Digital Amauri": um setor sem relatório próprio,
que recebe via clones de operadores do Play 4 / Play 5. Somar o relatório daria
zero.

A migration só adiciona a flag; as duas agregações vivem no frontend
(`DesempenhoEquipes`, `AnaliticoLider`).

### 4.2 Foto do setor

`setores.foto_url` (migration `20260725a`), exibida nos painéis.

---

## 5. Equipes, líderes e clones

### 5.1 Em que equipes a pessoa está (regra de 29/09/2026)

> «Ou a pessoa está em uma equipe e tem uma equipe, ou a pessoa não está em uma
> equipe e ela não tem uma equipe, isso para líderes ou operadores.»
> «Se tem 2 equipes, soma em todas que faz parte, não só em uma, só não
> duplica o recebimento no geral.»

A pessoa está nas equipes em que a tela de Equipes a mostra — por um destes
três caminhos, e nenhum outro:

| caminho | onde | quem |
|---|---|---|
| membro | `perfis.equipe_id` | quem **não** tem cargo `lider` |
| líder  | `equipe_lideres` | todas as equipes que lidera |
| clone  | `equipe_operadores_clones` | ver 5.3 |

- No cargo `lider`, o `perfis.equipe_id` **não existe**: a tela o esconde das
  listas de membros e nunca o edita. É resíduo do modelo antigo e não decide
  nada — nem dinheiro, nem escopo, nem «minha equipe».
- O recebimento conta **inteiro em cada equipe**: R$ 4 mil e três equipes são
  R$ 4 mil em cada card. Setor e geral **não** duplicam — o setor é um
  conjunto (`setoresDoOperador`) e o geral soma a pessoa uma vez.
- Quando só cabe uma equipe (config de Direto/Extra, comissão, meta da equipe):
  a única em que a pessoa está; havendo várias, a de membro; líder de várias
  não tem principal.
- Uma regra só, nos dois lados: `src/services/equipes/equipeDoLider.ts` no app
  e `fn_equipes_do_operador` / `fn_pessoas_das_equipes` /
  `fn_equipes_de_alcance` / `fn_equipe_principal` no banco (migration
  `20260929141516`).

### 5.2 Líder por equipe `[BP]`

Migration `20260725b`, tabela `equipe_lideres`. **Mudança de modelo:** o líder
deixou de "morar" numa equipe via `perfis.equipe_id`. Agora **a equipe declara
quem a lidera**.

- Uma equipe pode ter **vários** líderes.
- Um líder pode liderar **várias** equipes — inclusive de outros setores — e o
  recebimento dele conta em **todas** (5.1).
- Restrição: `UNIQUE (equipe_id, lider_id)`.
- Leitura liberada a qualquer usuário da empresa (os painéis exibem os líderes
  para todos).

### 5.3 Clones de operador em equipe `[BP]`

Tabela `equipe_operadores_clones`. O operador **continua** na equipe original
(`perfis.equipe_id`) e passa a contar **também** nas equipes em que foi clonado.

- O recebimento do analítico **soma em todas** as equipes onde ele aparece.
- `conta_recebimento` (migration `20260723e`, padrão `true`): quando `false`, o
  recebimento daquele clone **não** conta para aquela equipe nem para o setor
  dela. Serve para clonar alguém só para efeito de visualização.
- Uma equipe pode ser formada **apenas por clones** — por isso o filtro por
  equipe em `acordos.service.ts` resolve membros **e** clones. Sem isso, essas
  equipes retornariam lista vazia.

### 5.4 Tolerância a migration ausente

`equipesClones.service.ts` e `equipesLideres.service.ts` retornam `null`/`false`
quando a tabela não existe, e a interface simplesmente esconde o recurso. É
proposital: permite subir o frontend antes da migration, sem quebrar a tela.

---

## 6. Situação do usuário: ativo, férias, desligado

Migration `20260723c`. Coluna `perfis.situacao`, independente de `perfis.ativo`.

| Situação | Loga? | Ranking / quartil | Recebimento conta? |
|---|:---:|:---:|:---:|
| **ativo** | sim | aparece | sim |
| **ferias** | **sim** | **some** | **sim** |
| **desligado** | **não** | some | sim (mês corrente) |

Pontos que costumam confundir:

- **`ativo` continua sendo o gate de login.** Desligar zera `ativo`; férias
  **não** mexe em `ativo` — a pessoa continua acessando normalmente.
- **O recebimento nunca é filtrado.** Férias e desligado somem de ranking e
  quartil (filtro aplicado na aplicação, a partir de `situacao != 'ativo'`), mas
  os totais de setor e equipe seguem **inteiros**. Tirar o valor deles do total
  faria a soma do setor não bater com o relatório.
- **Arquivamento.** Desligado no mês corrente continua visível. Desligado de mês
  anterior vira `arquivado` e some das listas padrão. Sem `pg_cron`: a aplicação
  chama `fn_arquivar_desligados_anteriores` ao abrir a aba Usuários.

### 6.1 Desligamento libera os acordos

Regra de negócio (2026-07-28): **acordo de quem saiu da empresa não deve virar
vínculo de ninguém — deve mudar de dono.**

Ao marcar alguém como desligado (`situacaoUsuario.service.ts`):

1. `ativo = false`, `desligado_em = now` — o login é bloqueado;
2. `liberarVinculosDeDesligado` dissolve os pareamentos Direto/Extra dele,
   promovendo o parceiro EXTRA ativo a DIRETO e transferindo o NR.

O passo 2 é *best-effort* e roda **depois** do update: se falhar, o
desligamento em si continua valendo. **Reverter o desligamento não refaz os
pareamentos** — eles são desfeitos em definitivo.

E na tabulação (seção 7.3): quem tentar tabular um NR/Código de um desligado
assume o acordo **sem pedir autorização de liderança**.

---

## 7. Tabulação de acordos

### 7.1 A chave única: `nr_registros`

`nr_registros` é a **fonte da verdade** de qual operador detém cada NR/Código —
uma tabela dedicada, em vez de varrer `acordos` a cada verificação.

| Coluna | Conteúdo |
|---|---|
| `nr_value` | O NR (`[BP]`) ou o Código (`[PP]`) |
| `campo` | `nr_cliente` `[BP]` ou `instituicao` `[PP]` |
| `operador_id` / `operador_nome` | Quem detém o vínculo |
| `acordo_id` | O acordo ativo que ocupa esse NR |

Unicidade: `(empresa_id, nr_value, campo)`. Operações em
`nr_registros.service.ts`: `verificarNrRegistro`, `registrarNr`, `transferirNr`,
`liberarNr`, `liberarNrPorAcordoId`, `verificarNrsEmLote` (importação).

O registro é **liberado** quando o acordo é excluído ou marcado como `nao_pago`.

#### A trava vive no banco, não no navegador (migration `20260809d`)

Até 2026-08-09 a regra inteira era do cliente, e o banco **ajudava a furá-la**:
o trigger resolvia conflito com `ON CONFLICT DO UPDATE`, ou seja, o segundo
DIRETO a chegar simplesmente roubava o registro do primeiro, em silêncio.
Bastava a janela entre a consulta e o INSERT — dois operadores tabulando o mesmo
NR nos mesmos segundos consultam antes de qualquer um gravar, e os dois veem
"livre". Foi assim que dois operadores **sem** a lógica Direto/Extra tabularam
o mesmo acordo.

Hoje o trigger **recusa** (`RAISE EXCEPTION NR_JA_REGISTRADO`) quando o NR já
pertence a outro operador. Três detalhes que fazem isso conviver com o que já
existia:

- **mesmo operador continua re-apontando** o próprio NR — é o que mantém o
  parcelamento no mesmo grupo funcionando (seção 9.3);
- **registro órfão não trava ninguém**: só há conflito se o acordo daquele
  registro ainda existir;
- os fluxos que **legitimamente** trocam o dono (autorização de líder, CASO B,
  dono desligado) liberam o NR **antes** de inserir — por `DELETE` do acordo ou
  por `fn_converter_para_extra` — então passam sem alteração.

A checagem do cliente continua existindo: é ela que dá a mensagem boa e abre o
fluxo de autorização. Ela deixou de ser a única — e **passou a falhar fechado**:
erro na consulta agora bloqueia o salvamento em vez de tratar como "NR livre".

#### Uma chave por acordo (migration `20260810b`)

A `20260809d` registrava `nr_cliente` **e** `instituicao` como chaves, em toda
empresa. Na BookPlay `instituicao` não é código: é um `<Select>` de lista fixa
(BOOKPLAY, MUNDIAL EDITORA…), uma **categoria** repetida em todo acordo. Com a
trava ativa, o primeiro operador que salvou virou dono da string `"BOOKPLAY"`
para a empresa inteira, e todo mundo depois levou

> `NR_JA_REGISTRADO: o Código "BOOKPLAY" já está tabulado por <fulano>.`

ao cadastrar, ao editar e ao adicionar parcela — a parcela nova copia
`instituicao` do acordo pai.

A regra passou a ser **uma chave só por acordo** (`fn_nr_campo_chave`), a mesma
que a `fn_sync_par_vinculo` já usava:

| Tem `nr_cliente`? | Chave | Tenant |
|---|---|---|
| sim | `nr_cliente` | BookPlay |
| não | `instituicao` | PaguePlay — lá a instituição **é** o código |

> ⚠️ Isto é um **remendo por inferência**, não a regra certa. As duas colunas
> significam coisas diferentes em cada empresa, e o banco não tem como saber
> qual é qual — foi essa conflação que causou este bug e o do CPF antes dele.
> A origem, o custo já pago e o caminho de saída estão em
> [DIVIDA-TECNICA.md § 1](./DIVIDA-TECNICA.md#1-urgente-as-colunas-nr_cliente-e-instituicao-significam-coisas-diferentes-em-cada-empresa).
> **Leia antes de escrever código novo que toque `instituicao` ou `nr_cliente`.**

A mesma migration fechou três buracos do branch UPDATE, que só reagia a status e
a mudança de valor do NR:

- **DIRETO → EXTRA** não liberava o registro (o NR ficava travado num acordo que
  já não era DIRETO);
- **EXTRA → DIRETO** não reivindicava o registro (o novo DIRETO ficava sem
  titularidade e o NR seguia livre para um terceiro tomar);
- **troca de operador** (transferência) não movia o registro.

E **parcela do mesmo `acordo_grupo_id` não conflita**: o acordo pai já é dono do
NR, a linha nova não muda titularidade nenhuma, logo não há o que autorizar.

O cliente **não** escreve mais em `nr_registros` ao editar. O trigger grava a
titularidade dentro da mesma transação do UPDATE, com a checagem de dono junto;
o `registrarNr` que rodava depois passava por fora dessa checagem
(`onConflict → overwrite`) e reabria pelo navegador exatamente o roubo
silencioso que a `20260809d` tinha fechado no banco.

### 7.2 Status e tipos

| Status | Rótulo `[BP]` | Rótulo `[PP]` |
|---|---|---|
| `verificar_pendente` | Verificar | Pendente |
| `pago` | Pago | Pago |
| `nao_pago` | Não Pago | Não Pago |

Um acordo é **atrasado** quando o vencimento passou e o status ainda não é
`pago` nem `nao_pago` (`isAtrasado`). A data usa timezone `America/Sao_Paulo`
(`getTodayISO`) — não UTC, para o "hoje" não virar antes da meia-noite local.

#### Nome e instituição completados pelo histórico (migration `20261117120000`)

Decisão do Cleber, 17/11/2026. Todo acordo que entra (tela, importação,
parcela, reagendamento, par) com **nome do cliente** ou **instituição** em
branco é completado no banco (`trg_acordos_completa_cliente`, BEFORE INSERT),
pelo que já se sabe da mesma chave na mesma empresa (`fn_cliente_conhecido`):

1. o acordo anterior com a mesma chave;
2. senão, o recebimento mais recente do relatório (`analitico_recebimentos`:
   coluna «Cliente» e, na BookPlay, «Empresa»).

- **Nunca sobrescreve** o que veio preenchido.
- **Instituição só em acordo com NR.** Sem NR, a `instituicao` é a própria chave
  (o Código da regra Cofen), e completá-la trocaria o dono.
- Só entram as quatro instituições da tela; **UNIVERSIDADE PLAY** e **EDIT
  BRASIL**, que o relatório traz, entram como **MUNDIAL EDITORA**
  (`fn_instituicao_oficial`).
- Nome com CPF não é aproveitado.
- O nome entra **sem o código do ERP** na frente («1994034 - NOME» → «NOME»,
  `fn_nome_sem_codigo`, migration `20261117150000`): o 58 já cortava na
  leitura, mas a projeção do 59 grava a coluna «Cliente» inteira.
- Se a busca falhar, o acordo entra como veio.

**Na tela, antes de salvar** (migration `20261117170000`, hook
`useClienteConhecido`): ao digitar o NR, a mesma busca preenche nome e
instituição no formulário — como o Código da Cofen já fazia pelo cadastro de
`profissionais`. Só ocupa campo vazio ou que ela mesma preencheu (trocar o NR
troca o que veio do NR antigo, nunca o que a pessoa digitou). Na Cofen o
cadastro de `profissionais` continua mandando; a busca é só a reserva do nome.
Pode usar quem é da empresa — a mesma regra de leitura de `profissionais`.

Os acordos já salvos são completados uma vez pelo script
`supabase/sql_scripts/preencher_cliente_dos_acordos_20261117.sql` (prévia que
só conta, depois o preenchimento).

### 7.3 O fluxo de conflito — ordem exata das decisões

Ao salvar um acordo, se o NR/Código mudou, o sistema consulta `nr_registros`.
Sem conflito, salva direto. **Com** conflito, a decisão sai de
`decidirConflitoNr` (`src/services/conflitoNr.service.ts`) — uma função pura,
usada por **todas** as telas que gravam. A escada vivia copiada em
`AcordoForm` e `AcordoNovoInline`, e faltava inteira na edição, que parava num
toast de "não é possível duplicar" mesmo quando a lógica do dono liberava o
caminho. A ordem:

```
1. O NR já é MEU?
   → erro: "já existe na sua lista de acordos ativos". Fim.

2. O dono está DESLIGADO?
   → assumo como DIRETO, sem autorização de líder.
     O acordo antigo vai pra lixeira e some da lista dele. Fim.

3. O acordo do dono JÁ TEM um EXTRA vinculado?
   → modo 'troca_extra': exige autorização de líder para substituir o extra atual.

4. Direto/Extra — quem tem a lógica ativa?
   CASO A  eu tenho, o dono não  → eu = EXTRA, dono continua DIRETO (sem autorização)
   CASO B  eu não tenho, o dono tem → aviso; ao confirmar eu = DIRETO e o dono cai para EXTRA
   CASO C/D ambos ou nenhum têm  → autorização completa de líder
            (exceção, 11/11/2026: eu tenho a lógica e marquei «Extra» à mão
             antes de salvar → CASO A, mesmo que o dono também tenha)
```

Desde 11/11/2026 (migration `20261111170000`), dois ajustes em volta da escada:

- **Acordo de outro mês não segura o NR de outra pessoa** (decisão de
  10/12/2026, migration `20261210120000`, todos os setores). Segura o NR só
  quem tem acordo DIRETO, não «não pago», com **vencimento no mês corrente
  (São Paulo) ou à frente**, ou **pago dentro do mês corrente**. Sem isso,
  quem tabula agora entra como DIRETO de um acordo novo: sem Extra, sem
  conflito, sem autorização. O acordo antigo fica como está, no mês dele.
  A operadora de outro mês não tem mais vínculo com o cliente; ligar Direto/
  Extra gravaria um par falso. O próprio dono não é afetado: para ele segue o
  fluxo de adicionar parcela. A régua é `fn_nr_titular_no_mes`, usada pelo
  banco (`fn_nr_dono_conflitante`), pela tela (`fn_nr_registro_vigente`) e
  pelo Analítico (§ 10.2).
  > Até 10/12/2026 valia a régua de 11/11 (`fn_acordo_encerrado_mes_anterior`):
  > só o plano **encerrado** (pago e última parcela) liberava, e o plano em
  > andamento segurava o NR mesmo sem parcela lançada no mês. Caso que mudou:
  > o Receptivo A Vencer atende cliente com acordo de outubro da Play 1/Play 2.
- **Ligar o par alinha os dois lados.** Quando o banco liga DIRETO e EXTRA
  (`par_acordo_id`), vale a linha criada por último nos campos do par; se
  um dos lados já estava pago, o par fica pago com a data de pagamento dele.
  O **plano** (parcelas, valor total, entrada) é sempre o do DIRETO, e vincular
  um EXTRA não reescreve mais as parcelas do DIRETO (`20261111180000`).

O passo 2 vem **antes** das regras de Direto/Extra de propósito — é a diferença
entre "mudar de dono" e "criar um vínculo com quem não trabalha mais aqui".
O passo 3 vem antes do CASO A pelo mesmo motivo: tirar o lugar de um terceiro
passa por líder, mesmo de quem tem a lógica ativa.

#### Onde a escada roda

Existem **dois** componentes que gravam acordo, e é só isso:

| Componente | Usado por | Alcança o conflito? |
|---|---|---|
| `AcordoNovoInline` | lista de Acordos, Dashboard, `/acordos/novo` | sim — chave digitada no cadastro |
| `AcordoEditInline` | lista de Acordos, `/acordos/:id/editar` | sim `[PP]` (campo Código). `[BP]` não: o NR se define na criação e não muda depois |
| Adicionar parcela (`parcelas.service`) | — | não, por desenho — parcela do mesmo grupo herda o NR e o dono do acordo pai |

`src/pages/AcordoForm` **não tem formulário**: é a moldura de página (cabeçalho,
voltar, carregar o acordo) em volta desses dois. Até 2026-08-10 ele carregava a
própria implementação de tudo — dois formulários por tenant, schemas zod
próprios e uma cópia da escada — e as cópias divergiram: a autenticação de líder
de lá barrava elite, gerência e diretoria, e a checagem de NR rodava mesmo
quando o Código não tinha mudado.

Sobre o NR da BookPlay: ele foi removido da interface em `58616fa` (LGPD) junto
com o CPF, porque a coluna `nr_cliente` guardava **os dois** — CPF na PaguePlay,
NR na BookPlay. Em `8da2afe` o NR voltou só para a BookPlay, onde não é dado
pessoal. Hoje ele é **obrigatório na criação** e **imutável na edição**.

### 7.4 Transferência no servidor

Migration `20260728a`, duas funções `SECURITY DEFINER`:

- **`fn_situacao_operador(p_operador_id)`** — devolve apenas a situação,
  escopada por empresa. Necessária porque a RLS de `perfis` impede o operador de
  ler o perfil alheio.
- **`fn_transferir_acordo_nr(p_acordo_id, p_novo_operador_id, p_motivo)`** —
  faz lixeira + delete + log **em uma transação**, com a autorização decidida no
  servidor:

```
Base A — "dono_desligado": o dono está desligado E quem chama está assumindo para si.
Base B — "lider":          quem chama é lider/elite/gerencia/diretoria/administrador/
                           super_admin na empresa do acordo (ou super_admin global).
Sem nenhuma das duas → recusa.
```

Quando existe token de líder, o cliente chama a RPC por `fetch` com o
`Authorization: Bearer <token do líder>`, **sem** trocar a sessão do operador.

### 7.5 Autorização por solicitação (migration `20260818180000`)

**O líder não vai mais até a máquina do operador.** Ao tentar registrar um
NR/Código já vinculado, a janela de bloqueio traz um botão — **Solicitar
autorização** — no lugar dos campos de usuário e senha.

```
operador clica em Solicitar
  → linha em `autorizacoes_pedidos` com o PAYLOAD do acordo
  → notificação para quem pode decidir
  → a janela FECHA e o operador volta ao trabalho
  → líder decide pela gaveta (canto inferior direito, em qualquer tela)
  → aprovado: o SERVIDOR move o acordo antigo para a lixeira, transfere o NR,
    cria o acordo do solicitante e notifica os dois lados
```

| Decisão | Por quê |
|---|---|
| A execução é do **servidor**, não da tela | o operador já fechou a janela. Se a criação dependesse da tela estar viva, aprovar não faria nada e ele receberia "autorizado" sem acordo |
| O pedido carrega o **payload inteiro** | é o mesmo objeto que o navegador inseriria. `operador_id` e `empresa_id` são reescritos no servidor: payload vem do cliente, e cliente não decide de quem é o acordo |
| `fn_transferir_acordo_nr` é **reusada** | ela lê `auth.uid()`, que na aprovação é o líder — o autorizador certo vai para a lixeira e para o log sem esforço. Copiá-la criaria um segundo caminho de transferência |
| `SELECT … FOR UPDATE` na decisão | a notificação chega para todos juntos; dois líderes clicando ao mesmo tempo é o caso **normal**. O segundo recebe `ja_decidido` com o nome de quem chegou antes |
| Expira em **24 h** | pedido de ontem não pode virar acordo hoje. Verificado na decisão, não por trabalho agendado — sem janela entre expirar e alguém reparar |
| Pedido repetido **não vira fila** | o mesmo operador pedindo o mesmo NR recebe o pedido que já existe. Sem isso, cada clique nervoso criaria um órfão que executaria sobre um acordo já apagado |

**Quem decide** são os mesmos seis cargos de `PERFIS_AUTORIZADORES` — nenhum
poder novo, nenhum perdido. O **recorte** é que muda: líder, elite e gerência
veem os pedidos dos **setores do solicitante**; diretoria, administrador e
super_admin veem a empresa. A regra vive em `fn_pode_autorizar_pedido`, usada
pela policy **e** pelas duas RPCs — uma cópia só.

**Setores, no plural: o clone conta** (migration `20260818200000`). Um operador
emprestado a uma equipe de outro setor (`equipe_operadores_clones`) é
supervisionado também pelo líder de lá, e o pedido dele chega aos dois. Na
PaguePlay isso não é exceção: quase todo o setor *Amauri Digital* é formado por
clones do Play 4 e do Play 5, e sem isso nenhum pedido deles chegava ao líder
de lá.

Os setores vão **congelados na linha** (`setores_escopo`), pela mesma razão de
`setor_id` já ir: é o que decide quem vê o pedido, e ler os clones de agora
faria um pedido de ontem mudar de dono quando alguém entra ou sai de uma equipe
emprestada. `conta_recebimento` **não** entra no filtro — ele decide de quem é
o dinheiro, e aqui a pergunta é de supervisão.

> A regra "setor próprio + setores onde é clone" **não foi reescrita**:
> `fn_setores_do_operador(uuid)` já existia desde `20260731e_comemoracoes.sql`,
> onde decide na tela de quem a comemoração explode. A autorização passou a usar
> a mesma. Continua havendo a versão em TypeScript (`setoresDoOperador`), que
> agrega recebimento em memória — mudou a regra de clone, mudam as duas.

**A gaveta zera na virada do dia.** Aprovado e recusado **ficam na lista o dia
inteiro** — é o registro de que aquilo já foi resolvido e por quem, e é o que
impede duas pessoas de perguntarem a mesma coisa. À meia-noite eles somem e a
lista amanhece só com os pendentes.

Quem apaga é `fn_autorizacao_faxina`, agendada para 00:05 (São Paulo) — **não** a
tela. Um filtro por data no frontend seria uma segunda régua para a mesma coisa,
e as duas divergiriam no primeiro ajuste de horário.

| Passo | O que faz |
|---|---|
| pendente **vencido** vira `cancelado` | não é "limpar pendente": com `expira_em` no passado ele já não pode ser aprovado. Sem isso ficaria na tabela para sempre, porque o que o marcava era alguém **tentar** decidi-lo |
| decidido **antes de hoje** é apagado | o corte é a meia-noite de São Paulo, não "agora menos 24 h": quem recusou às 23h59 vê o próprio trabalho até a virada, em vez de a linha sumir um minuto depois |

> O corte é `timestamptz`, não `date`. Comparar `decidido_em < <date>` faria o
> PostgreSQL converter a data no fuso do **servidor** (UTC), e meia-noite em São
> Paulo é 03:00 UTC — o corte sairia três horas fora do lugar, e o que foi
> decidido entre 21h e 24h sobreviveria um dia a mais.

O histórico de longo prazo fica em `logs_sistema`, que registra **a aprovação e
a recusa** e guarda 730 dias. Registrar a recusa foi consequência direta desta
faxina: antes só a aprovação ia para a trilha, e apagar a linha levaria junto a
única memória de que alguém recusou.

**Aprovar não tem desfazer**, e a gaveta diz isso: o botão exige uma segunda
confirmação na própria linha, com o nome de quem perde o acordo escrito nela.
A decisão fica visível para todos os outros autorizadores ("Autorizado por
Fulano"), que é o que impede duas pessoas de decidirem a mesma coisa.

**A tela de EDIÇÃO também.** O login do líder saiu do produto (migration
`20260818260000`). O receio era ter de reproduzir no servidor o recálculo de
parcelamento que a edição faz — o que seria um segundo caminho de gravação de
acordo, para divergir do primeiro. Não precisa: o cliente **já monta o payload
inteiro** antes de descobrir o conflito, e ele viaja no pedido como já acontecia
na criação. O servidor aplica, não recalcula.

| Pedido | Ao aprovar |
|---|---|
| sem `acordo_editado_id` | `INSERT` — veio da tela de novo acordo |
| com `acordo_editado_id` | `UPDATE` naquele acordo — veio da edição |

O `UPDATE` toca **só as chaves presentes** no payload. `coalesce` estaria
errado: limpar uma observação é mandar `null` de propósito, e o coalesce reporia
o valor antigo.

A montagem do payload virou módulo puro (`payloadEdicaoAcordo.ts`, 16 testes)
porque agora tem dois consumidores — o salvamento direto e o pedido. Duas
montagens seriam duas verdades, e a edição autorizada gravaria coisa diferente
da comum sem ninguém notar até o primeiro campo novo.

> **A mudança de quantidade de parcelas não entra no pedido.** Ela é aplicada
> **antes**, no cliente, porque é independente da autorização: mexer na
> quantidade do próprio grupo nunca exigiu líder — quem exige é trocar a chave
> para uma que é de outra pessoa. São duas edições que a tela juntava numa só.
> O preço, assumido: pedido recusado deixa a quantidade já alterada. Só existe
> na BookPlay — na PaguePlay `planoQuantidade` é sempre nulo.

---

## 8. Direto e Extra

### 8.1 O que a lógica faz

Quando ativa para um operador, ele pode tabular um NR/Código **já tabulado por
outro** — o acordo novo entra como **EXTRA**, e o bloqueio por autorização de
líder é dispensado.

### 8.2 Ativação em três escopos

Tabela `direto_extra_config`. Resolução em cascata
(`resolverDiretoExtraAtivo`), **do mais específico para o mais geral**:

1. config de escopo `usuario` para esse usuário → decide (ativo **ou** inativo);
2. senão, config de escopo `equipe` para a equipe dele → decide;
3. senão, config de escopo `setor` para o setor dele → decide;
4. senão → **inativo**.

Uma config de nível mais específico **vence** as de cima, inclusive para
desativar. Ex.: setor ativo + usuário inativo = usuário inativo.

**Gravar um escopo amplo alinha as exceções que o contradizem** (migration
`20260818220000`, RPC `fn_direto_extra_definir`). Ligar a equipe apaga as
configs de `usuario` **desligadas** dela; desligar apaga as **ligadas**. Só o
que contradiz é tocado. Para o setor, o mesmo um nível acima: alcança as
equipes e as pessoas dentro delas, inclusive quem está ali como clone.

> **O relato que originou isso:** "ativei a lógica para a equipe Atendimento
> 0800, que tem 4 pessoas, e só pegou para 1". Não era aleatório — era a única
> sem config de `usuario`. As outras três tinham uma, desligada, de semanas
> antes, e o mais específico vencia em silêncio.

A cascata **não mudou**. O que mudou é que um ato explícito do administrador
sobre o escopo amplo deixa de ser anulado por uma decisão antiga de que ninguém
se lembra. A exceção continua possível, na ordem que a pessoa espera: liga a
equipe, depois desliga quem não deve ter. O que não sobrevive é a exceção
anterior ao ato — e a tela diz quantas foram alinhadas, em vez de deixar o
administrador descobrir sozinho.

A escrita é atômica de propósito: em duas chamadas haveria uma janela com a
equipe ligada e as exceções ainda valendo.

Consulta pelo servidor: `fn_direto_extra_ativo` (`SECURITY DEFINER`), com
fallback para query direta caso a RPC não exista.

### 8.3 Combinações na tabulação

| Eu tenho | Dono tem | Resultado |
|:---:|:---:|---|
| ✅ | ❌ | **Caso A** — eu = EXTRA, dono segue DIRETO. Sem autorização. Dono é notificado. |
| ❌ | ✅ | **Caso B** — aviso; confirmando, eu = DIRETO e o dono é rebaixado a EXTRA. |
| ✅ | ✅ | **Caso C** — autorização de líder. |
| ❌ | ❌ | **Caso D** — autorização de líder. |

O par é materializado em `acordos`: `tipo_vinculo` (`direto`/`extra`) mais
`vinculo_operador_id` / `vinculo_operador_nome` apontando para o outro lado.

### 8.4 Tornar DIRETO, e voltar a EXTRA (migration `20260930150000`)

Botão **Tornar vínculo direto** no detalhe de um acordo EXTRA (para o dono e
para quem tem visão ampla) e o seletor **Vínculo: Direto | Extra** na área de
editar acordo. Os dois passam pelo servidor — `fn_tornar_direto_previa` diz à
janela o que vai acontecer, `fn_tornar_direto` executa ou abre o pedido:

| O EXTRA é… | Quem confirma | O que acontece |
|---|---|---|
| **manual** (ninguém segura o NR/Código) | o dono | vira DIRETO na hora, depois de «tem certeza?» |
| **vinculado** (é o DIRETO de outra pessoa) | quem tem `acordos_autorizar_tornar_direto` | executa na hora, em nome de quem autorizou |
| **vinculado** | o dono, sem a chave | pedido `tornar_direto` na gaveta de autorizações; os líderes do setor são notificados |

Aprovado (ou executado por quem autoriza): o DIRETO do colega — o titular em
`nr_registros` — vai para a lixeira como `troca_extra`, com quem autorizou e
para quem foi; o que sobrou dele com a chave deixa de apontar para o par; o
EXTRA vira DIRETO e ele é notificado. É o desenho da transferência (§ 7.5),
com chave própria no painel, ligada de fábrica para a liderança.

**Parcelas:** vira DIRETO a linha escolhida e as parcelas **ainda não pagas**
do mesmo grupo. Parcela paga fica como estava — já contou no mês dela.

**A gaveta não ganhou outro caminho.** `fn_autorizacao_decidir` virou
despachante: `tornar_direto` vai para `fn_tornar_direto_decidir`, que exige a
chave além do recorte de setor; os modos antigos vão para
`fn_autorizacao_decidir_nr` — a função de sempre, **renomeada** (não
reescrita), para não depender de o arquivo da migration ser o que roda.

**O caminho de volta** (`fn_tornar_extra`): um DIRETO **sem** EXTRA de outra
pessoa pode ser marcado EXTRA (acompanhamento). O NR/Código fica livre. Com
EXTRA vinculado, o servidor recusa — inverter o par é o `tornar_direto`, feito
a partir do EXTRA.

> Até 30/09/2026 o botão «Acordo direto» fazia tudo no navegador: `DELETE` no
> DIRETO do colega (a RLS devolvia zero linhas, sem erro), `.maybeSingle()`
> sobre um NR que tem várias parcelas DIRETO, e o `update` para DIRETO batia
> em `NR_JA_REGISTRADO` porque o titular continuava lá.

---

## 9. Exclusão, lixeira e parcelas

### 9.1 Quebra do par ao excluir

`src/services/tratarExclusaoVinculo.ts`. **Deve ser chamado ANTES** do delete do
acordo, porque usa os dados dele para achar o par.

| Excluído | Efeito no outro lado |
|---|---|
| **DIRETO** | O EXTRA é **promovido a DIRETO** (`vinculo_operador_* = null`), o `nr_registros` é transferido para ele, e ele é notificado. |
| **EXTRA** | O DIRETO apenas perde a referência ao extra. Nada muda em `nr_registros` — ele já era o titular. |
| sem par | *no-op* |

> As notificações são emitidas em `try/catch`. Sem isso, uma falha ao notificar
> voltaria como erro para um chamador que **já apagou o acordo** — e a
> substituição nunca seria gravada.

### 9.2 Lixeira

Tabela `lixeira_acordos`, retenção padrão de **3 dias**. Guarda o snapshot
completo (`dados_completos` JSONB) mais o rastro de autoria:

- `motivo`: `exclusao_manual` ou `transferencia_nr`;
- `autorizado_por_id` / `autorizado_por_nome`: o líder que autorizou;
- `transferido_para_id` / `transferido_para_nome`: o novo operador.

### 9.3 Parcelas no mesmo NR

`parcelas.service.ts`. Caso que originou o serviço (Book Play, 2026-07-08): o
cliente pagou a entrada no Pix e o restante virou boleto para outra data. O
acordo da entrada já ocupava o NR, e a segunda tabulação era bloqueada sem
alternativa.

A parcela nova entra no **mesmo `acordo_grupo_id`** do acordo existente. O
trigger `trg_sync_nr_registros` apenas re-aponta `nr_registros` para a linha
nova — sem conflito. Duas portas de entrada: a tabulação bloqueada por NR
próprio (`AcordoNovoInline`) e o botão "Adicionar parcela" no detalhe.

### 9.4 Editar parcelas registradas `[PP]` (30/09/2026)

A PaguePlay continua sem remontar parcelamento (a regra dos 40 % decide), mas
a área de editar acordo ganhou **Editar parcelas (situação, valor, pagamento)**
(`ModalEditarParcelasPP`, regra em `services/parcelasPP.ts`). Para cada parcela
**que já existe**: situação (Pendente / Não Pago / Pago), valor e data.

Na parcela **paga**, a data é o **dia do pagamento** e vai para
`data_pagamento` **e** `vencimento` — o mesmo que o «marcar pago» grava, porque
o recebimento é atribuído ao vencimento. Duas parcelas pagas no mesmo dia são
aceitas. Voltar a pendente limpa `data_pagamento`. Os dois meses (o que perde e
o que ganha) precisam estar abertos, como na edição.

---

## 10. Analítico de recebimentos

Tabela `analitico_recebimentos`, alimentada pelo relatório do ERP.

### 10.1 Importação

**Merge incremental**: reimportar o mesmo mês não duplica. Cada lote recebe um
`lote_id` e o `importado_por_id`.

Operadores são resolvidos por *match* automático do nome de usuário
(case-insensitive), com vínculo manual para o que não casar. Linhas de operador
não encontrado podem ser removidas individualmente ou em lote.

**Um login, um operador (migration `20260809b`).** O resumo
(`fn_analitico_resumo_por_operador`) agrupa pelo **perfil**, não pela grafia do
`operador_usuario` — duas grafias do mesmo login no arquivo (caixa diferente, um
espaço a mais) partiam o mesmo operador em duas linhas, cada uma com um pedaço
do dinheiro. O login volta como `MIN(...)`, só para exibição.

**`super_admin` não é operador.** Ele é conta de administração: ficou fora do
resumo, do ranking e das somas de equipe/setor que saem dali. A mesma migration
devolveu ao perfil dono do login as linhas que estavam presas a um `super_admin`
— sem isso o mesmo recebimento aparecia repartido entre dois "Kauan", em equipes
diferentes, e nenhuma das duas linhas era o total da pessoa.

### 10.2 Status de tabulação

Cruzamento entre o relatório e a tabela `acordos` — pelo campo `instituicao`
`[PP]` ou `nr_cliente` `[BP]`. Decidido **no servidor**
(`fn_analitico_status_tabulacao`, migration `20260928111922`), olhando todos os
acordos da empresa, independente do alcance de quem olha:

| Status | Significado |
|---|---|
| `nao_tabulado` | Nenhum acordo com esse código |
| `tabulado` | O operador da linha tem acordo desse código — **DIRETO ou EXTRA** |
| `divergente` | O acordo **DIRETO** do código é de outro operador **que ainda segura o código** |

«Ainda segura» é a mesma régua do cadastro (§ 7.3, `fn_nr_titular_no_mes`,
10/12/2026): parcela no mês corrente ou à frente, ou paga dentro do mês. O
acordo de outra pessoa de mês anterior — «não pago», vencido ou plano parado —
não faz a linha Divergente: ela fica `nao_tabulado` e quem recebeu tabula o
próprio acordo, em vez de herdar o de outro mês. O mês é o de hoje, também
para linha de mês anterior.

A coluna «Tipo comissão» do relatório (Extra / Integral) entra na decisão, nesta
ordem — vale a primeira que casar:

| A linha | O acordo do código | Resultado |
|---|---|---|
| qualquer | do próprio operador (Direto ou Extra) | `tabulado` |
| **Extra** | Direto de um colega | `tabulado`, ligada ao Direto dele (`extra_do_direto`, 28/10/2026) |
| **não é Extra** | Direto de um colega **que o relatório do mês mostra recebendo esse código como Extra**, e ainda sem par | `nao_tabulado` com `par_pelo_relatorio` (16/11/2026) |
| não é Extra | Direto de um colega, nos outros casos | `divergente` |
| qualquer | nenhum | `nao_tabulado` |

O relatório da regra **Cofen** não traz «Tipo comissão»: ali não existe linha
Extra, então nunca há par pelo relatório — o código que está com outra pessoa é
sempre `divergente`.

#### Par pelo relatório: ninguém perde o acordo

Decisão do Cleber, 16/11/2026 (migration `20261116234244`). Quando o relatório
já diz quem é o Direto e quem é o Extra, não há o que transferir. A tela mostra
«Entrar como Direto»; ao confirmar, `fn_analitico_tabular_divergente` devolve
`par_formado`:

- o acordo do colega **continua com ele** e vira `extra`, apontando para o
  operador da linha (o `trg_sync_nr_registros` solta o NR);
- o operador da linha ganha um acordo `direto` **com os mesmos dados** (valor,
  vencimento, parcelas, situação), e o gatilho do par liga as duas metades;
- as linhas do operador com esse código viram `tabulado` no Direto novo;
- se o Direto novo não puder nascer, o Extra do colega é desfeito junto
  (`par_recusado`): nada fica pela metade.

Quem confirma é o mesmo de sempre (ver abaixo). Acordo do colega que já tem um
Extra pendurado não entra aqui — trocar o titular tiraria o lugar de um
terceiro —, e segue como `divergente`.

#### Divergente: o acordo muda de dono direto, sem líder

A linha do Analítico prova que o pagamento **já entrou** em nome do operador
dela. Por isso, diferente da planilha (§ 7.3), resolver um `divergente` **não
pede autorização de líder**: `fn_analitico_tabular_divergente` passa o acordo
do outro operador para o operador da linha, numa transação só.

- O acordo **troca de `operador_id`** (e o `setor_id` segue o novo dono). Nada
  vai para a lixeira e nada é redigitado: valor, vencimento, parcelas, estado e
  histórico continuam. O `trg_sync_nr_registros` move a titularidade do NR.
- Muda de dono o acordo **titular** do NR em `nr_registros`. Parcelas antigas
  do mesmo grupo ficam com quem estavam — já contaram no mês delas.
- Se o acordo é o DIRETO de um par, o **EXTRA é re-apontado** para o novo dono.
- As linhas do Analítico do novo dono com esse código viram `tabulado`; as de
  quem perdeu voltam a `nao_tabulado`, para a tela conferir de novo.
- Quem perdeu o acordo recebe um **card no chat**, na conversa direta com o
  novo dono (`chat_mensagens.sistema = 'acordo_vinculo'`, `evento`
  `transferido`; no par, `virou_extra`) — sem chat liberado para um dos dois,
  notificação comum. O líder de cada lado segue recebendo a notificação.
  Registra `acordo_transferido` no log com `origem = analitico_divergente`
  (no par: `acordo_par_pelo_analitico`, `origem = analitico_par_pelo_relatorio`).

**Quem confirma:** o próprio operador da linha (o pagamento é dele), ou quem o
painel deixa **alterar** o acordo que sai — a mesma escada da policy
`acordos_update`. Operador desligado não recebe acordo.

> Até 28/09/2026 isso rodava no navegador e não funcionava: com alcance
> «próprios» a checagem não via o acordo do colega (a linha nunca virava
> Divergente), e o `DELETE` do acordo alheio batia na RLS, afetava zero linhas
> sem erro e deixava o acordo com o dono antigo. Quem era EXTRA do NR via a
> própria linha como Divergente, e confirmar desfaria o par.

#### Depois de tabular: marcar pago e reagendar

O resumo do operador (aba Recebimentos › Meus recebimentos) diz também o que
falta no acordo de cada linha já tabulada (`situacaoAcordos.ts`, 16/11/2026):

| Situação | Quando |
|---|---|
| A tabular | a linha não tem acordo do operador (inclui Divergente e o par) |
| Marcar pago | tabulado, mas nenhum acordo do código está **pago** no mês do recebimento |
| Reagendar | pago, parcelado, não é a última parcela e a próxima não existe (§ reagendamento) |
| Em dia | nada a fazer |

A conta olha **todos os acordos do operador com aquele código**, e não só o
`acordo_id` da linha: o servidor liga a linha ao acordo mais novo, e num
parcelado esse é a próxima parcela, ainda pendente. A chave é a do próprio
acordo — NR quando existe, senão instituição —, então vale igual para Nosso
produto e Cofen; cartão parcelado só reagenda em Nosso produto. Linha Extra
tabulada no Direto do colega fica «em dia»: quem marca pago e reagenda é o dono
do Direto.

### 10.3 Totais

O total do setor depende da flag `alternativo` — ver seção 4.1. A meta usa o
**valor TOTAL**, e o H.O. é a base do cálculo em `[PP]` (seção 1.4).

> **Nota de conciliação conhecida:** o total recebido no analítico `[PP]` bate
> com o total do recebimento diário, mas o ERP **não credita Coren nem
> indireto** no analítico. Ao comparar as duas telas, essa é a diferença
> esperada.

### 10.4 Ajuste de recebimento (recebido por fora)

Aba **Ajuste de recebimento** do Painel Líder, tabela
`analitico_ajustes_manuais`. É recebimento feito fora do ERP e conta como
recebimento em **todo** total — decisão do Cleber, 26/10/2026.

| Alvo (`alvo`) | Conta em |
|---|---|
| `operador` | a pessoa, a equipe dela e o setor |
| `equipe` | a equipe e o setor dela — em ninguém da equipe |
| `setor` | só o setor |

- **Um card por alvo e mês** (índices `ux_ajuste_card_por_{operador,equipe,setor}_mes`).
  O líder digita o total; o gatilho grava cada alteração em
  `analitico_ajustes_eventos` com o `delta`.
- **Dia:** cada alteração entra no dia em que foi lançada, preso ao mês de
  competência. A soma do mês é o valor do card; o «hoje» e o desafio do dia
  levam só o que foi lançado no dia.
- **Leitura única:** `fn_ajustes_recebimento(empresas, ini, fim[, de, ate])`
  (migration `20261026170000`). Invocadora: na tela a RLS recorta; dentro das
  funções do banco enxerga tudo. H.O. só em setor da regra Cofen.
- **Onde entra:** Analítico, Dashboard, Painel Líder (cards, equipes, gráfico,
  inclusive o da regra Cofen, que lê o diário), Painel Diretoria (visão geral,
  cidades, dia, setor, equipe e alternativos, pela view
  `private.mestre_recebimentos_com_ajuste`, forma «AJUSTE MANUAL» na carteira
  do setor), Painel Diretoria Cofen, app, desafios (mensal e do dia), push e TV.
  As funções de **conferência** com o ERP (comparar 58×59, divergências,
  sincronizar) continuam no 59 puro.
- **Não é pagamento:** soma no dinheiro e fica fora da quantidade de pagamentos
  e do ticket médio.

---

## 11. Recebimento diário

Tabela `diario_recebimentos`. Diferente do analítico, **não** há vínculo com
acordos tabulados — é uma lista informativa por operador.

### 11.1 O relatório

Na regra **Cofen** o diário vem do **relatório 945** (Id.Baixa, UF Coren,
Split, Coren, Cofen, Pague Play, Dt.Baixa, Horário, Operador…). Desde
26/10/2026 ele é importado pelo fluxo único (`fn_relatorio_945`, migration
`20261026150000`): a mesma confirmação grava `diario_recebimentos` e o
Relatório de pagamento da diretoria (`pp_relatorio_pagamentos`). Detalhes em
`docs/RELATORIO-PAGUEPLAY-DIRETORIA.md`.

- **Relatório errado é recusado pelo cabeçalho** (`relatorio945/identificar.ts`):
  o 58 no recorte Dia, o 945 no recorte Mês. Até 26/10 o 58 passava no diário
  por ter «Operador» e «Recebido», e sem coluna de data tudo caía no dia da
  importação (R$ 2,07 mi em 06, 08 e 22/10/2026).
- **Chave:** `Id.Baixa`, única por empresa (`idx_diario_id_baixa`). Baixa já
  salva é reconciliada em qualquer dia — valor, data, operador, código, próximo
  contato e tabulação seguem o arquivo mais novo. Antes só o valor era
  corrigido e o operador ficava congelado no primeiro import (R$ 110.959,47
  com operador errado em 01–22/10). Vínculo manual sobrevive enquanto o login
  do arquivo for o mesmo; quem passa a ser dono da linha a vê como nova.
- **Linhas sem Operador** entram com operador vazio (sem vínculo) e somam no
  consolidado do setor. Rodapé é conferido contra a soma das linhas e
  descartado; estorno de cartão (par Estornado/Estorno) vira uma linha líquida.
- **Janela:** o diário guarda do 1º dia do mês anterior em diante, mesmo que o
  arquivo venha desde janeiro.

Na regra **Nosso produto** o diário sai do relatório mensal, na importação do
analítico (`useAnaliticoImport`), com a chave composta
`codigo|acordo|forma|valor|data` quando não há `Id.Baixa`.

### 11.2 Cód.Cliente substituiu o CPF

Mudança de 2026-07-28, **por ordem da diretoria: nenhum CPF de cliente
permanece no projeto.**

- A coluna `CPF` do relatório existe e é **ignorada de propósito**.
- A identificação passou a ser `Cód.Cliente` (coluna F), gravada em
  `diario_recebimentos.cliente_codigo`, **apenas dígitos** — o ERP exporta com
  separador de milhar (o relatório de 28/07 veio com vírgula: `2,651,454`;
  outras exportações usam ponto). `soDigitos()` cobre os dois.
- Migration `20260728b` removeu `diario_recebimentos.cpf` e `profissionais.cpf`,
  e termina com um bloco que **falha alto** (`RAISE EXCEPTION`) se sobrar
  qualquer coluna com `cpf` no schema `public`.
- Relatórios antigos, sem a coluna, continuam importáveis — apenas ficam sem
  código.

> **Por que isso importa além da privacidade:** o `Cód.Cliente` é o **mesmo
> código usado na tabulação dos operadores**. Existe o índice
> `idx_diario_cliente_codigo (empresa_id, cliente_codigo)` pensado para o
> cruzamento entre recebimento diário e acordos tabulados. Há teste garantindo
> que `Cód.Cliente` não seja confundido com `Cód.Acordo` na resolução de
> colunas — se trocassem, esse cruzamento sairia errado **em silêncio**.

### 11.3 Atribuição do dia

O valor é atribuído ao **`dia_referencia`** da linha, e o dia de referência do
lote é a **moda** das datas de pagamento (o dia mais frequente do arquivo). Ou
seja: "recebido no dia" conta pela data do recebimento no relatório, **não** pela
data em que alguém tabulou.

### 11.4 Acordo ignorado

`Próx. Contato ≤ dia de referência` → a linha é considerada **ignorada** e fica
fora dos totais e das listas. A leitura é: se já existe um próximo contato
marcado para antes ou no próprio dia do pagamento, aquele acordo não fechou.

### 11.5 Cobertura: de onde o próximo arquivo começa

Substituiu, em 26/10/2026, a marca «mensal importado hoje» do `localStorage`
(que não sabia da virada do mês: 633 baixas de 30/09 ficaram de fora) e a
trava «ontem e hoje» da diretoria (que na segunda não pedia a sexta).

Cada importação guarda o **corte** do arquivo — a maior `Dt.Baixa` +
`Horário` — e `private.r945_cobertura` guarda o maior corte por dia. Um dia é
**completo** quando o corte passou do fim dele e **consolidado** quando passou
7 dias (baixa retroativa: Data anterior à Dt.Baixa, até 5 dias no medido).

Desde 19/11/2026 (migration `20261119100000`) **não há trava diária**: o 945 do
dia a dia pode ser de qualquer período, e a faixa dos últimos 14 dias mostra o
que já veio completo. A trava é **mensal**: do **2º dia útil (seg–sex, sem
feriado)** do mês em diante, enquanto o mês anterior não estiver validado, o
arquivo precisa começar no dia 1º dele e ir até hoje («Validação de novembro:
exporte o relatório 945 com data inicial 01/11/2026 até hoje»); o banco recusa
de novo na gravação. Um dia está **validado** quando um arquivo que o cobre foi
importado no 2º dia útil do mês seguinte ou depois e tem corte já no mês
seguinte. A regra começa em novembro/2026 (primeira validação em 02/12/2026).
Na faixa, «consolidado» = corte 7+ dias depois do dia **ou** dia validado.
«Limpar dia» e «Limpar mês» num dia do mês anterior devolvem a validação.

Antes disso (26/10–19/11), o arquivo precisava começar no dia mais antigo dos
últimos 35 que não estava consolidado nem coberto por um arquivo hoje — na
prática, toda importação pedia a semana anterior. A faixa também marca, com anel vermelho, dia em
que diário e Relatório de pagamento têm quantidades diferentes.

### 11.6 Visões

`AbaDiario` roteia por cargo: líder+ vê a visão geral com importação; o operador
vê só a própria lista (RLS + visão própria).

A tag **"Tabular Acordo Fechado"** marca acordo pago sem tabulação de "acordo
fechado". Aparece nas **duas** visões — a do líder e a do próprio operador.

---

## 12. Metas, dias úteis e quartis

### 12.1 Dias úteis

`src/lib/diasUteis.ts`. Dia útil = **segunda a sexta**, menos os feriados
cadastrados em `metas_config_mes.feriados`. Feriado que cai em fim de semana
**não** subtrai (já não era dia útil).

Equipes de treinamento têm `inicioISO`: contam só a partir daquela data.

**Dias úteis por setor (21/10/2026).** A configuração do mês é geral, mas o
setor que trabalha diferente pode ter os próprios feriados e o próprio
`contar_dia_atual`, em `metas_config_setor_mes` (migration `20261021140000`).
A linha do setor é a lista INTEIRA, não uma diferença: ligar a exceção na aba
Metas copia a geral, e dali o setor tira ou põe dias. Sem linha, o setor segue
a geral. Os quartis continuam sendo da empresa. Quem conta dia útil escolhe a
régua por `diasUteisDoSetor` (`src/lib/diasUteisDoSetor.ts`), com o setor da
pessoa (ou o da equipe, ou o setor em foco). Ainda NÃO seguem a exceção as
funções do banco que leem `metas_config_mes` direto: os desafios
(`fn_desafio_contexto_equipe`, `fn_desafio_diario`) e o resumo do app
(`fn_app_resumo_visoes`).

### 12.2 Projeção e quartil

```
meta diária    = meta mensal ÷ dias úteis do mês
esperado hoje  = meta diária × dias úteis decorridos
```

Os dias úteis decorridos **incluem o dia atual**, porque o analítico do dia
chega ao longo do dia. Há a flag `contar_dia_atual` em `metas_config_mes`
(migration `20260714a`) para quem quiser o contrário — padrão: não contar.

O **quartil** é a faixa configurada cuja porcentagem mínima a projeção alcança.
Feriados e quartis são configurados por empresa/mês/ano.

### 12.2.1 Painel do Líder — o recorte é um só para as três abas

Desempenho Equipes, Quartis e Gráfico recebem `setorId` e `equipeId` prontos de
`resolverEscopoPainel` (`src/pages/Dashboard/Analitico/escopoDoPainel.ts`).
**`setorId` nulo significa "todos os setores"** e nenhum componente filho
completa esse valor.

Quem enxerga mais de um setor — decidido por
`escopoEfetivo('painel_lider', …)`, o escopo **desta** aba — ganha os seletores
no cabeçalho do painel. Quem não enxerga fica travado no próprio setor e não vê
seletor de setor.

(Até a fase 4 isso saía de `veTodosOsSetores`, que respondia por cinco telas de
uma vez. A função foi aposentada; ver §2.4-c.)

Quatro defeitos que existiam, todos da mesma pergunta respondida em quatro
lugares:

| Onde | O que acontecia |
|---|---|
| `DesempenhoEquipes` | `setorId ?? perfil?.setor_id` — diretoria via um setor só |
| `QuartisOperadores` | "Todos os setores" gravava `''`, e `filtroSetor \|\| setorProprio` voltava ao setor da pessoa |
| `QuartisOperadores` | lista de cargos escrita à mão: gerência com `ver_todos_setores` via tudo sem ganhar seletor |
| `GraficoRecebimento` | sem filtro; e o escopo virava `null` sem setor, caindo na regra própria que divergia do card em R$ 1.933,21 |

Trocar o setor descarta a equipe escolhida: uma equipe de outro setor devolveria
lista vazia, parecendo "não há ninguém" quando o filtro é que era impossível.

### 12.2.2 Card expansível de equipe/setor

Cada card de Desempenho Equipes abre no clique. As contas vivem em
`desempenhoEquipe.ts`, testadas à parte:

- **degraus de quartil** — quanto falta para **cada** faixa acima, não só a
  próxima (`degrausQuartis` em `lib/projecaoMetas.ts`). Quem está no 4º precisa
  ver o 3º, o 2º e o 1º;
- **ritmo** — a diária necessária no que **resta** do mês (sobe quando a equipe
  atrasa, ao contrário da "diária p/ meta", que divide pelo mês inteiro) e onde
  o mês fecha mantendo a média atual;
- **pessoas** — quantas em cada faixa, quem puxa (maior recebimento) e quem
  precisa de ajuda (**menor projeção**, não menor recebimento: quem tem meta
  pequena e recebeu pouco pode estar em dia).

Sem dia útil trabalhado, a estimativa de fechamento é o próprio acumulado — nem
zero, nem extrapolação de um dia que não aconteceu.

### 12.2.1-b Meta direta e indireta `[PP]` (migration `20260818160000`)

Operador com a lógica **Direto/Extra** ativa pode ter duas metas no mês. A opção
fica na linha dele, na aba Metas, e **só aparece para quem tem a lógica** — sem
ela não existe acordo extra para cobrar.

| Frente | Cobrada contra |
|---|---|
| **direta** (a de sempre) | recebimento do analítico |
| **indireta** | acordos `tipo_vinculo = 'extra'` com `status = 'pago'`, no mês de `coalesce(data_pagamento, vencimento)` — com ou sem titular direto vinculado |

O extra existia e não somava em canto nenhum: o operador fecha o acordo em nome
de outra pessoa, o dinheiro entra pelo titular, e o trabalho dele não aparecia
em meta alguma. A meta indireta é o único lugar onde esse valor conta.

**Individual, e só.** Meta e recebimento indiretos **não** entram no acumulado da
equipe nem do setor — somar ali contaria o mesmo dinheiro duas vezes, porque o
extra já entra no recebimento do titular direto, que está na mesma equipe. No
código: a meta indireta só é lida no escopo "eu" de `usePainelMetas`.

**O quartil é do TOTAL:** `(direta + indireta)` contra `(recebido direto +
indireto)`. Cobrar só a metade direta puniria justamente quem foi bem no extra.
Vale na aba Quartis e no dashboard, pela mesma função `combinarMetaDupla` — que
é agnóstica de unidade (o dashboard passa H.O., a aba Quartis passa bruto) e,
com a opção desligada, devolve exatamente o que entrou. É isso que faz as duas
telas rodarem por um caminho só.

Na tela: card **"Suas duas metas"** no dashboard, selo **D+I** na linha da aba
Quartis (onde META e RECEBIMENTO passam a ser o total, igual à % ao lado) e a
quebra das duas frentes dentro da linha expandida.

### 12.2.2-a Aba Quartis: H.O. ou bruto, num alternador `[PP]`

A aba abre **sempre em H.O.** e tem no topo o mesmo alternador do Dashboard.
Trocar a unidade converte a tabela **inteira** — META, RECEBIMENTO, HOJE,
FALTA/SOBRA, a % e tudo o que aparece ao expandir a linha.

Substituiu as duas colunas de recebimento (H.O. e bruto lado a lado). Duas
colunas do mesmo dinheiro obrigavam a ler a linha duas vezes e não resolviam o
resto: as outras colunas continuavam numa unidade só.

> **Abre sempre em H.O., e não lê a preferência salva** — ao contrário do
> Dashboard. Quem abre os Quartis está comparando pessoas contra meta, e a meta
> da PaguePlay é pensada em H.O.; herdar uma escolha feita em outra tela faria
> a aba abrir no número que não é o de referência aqui.

**Cada lado é convertido uma vez só — em lugares diferentes:**

| | Onde vira H.O. |
|---|---|
| **Meta** | na tela — `meta × 24,96%`. Só existe gravada em bruto |
| **Recebido direto** | no banco — o trigger deriva `analitico_recebimentos.total_ho` de `valor_recebido`. A tela lê pronto |
| **Recebido indireto** | na tela — acordos não têm coluna de H.O. |

Como os três saem da mesma constante, a **% em H.O. e a % em bruto batem**, e o
**quartil não muda** ao trocar a unidade. A meta convertida dá valores redondos
(R$ 144.230,77 → R$ 36.000,00), o que confirma que ela é pensada em H.O. e
gravada em bruto.

> **Até 18/08/2026 não era assim.** `total_ho` vinha copiado do relatório do
> ERP, que manda 25,00%, e a % em H.O. aparecia ~0,16 ponto acima da % em bruto
> — as duas abas de recebimento discordavam, e o quartil de quem estava na
> fronteira podia virar ao trocar a unidade. A migration
> `20260818280000_ho_calculado_2496.sql` passou a calcular a coluna e corrigiu
> as 11.112 linhas já gravadas.

Na BookPlay o alternador não aparece: `total_ho` é zero em toda linha do
analítico, e escolher entre um número e zero não é escolha.

### 12.2.2-b Linha expansível do operador (aba Quartis)

Mesmo gesto do card de equipe, um nível abaixo: **clicar na linha de um operador
abre o detalhe dele**. As contas vivem em `detalheOperador.ts`, testadas à parte;
o ritmo vem de `ritmoDoPeriodo` (`lib/projecaoMetas.ts`), a **mesma** função que
o card de equipe usa — foi extraída no mesmo commit justamente para as duas abas
não voltarem a divergir.

| Bloco | O que responde |
|---|---|
| **Quanto falta por faixa** | quanto falta para **cada** quartil, não só para o atual (`degrausQuartis`), medido contra o esperado até hoje — igual à % da linha fechada |
| **Ritmo e fechamento** | onde o mês fecha mantendo a média atual, quanto isso sobra/falta contra a meta, a diária necessária no que **resta**, e os dias úteis do recorte |
| **Números do mês** | % da meta cheia, esperado até hoje, pagamentos, ticket médio, H.O. `[PP]`, posição e participação no grupo exibido |

Duas armadilhas que o bloco evita de propósito:

- **% da meta ≠ % de projeção.** Metade do mês com metade da meta é **100 %** de
  projeção e **50 %** da meta. Os dois números aparecem juntos porque respondem
  perguntas diferentes, e trocá-los já foi motivo de discussão em reunião;
- **posição e participação usam o grupo EM EXIBIÇÃO**, não o setor inteiro do
  banco. Quem filtrou por equipe compara com a equipe — é o que está lendo. Sem
  grupo, os dois vêm vazios em vez de "1º de 1".

Os dias úteis são os da própria linha, já reduzidos por equipe em treinamento:
aberta e fechada, a linha tem de dizer a mesma coisa.

### 12.2.3 Duas divergências corrigidas entre as abas

| Caso | Antes | Agora |
|---|---|---|
| Operador de equipe em **treinamento** | Desempenho reduzia os dias úteis; Quartis usava o mês cheio — o mesmo operador em duas faixas | as duas usam os dias da equipe |
| Usuário **desativado** (`ativo = false`) | aparecia em Quartis, ausente em Acompanhamento | as duas filtram `ativo` **e** `situacao` |

O segundo caso não era hipótese: em agosto/2026 havia 1 pessoa `ativo = false`
com `situacao = 'ativo'` — nenhum dos dois filtros sozinho cobria o outro.

### 12.3 Trava de meta por setor

Migration `20260721a`, tabela `metas_validacoes`. Um setor/mês fica `aberto` ou
`validado`.

- `fn_metas_upsert` respeita a trava: itens de setor já validado são **pulados**
  e voltam na lista `bloqueados`;
- `fn_metas_validar_setor` fecha;
- `fn_metas_reabrir_setor` reabre — **exigindo motivo**, que fica registrado em
  `motivo_reabertura`.

Nunca validado equivale a `aberto`.

### 12.4 Comissão por meta

Migration `20260911190000`, tabelas `comissao_config` e `comissao_faixas`. Desenho em
`docs/superpowers/specs/2026-09-11-comissao-por-meta-design.md`; conta em
`services/comissao/comissao.ts`.

- **Faixas:** 1ª Meta = `metas.meta_valor` do operador; da 2ª em diante,
  `metas.metas_extras` — nas duas empresas. A configuração do mês guarda só o
  percentual de cada posição.
- **Comissão** = valor **realizado** × % da **maior** faixa atingida ÷ 100, em
  centavos (desde 11/09/2026; antes era o valor da meta). Meta de R$ 40.000,00 a
  3,30% com R$ 42.000,00 realizados: R$ 1.386,00. O % só muda quando a próxima meta
  é atingida; as faixas **não somam**. Faixa sem % no mês não paga.
- **Mínimo da faixa** = valor da meta × % — o «a partir de» das faixas em que a
  pessoa não está.
- **Unidade:** PaguePlay em H.O. (meta × 24,96% contra `total_ho`); BookPlay em bruto.
- **Realizado:** o relatório analítico do mês, com o ajuste manual. O painel do
  operador soma as próprias linhas do agregado do Dashboard
  (`fn_analitico_dashboard_mes_json`), a mesma base dos cards de meta. A aba Comissão
  e o RH Gestão leem `fn_analitico_resumo_por_operador`, que devolve **vazio, sem
  erro,** para quem não tem `ver_analitico`, `analitico_sub_analitico` e
  `analitico_sub_ranking` — por isso o painel do operador não usa essa fonte.
- **Configuração:** padrão do setor (`equipe_id` nulo) e exceção por equipe. A
  regra de quando o setor bate a meta mora só na linha do setor.
- **Direta + indireta `[PP]`:** `junto` — 1ª Meta = direta + indireta, e o % vale
  sobre o realizado total; `separado` — as faixas medem a direta, e a indireta soma
  `realizado indireto × % indireta` quando atingida.
- **Onde aparece:** o operador vê a própria no card **Comissão** do Dashboard, ao
  lado do Progresso da meta, com a própria pessoa em tela (`dashboard_comissao`;
  desde 14/09/2026 — antes era um botão no menu lateral); a liderança consulta a
  dos operadores na aba Comissão da tela de Metas. No
  RH Gestão, as linhas de setores do tipo Comissão mostram a comissão do mês de
  apuração, e **Preencher com a comissão** escreve o valor nas linhas ainda
  editáveis — nunca zero, nunca em linha fora da folha.
- **Benefício do setor:** `percentual_especial` (o % especial da faixa) ou
  `multiplicador` (% × fator), na direta e na indireta. Só vale com a
  **confirmação** da liderança (`fn_comissao_confirmar_meta_setor`), feita olhando o
  mesmo acumulado do card de setor (`acumuladoDoSetor`). O banco não recalcula esse
  acumulado.
- **Competência própria:** mês novo nasce vazio. `fn_comissao_importar_mes_anterior`
  copia padrão e exceções como linhas novas, sem a confirmação; depois disso os
  meses não têm vínculo.
- **Trava:** salvar, importar e excluir exceção respeitam `fn_metas_esta_validada`;
  confirmar a meta do setor não — a meta é validada no começo do mês e o setor
  bate a meta no fim dele.
- **Clone:** setor, equipe, meta e configuração do usuário original.
- **Leitura e escrita:** leitura para quem acessa a empresa (a régua de `metas`);
  escrita só pelas quatro RPCs.
- **Permissões:** `metas_comissao_ver`, `metas_comissao_editar`,
  `metas_comissao_confirmar_setor` e `dashboard_comissao`.
- **Nada é congelado:** a comissão de um mês é sempre calculada com a configuração,
  as metas e o recebido daquele mês. Reabrir a validação e mudar a meta muda a
  comissão daquele mês — **enquanto o mês está aberto**. Depois da virada, ver
  §12.5.

### 12.5 Fechamento do mês (01/10/2026)

> «Fechou o mês, tudo fica para o mês passado. Alterar nome, excluir ou criar
> usuário muda desse mês em diante, nada muda no mês passado. A única coisa que
> muda o mês passado é subir relatório com pagamento daquele mês.» — Cleber

À meia-noite do dia 1º (São Paulo) o mês anterior fecha. É conta de calendário
(`fn_mes_fechado` no banco, `mesFechado` em `lib/fechamentoMes.ts`), não flag.

**O que o mês fechado mostra** — sempre o retrato daquele mês (`composicao_mes*`,
gravado todo dia às 23:50 pelo cron `composicao-mes-congelar`):

| | Vem de |
|---|---|
| equipe, setor, liderança, nome de equipe e setor | retrato |
| nome, cargo, situação (férias/desligado) de cada pessoa | retrato (`services/analitico/pessoasDoMes.ts`) |
| chave «setor alternativo» | retrato (`buscarAlternativosDoRetrato`) |
| quem entra no recorte do líder (equipe/setor) | retrato, nas RPCs do analítico (`fn_retrato_pessoas_do_alcance`) |
| foto | a de hoje, se a pessoa existe — é a mesma pessoa |
| alcance de quem olha (que equipes/setores enxerga) | hoje — é permissão |

**O que é só leitura no mês fechado** — ~~acordos (cadeado de sempre)~~ (ver
abaixo, 03/11/2026), metas,
dias úteis/quartis, comissão (config, faixas, exceções, bônus), Pix (registrar,
importar, mudar valor/NR/dono, excluir não desaprovado) e ajuste manual. Trava na
tela (`useFechamentoMes`) **e** no banco (gatilhos `trg_trava_mes_fechado`,
migration `20261001130000`).

Passam: `super_admin` e quem tem `ignorar_fechamento_mes` (nasce desligada). E o
próprio banco sem sessão (cron, service role).

**Continua aberto, de propósito:** importar relatório (Analítico e Diário);
confirmar a meta do setor na comissão; validar/reabrir meta; avaliar, pagar e
corrigir saldo do Pix; excluir Pix desaprovado (expurgo). É o mês passado sendo
fechado, não reescrito.

**Importar relatório de mês fechado** completa o retrato só com quem tem
pagamento naquele mês e não estava na foto (`20261001100000`) — nunca com quem
foi criado depois sem pagamento.

**Excluir usuário** com qualquer histórico em mês fechado (acordo, analítico,
diário, Pix, ajuste, comissão) é recusado no banco (`20261001120000`): a
exclusão apagaria ou desvincularia números já fechados. O caminho é **Desligar**.

#### Auditoria de fechamento — fase 1 (29/10/2026)

**O retrato guarda também a configuração** (`20261029200000`): regra, cidade e
tipo do setor; treinamento da equipe; se o cargo conta no recebimento e se a
pessoa é robô; e, em `composicao_mes_config`, `empresas.config` (H.O.), cargos,
critério do ranking, `pix_automatico_config` e o vínculo carteira → setor/equipe
do 59. A config **nunca** é gravada para mês fechado. Meses fechados antes disso
têm essas colunas nulas («não guardado»): quem lê cai na tabela de hoje.

**Modo TV:** `tv_paineis_mes` guarda cada painel (telas, tema, alvo) e o pacote
de números do último congelamento. O congelamento roda às 23:50 **e** às 23:59.

**Selo do fechamento** (`20261029201000`): dia 1º às 00:02 (antes de arquivar
os desligados), `fechamento_mes` + `fechamento_mes_numeros` gravam recebido,
H.O., pagamentos e meta de cada setor, equipe e operador do mês que fechou. O
selo **nunca** é alterado nem apagado; correção = versão nova, só super admin,
com motivo (`fn_fechamento_mes_selar`), e só se algum número mudou. Setembro e
antes não têm selo.

~~**Excluir equipe** com comissão ou meta de Pix de mês fechado é recusado~~ —
substituído na fase 2a, abaixo. A meta de Pix ganhou a trava de mês fechado que
faltava (`20261029202000`).

#### Auditoria de fechamento — fase 2a (29/10/2026)

**Mês fechado é só do super admin** (`20261029220000`). A permissão «Escrever
em mês fechado» (`ignorar_fechamento_mes`) saiu do catálogo e da trava do banco.
Importação de relatório continua entrando em mês fechado.

**Excluir equipe é permitido e não mexe em mês fechado** (`20261029221000`).
Comissão, meta de Pix, ajuste, vendas, indicações, transferências e comemorações
guardam o `equipe_id` sem FK, como `metas.referencia_id`; o nome do mês vem de
`composicao_mes_equipe`. Só o mês em aberto perde a comissão e a meta de Pix da
equipe (ou do subgrupo) excluída.

#### Acordos saem do cadeado (03/11/2026)

**Acordo é editável em qualquer mês**, fechado ou não: criar com vencimento em
mês passado, editar, mudar status, reagendar, excluir, restaurar da lixeira e
WhatsApp. Acordo é dado manual — não há relatório do outro lado para divergir —,
e o dinheiro do fechamento vem do Analítico e do 59, que seguem travados.
Metas, dias úteis, comissão, Pix e ajuste manual continuam só leitura. A chave é
`ACORDOS_FECHAM_COM_O_MES` em `lib/fechamentoMes.ts`; a tabela `acordos` nunca
teve gatilho de mês fechado no banco, então não há migration.

**Recebido por equipe/setor de mês fechado lê o retrato** (`20261029222000`).
`fn_recebido_por_equipe` e `fn_recebido_por_setor` (desafios, app, avisos, TV,
selo) tiram cargo, equipe, situação, liderança, clones e a chave `alternativo`
de `composicao_mes*` quando o mês fechou e tem retrato. Quem mudou de equipe no
meio do mês conta o mês inteiro na equipe onde terminou (decisão do Cleber); o
fantasma da transferência continua valendo. Mês corrente: igual ao de antes, com
prova na própria migration.

#### Fechamento de outubro (31/10/2026)

**O retrato guarda também** (`20261031200000`) o subgrupo de cada pessoa
(`composicao_mes.subgrupo_id`) e, em `composicao_mes_config`, os subgrupos da
empresa, a remuneração do RH por setor (`rh_config_setores`), a lógica
Direto/Extra (`direto_extra_config`) e o bônus de Pix cujo período toca o mês.
Meses fechados antes disso: nulo / lista vazia («não guardado»).

**O selo se refaz nos dias 1 a 5, às 00:02.** O do dia 1º é a prova da estrutura
na virada; o relatório do último dia chega depois (em setembro, R$ 226 mil
importados ao longo de 01/10). Dos dias 2 a 5 só nasce versão nova se algum
número mudou, com o motivo «relatório importado depois da virada».

**Travas de mês fechado que faltavam** (`20261031210000`): origens fora do
acumulado (`analitico_exclusoes_setor`), meta de contribuição do Receptivo e
bônus de Pix (pelo mês do início).

**Decisão do Cleber (31/10/2026):** quem abre um mês fechado vê o setor e a
equipe onde estava NAQUELE mês, com os números de lá, mesmo que hoje esteja em
outro lugar.

#### Mês fechado lê o mês (31/10/2026)

| O quê | Mês fechado lê | Onde |
|---|---|---|
| meu setor e minhas equipes (o LUGAR) | retrato | banco: `fn_setores_do_operador_no_mes`, `fn_equipes_de_alcance_no_mes` nas RPCs do mês (`20261031220000`); tela: `useLugarNoMes` (RPC `fn_meu_lugar_no_mes`) |
| o NÍVEL (equipe / setor / empresa) | hoje | é permissão |
| treinamento da equipe | retrato | `buscarTreinamentoDasEquipes` (Quartis, Desempenho, Ranking, Meta diária, RH, Fechamento, Diretoria, Painel de Metas) |
| subgrupo da pessoa e lista de subgrupos | retrato | comissão (`comPessoasDosSubgrupos`) e ranking |
| config do Pix (percentual, dobra) | retrato | conta do Pix e o relatório de fechamento; o editor continua sobre a de hoje |
| critério do ranking | retrato | `buscarRankingConfig(…, mes)` |
| premiação × comissão do RH | retrato | `vinculosDoMes` em Premiações e Comissões |
| H.O. configurado | retrato | `useHoPercentualDoMes` (Diretoria, Dashboard, Painel de Metas) |
| Direto/Extra | retrato | `useDiretoExtraConfig(mes)` no Dashboard |
| regra Cofen do setor | retrato | `useRegraDoSetorNoMes` na comissão pessoal |
| carteira do 59, setor, regra e cidade | retrato | Painel Diretoria: `fn_setores_do_mes`, `fn_mestre_grupos_do_mes`, `fn_mestre_equipes_do_mes` (`20261031230000`, `20261031230100`) |
| nome do setor no relatório de fechamento | retrato | `fechamento.service` |

Mês aberto, ou mês fechado antes de outubro/2026 (sem esses dados guardados):
a tabela de hoje, como sempre.

**Selo na tela:** Fechamento › **Selo do mês** (chave `fechamento_sub_selo`,
nasce igual a `ver_fechamento` — `20261031230200`). Mostra versões, motivo e os
números por setor, equipe e pessoa no alcance da aba; o super admin sela de
novo com motivo.

**Excluir usuário** passa a contar também saldo e pagamento de premiação do Pix
de mês fechado (`20261031230300`).

**Campanha Fácil na virada — pendente de decisão.** A proposta de 25/10
(encerrar tudo do mês anterior à 00:00 do dia 1º) contradiz a regra de 20/10
(«a completa só vai para o histórico quando o líder finaliza»).

---

## 13. Módulos auxiliares

### 13.1 Ouvidoria `[PP]` — REMOVIDA

A aba saiu do produto em 05/09/2026. O código está em `arquivo-morto/ouvidoria/`,
com o inventário do que saiu, do que ficou de propósito (rótulos de log e de uso
de tela) e da migration pendente que aposenta as quatro chaves de permissão.

**O CARGO `ouvidoria` continua existindo** — ver §2. Só a aba foi removida.

### 13.2 Pix Automático `[BP]`

Registro de acordos fechados no Pix automático para acompanhamento de comissão,
**sem** vínculo com a tabela `acordos`.

1. O operador registra NR + valor → a linha nasce `pendente`;
2. líder+ **aprova** (o que congela o percentual do setor em `pct_comissao`) ou
   **desaprova**;
3. desaprovado não conta em nenhum total, e o dono pode excluir.

Comissão = `valor × pct ÷ 100`. Percentual por setor em
`pix_automatico_config`, padrão **0,25** (isto é, 0,25 %).

**Acordo "feito"** = `pendente` + `aprovado` (`ehAcordoFeito`). Desaprovado
ficou de fora de propósito: se contasse, registrar lixo aproximaria da meta. A
mesma definição vale para o contador da dobra, para o ranking e para o
realizado da meta do setor — três números que a operação compara entre si.

#### Aprovado ≠ pago

São dois estados distintos e a tela mostra os dois: `status = 'aprovado'` é a
comissão reconhecida; `pago` é a que já saiu. **A pagar** = aprovado e ainda
não pago — `pendente` não entra, porque fila de avaliação não é dívida
(`totalPagoPix`).

#### Comissão dobrada — DOIS requisitos

Batidos os dois, o operador recebe **de novo** o que já fez de comissão (fez
R$ 100,00, leva R$ 200,00). Em `calcularDobraComissao`:

| # | Requisito | Base de contagem |
|---|---|---|
| 1 | **18 acordos** Pix no mês (`PIX_META_ACORDOS_DOBRA`) | acordos **feitos** (pendente + aprovado) |
| 2 | **meta de recebimento** do mês batida | recebido no mês, pelo analítico |

Dois detalhes que não podem ser "simplificados":

- as réguas são **diferentes de propósito**. A dobra incide sobre a comissão
  **aprovada** (é a que existe de fato), mas o contador de acordos usa os
  **feitos** — a quantidade é trabalho do operador, e ele não controla quando o
  líder avalia. Com uma régua só, quem fechou 18 veria "12/18" porque a fila de
  aprovação atrasou;
- **sem meta definida no mês, não dobra.** O requisito 2 fica em aberto
  (`metaDefinida: false`). Prometer dobra sem ter contra o que comparar era o
  defeito da versão anterior, que tratava os 18 acordos como a regra inteira.

O selo no ranking do setor diz **REQUISITO**, não "dobrou": aquela tela conhece
os 18 acordos, mas não a meta de recebimento de cada um (`requisitoAcordosOk`).

#### Desaprovado tem prazo — e devolve o NR

Migration `20260809a`:

1. desaprovar **notifica o operador** (trigger `fn_pix_notifica_desaprovacao`),
   dizendo o prazo. Só na transição de status — sem o `IS DISTINCT FROM`,
   qualquer update posterior renotificaria o mesmo fato;
2. o desaprovado vive **2 dias úteis** a partir de `avaliado_em` e depois é
   excluído por `fn_pix_expurga_desaprovados`. **Não há job agendado**: a função
   é chamada ao abrir a aba (`expurgarDesaprovadosVencidos`). Linha sem
   `avaliado_em` nunca é tocada — sem data não há de quando contar;
3. excluir um desaprovado (pelo operador, pelo líder ou pelo expurgo) **libera o
   NR**. Antes, `fn_pix_nr_apos_delete` só apagava o registro `pendente`; o
   `recusado` ficava e travava o NR para sempre. A recusa é do acordo *daquela
   pessoa*, não do NR. `validado` continua para sempre — esse virou dinheiro.

> O prazo conta **só sábado e domingo** como não-úteis; feriado não entra, no
> banco nem no front. É deliberado: a tabela de feriados é por tenant e por mês
> (`metas_config_mes`) e não estaria disponível para a função do banco. Errar um
> feriado adia a exclusão em um dia; **discordar do banco** mostraria ao operador
> um prazo diferente do que vai acontecer.

#### Metas de Pix por equipe

A meta do **setor é a soma** das metas das equipes, nunca um valor digitado à
parte (`calcularMetaPixPorEquipe`) — com dois lugares para a mesma verdade, um
fica velho na primeira alteração. Acordo de operador sem equipe conhecida entra
no total do setor e em nenhuma equipe.

O painel de meta do Pix **não toca no recebimento**: o valor do Pix já entra no
recebimento pelo analítico, e somar aqui contaria o mesmo dinheiro duas vezes.

### 13.3 Campanha Fácil `[BP]`

Transforma exportações do sistema (mailing CSV/TXT, relatórios 245 ou 247 em
Excel) em campanhas de cobrança: aplica descontos, substitui variáveis da
mensagem, distribui responsáveis em **rodízio** e exporta um Excel pronto.

**Tudo é do setor (16/10/2026).** A lista de mensagens, as mensagens padrão
excluídas e as configurações de desconto são de cada **setor**, não da empresa.
O líder vê e mexe só no dele; quem tem `campanha_escopo_todos_setores`
(gerência para cima) escolhe o setor no topo da aba, e o setor vale para a aba
toda. O nome da configuração de desconto é único no setor. O que existia antes
foi para o setor de quem criou. As favoritas continuam de cada pessoa. Quem
garante é o banco (`fn_cf_alcanca_setor`, migration `20261016210000`).

**Quem encaminha (29/09/2026).** Não se digita mais nome: o líder marca os
operadores do **próprio setor** (clones do setor alternativo entram; gerência
para cima escolhe o setor). Todos nascem marcados. O rodízio corre por **id**,
então homônimos continuam sendo duas pessoas.

**Liberar.** Grava a parte de cada operador em `campanha_facil_envios` (as
linhas prontas, não o arquivo) e cria uma notificação com
`rota = /campanha-facil/envio/<id>`. O operador **não tem aba**: o clique na
notificação monta e baixa a planilha. Vale **até o mês virar** (horário de
Brasília, `20261015200000` — eram 2 dias) — a policy esconde o vencido e um
pg_cron encerra de hora em hora. Liberar só aceita o setor alcançado e quem é
do setor da campanha (do setor, clone numa equipe dele ou líder de equipe dele).

**Histórico.** O líder vê as campanhas dele e, num cartão à parte, as dos
outros líderes do setor — essas só para acompanhar (andamento, votos e
mensagem). Repassar, desativar, editar, relançar e excluir continuam só de quem
lançou. Os dados dos clientes (contatos) não abrem para os outros líderes.

**Repasse.** Se alguém faltou, o líder marca quem faltou e quem recebe: um
recebedor leva tudo, vários dividem em rodízio. «Encaminhada por» vira o nome
de quem recebeu; o envio de quem faltou é apagado e o download dele para de
funcionar. Migration `20260929100000`.

### 13.4 Pet — REMOVIDO

Desligado em 09/08/2026, arquivado em 05/09/2026. O código está em
`arquivo-morto/pet/`, com o inventário do que saiu e do que continua no banco.

### 13.4-b Comemoração de meta

Líder+ monta e dispara (agora ou agendada); o card explode na tela de quem está
no escopo. **Quem monta escolhe o alvo, e o alvo decide a plateia:**

| Alvo | Plateia padrão | "Exibir apenas para a equipe" |
|---|---|---|
| Pessoas | o setor de cada homenageado | a equipe de cada homenageado |
| Equipe | o setor da equipe | só aquela equipe |
| Setor | **a empresa inteira** | não se aplica |

Meta de setor é a única que interrompe quem nem sabe da meta — daí o aviso em
destaque na montagem e o volume **travado em 25%**, sem edição.

**Volume.** Nasce em 25%; acima de 60% a tela avisa que pode atrapalhar quem
está em ligação. As três regras vivem em `pages/Comemoracoes/volume.ts`, e não
no JSX, porque a tela, o botão "Testar" e o INSERT precisam concordar sobre o
mesmo número.

**Clone (migration `20260810a`).** Operador clonado trabalha em dois times. Até
esta migration o banco unia os setores sozinho e a festa caía nos dois, sempre.
Agora, ao clicar em "Comemorar agora"/"Agendar", quem montou responde em qual
setor cada clone deve ser comemorado — "todos os setores" continua disponível, e
é o comportamento antigo, agora deliberado. A resposta vai em
`comemoracao_homenageados.setores_escolhidos`; quem preenche `setores_alvo` e
`equipes_alvo` a partir dela continua sendo o trigger.

> O recorte por equipe é filtro de **exibição** (`pages/Comemoracoes/escopo.ts`),
> não de segurança — igual ao de setor. Quem está no setor mas em outra equipe
> ainda LÊ a linha pela RLS e não vê o card.

**Plateia conta clone (migration `20261130150000`, 30/11/2026).** "O setor" da
plateia é **cadastro + clones**: quem é clone numa equipe de um setor vê as
festas desse setor. Vale para a policy `comemoracoes_select`
(`fn_meus_setores_plateia`), para o overlay (`escopo.ts`, `setoresClone`) e para
o "Aparece para cerca de N pessoas" do estúdio (`contarPlateia`). Antes disso o
setor alternativo (Marília Digital: 1 pessoa de cadastro, 26 clones) recebia a
festa e ela chegava só ao líder. O estúdio mostra o setor ao lado de cada equipe
e marca o alternativo com «(clones)»: há equipes de mesmo nome em setores
diferentes (ex.: «BRUNNO PICCOLO» no Play 5 e no Play Mix Marília).

### 13.5 Impersonação

Exclusiva de `super_admin`. A sessão do admin é salva no `localStorage`, um
token do usuário-alvo é pedido a `/api/impersonar-usuario` (que **revalida
super_admin no servidor**) e a sessão do navegador é trocada via `verifyOtp`.
Sair restaura a sessão salva.

A sessão do admin persiste em `localStorage` para sobreviver a reloads — é o que
mantém a faixa "Você está como X" e o botão Sair funcionando. Ver também
seção 1.1: a impersonação atravessa tenant de propósito.

### 13.6 Notificações e tags

- **Notificações** (`notificacoes.service.ts`) — em tempo real, disparadas pelos
  eventos de vínculo, transferência e importação.
- **Tags** (`tags.service.ts`) — por empresa, aplicáveis aos acordos.

### 13.7 Retenção da trilha de auditoria

**730 dias (2 anos), faixa única para toda a trilha.** Decidido em 17/08/2026.

| Onde o número vive | O quê |
|---|---|
| `RETENCAO_LOGS_DIAS` (`lib/logs-catalogo.ts`) | padrão do diálogo de expurgo |
| `fn_logs_expurgar(p_dias default 730)` | expurgo manual, piso de 30 dias, exige super_admin e confirmação digitada |
| `fn_logs_retencao_aplicar(730)` + cron `logs-retencao-730d` | aplica sozinho, mensal, dia 1 às 03:40 UTC |

`src/lib/__tests__/logs-retencao.test.ts` quebra se os três divergirem —
divergência aqui não dá erro, dá apagamento com o prazo errado, em silêncio.

**Por que 2 anos:**

- o piso legal é 6 meses (Marco Civil, Art. 15, registros de acesso);
- 2 anos é a janela para ajuizar ação trabalhista após a rescisão, e os logs são
  o que responde *"esse operador tabulou esse acordo?"* numa disputa de comissão;
- minimização (LGPD, Art. 6º III): 97% das linhas da categoria `acordo` carregam
  rótulo identificável de profissional do COREN/COFEN. `fn_log_mascarar` protege
  CPF, telefone e token, mas **não** mascara nome de cliente nem NR.

> **O log não é o registro.** O acordo continua em `acordos`, que não é
> expurgado. A trilha responde "quem mexeu e quando", e essa pergunta envelhece
> mais rápido que "o que foi contratado" — que é o que o prazo de 5 anos do
> Código Civil (Art. 206, §5º, I) protege.

**O que se perde, e foi aceito:** eventos de `seguranca` (impersonação, senha,
permissão, cargo) com mais de 2 anos também saem. A recomendação técnica era
5 anos para essa categoria; optou-se pela simplicidade de um número só. Para
mudar, acrescente recorte por categoria em `fn_logs_retencao_aplicar` — não mexa
no prazo geral.

**Duas coisas a saber sobre o trabalho automático:**

1. Ele tem piso próprio de **365 dias**, mais conservador que os 30 do botão. O
   botão tem um humano que digitou "EXPURGAR"; o cron roda todo mês sem ninguém
   olhando.
2. Ele **registra a execução mesmo quando não apaga nada**. Nos primeiros dois
   anos essa linha de zero remoções vai ser a única coisa que ele produz — e é
   ela que prova que está vivo. Trabalho destrutivo silencioso é indistinguível
   de trabalho que parou de rodar. **Primeira remoção real esperada em
   abril/2028**, porque a trilha começa em 01/04/2026.

### 13.8 Monitoramento de uso

Aba interna de **Configurações → Logs**, ao lado da trilha. Responde uma pergunta
diferente: a trilha diz **o que mudou**, o monitoramento diz **quem está usando**.

`logs_sistema` registra quem **escreve**. Um líder que abre o Painel Líder, olha
os cards e fecha não deixava linha nenhuma — a coluna `rota` existia e estava
preenchida em 7,1% das linhas, sempre com o valor `/`. Daí a tabela nova
(migration `20260817180000`).

| Decisão | Por quê |
|---|---|
| Tabela **separada** (`uso_telas`) | a trilha roda a 500–750 linhas/dia; navegação são milhares. Misturar é o que produziu as 11.297 linhas de ruído expurgadas em `20260817120000` |
| **Agregado diário**, não evento por clique | uma linha por `(empresa, usuário, dia, tela)`. Teto real ~540 linhas/dia |
| Retenção de **180 dias** (contra 730 da trilha) | uso responde "como estão trabalhando agora"; retrato de dois anos não descreve mais nem as telas nem as pessoas |
| Tempo só com a aba **em foco** | sem isso, quem deixa a planilha aberta o dia todo lidera qualquer ranking sem ter usado nada |
| **Cargo gravado na linha** | promover alguém não pode reescrever meses de "uso de operador" como "uso de líder" |

**Sub-aba conta como tela.** "Desempenho Equipes" é aba dentro do Painel Líder e
a URL não muda ao trocar — sem esse nível, a pergunta que originou o painel
ficaria sem resposta. O identificador fica `lider:desempenho`
(`src/lib/telas-catalogo.ts`).

**Medição exata do tempo (29/09/2026).** «Contabilize exatamente o que a pessoa
está fazendo durante todo o tempo.» O que mudou:

| Regra | Como fica |
|---|---|
| **Abas dentro de abas** | cada nível entra no identificador, separado por `/`: `analitico:analitico/dia/ranking`, `diretoria:mestre/vinculos`, `admin/configuracoes:logs/uso/pessoas`. Instrumentadas: Analítico (aba, recorte, abas do líder/operador, Desafios), Painel Diretoria (e Relatório 59), Usuários (e Metas), Configurações (Permissões, Direto e Extra, Logs e o Monitoramento), Acordos (Todos, Verificar, Pagos, Não pagos, Pix), Fechamento, Controle de Números, Meus Chips, RH Gestão. O rótulo é montado por partes (`ROTULO_SEGMENTO`) |
| **Parado não é uso** | 5 minutos sem mouse, teclado, toque ou roda param o relógio, **no passado**: no último gesto + 60 s (o tempo de ler a tela). O próximo gesto volta a contar. Rolagem sozinha (`scroll`) não é gesto — o chat rola sem ninguém |
| **Janela sem foco não conta** | outra janela por cima, na mesma tela, para o relógio; a batida de 3 min não o religa |
| **Gavetas do topo contam à parte** | Desempenho do Dia, Desafio e o editor do menu têm tela própria (`gaveta/…`) enquanto abertos, e o tempo não soma na tela de baixo |
| **Chat conta pela interação** | a janela aberta num canto não conta; conta do clique/foco dentro dela até o primeiro clique fora (`chat:lista`, `chat:conversa`, `chat:monitor`) |
| **TV não é pessoa** | o palco `/tv/:slug` fica fora da medição; a mesa de corte (`/modo-tv`) segue medida |
| **Endereço quebrado não vira tela** | segmento fora de `[a-z0-9_-]` descarta a rota (o banco tinha as «telas» `,` e `]`) |

Os nomes antigos de Logs (`admin/configuracoes:logs` e `:uso`) ficam no histórico,
com rótulo. O painel agrupa **Telas mais usadas** pela tela do menu, com as abas
embaixo; pessoas não somam entre abas (a mesma pessoa em três abas contaria três
vezes), então o grupo mostra «ao menos N».

**Escrita só por `fn_uso_registrar`.** `uso_telas` não tem policy de
INSERT/UPDATE, e a RPC resolve a identidade por `auth.uid()` — nunca por
parâmetro. Um painel de uso que aceitasse números vindos do cliente não mediria
nada. A RPC também limita o nome da tela a 120 caracteres e cada envio a 3.600
segundos, porque relógio errado, máquina hibernada ou payload adulterado
mandariam horas numa tacada.

**Leitura travada em super_admin e administrador** — a mesma trava de `ver_logs`.
As quatro funções de agregação são `SECURITY INVOKER` de propósito: `DEFINER` ali
seria um contorno da policy para qualquer um com EXECUTE.

### «Consta 1 login» não era erro de contagem — era a pergunta errada

Relato de 24/08/2026: *«tem gente usando todo dia mas consta 1 login»*.

`logs_sistema.acao = 'login'` só é gravado dentro de `signIn()`, quando alguém
**digita a senha**. A sessão do Supabase se renova por refresh token e sobrevive
a fechar o navegador — quem trabalha todo dia na mesma máquina digita a senha uma
vez por mês. O inverso também acontece: rede que expira sessão produz três
«logins» no mesmo dia. Aquele número mede política de token, nunca presença.

`uso_sessoes` (migration `20260824180000`) registra o que faltava: **abertura do
sistema**, chamada uma vez por carga em `RastreioUsoProvider`, valendo igual para
senha digitada e para sessão restaurada. A chave primária
`(empresa_id, usuario_id, dia)` faz a deduplicação sem consulta prévia.

| Número | Pergunta que responde |
|---|---|
| Entradas no sistema (`uso_sessoes.entradas`) | quantas vezes abriu |
| Logins com senha (`logs_sistema`) | quantas vezes digitou a credencial — sinal de troca de máquina, sessão caída, conta compartilhada |
| Dias com acesso (união de `uso_telas` e `uso_sessoes`) | em quantos dias apareceu — **o único que vira percentual de uso** |

O percentual continua contando DIAS, jamais entradas: quem abre o sistema seis
vezes num dia não é mais assíduo que quem abre uma. O que mudou foi a fonte dos
dias — `uso_telas` sozinha tem piso de 2 segundos por tela e ignora rota fora do
catálogo, então quem abria, olhava e saía não constava naquele dia. Pela mesma
razão `fn_uso_sem_acesso` passou a olhar as duas tabelas: alguém que entra todo
dia aparecer em «nunca acessou» é o falso positivo mais caro da tela, que existe
para virar cobrança.

O histórico foi semeado das duas fontes disponíveis (dias com uso de tela, mais
os logins reais dos últimos 180 dias). `entradas` antes de 24/08/2026 é portanto
um **piso**, não uma contagem exata; a partir dali é exata.

**O achado acionável é quem NÃO usa.** `fn_uso_adocao_tela` parte de `perfis` e
traz o uso por `LEFT JOIN`, porque quem nunca abriu a tela não tem linha em
`uso_telas`. O líder que não olha o Desempenho Equipes é o resultado que muda uma
conversa; o ranking de quem olha, não.

> **A medição começa quando sobe.** Não há histórico de navegação para recuperar
> — a tabela nasce vazia e o painel diz isso em vez de mostrar zeros como se
> fossem dado.

**Lista de pessoas.** Ordenada por tempo, do maior para o menor, com as duas
operações juntas para quem pode ver as duas (`fn_uso_por_pessoa` aceita
`p_empresa_id` nulo = todas as que a RLS permitir — o parâmetro amplia o pedido,
nunca o direito). Mostra 10 e o resto vem em "ver mais"; a busca por nome filtra
em memória, ignorando acento, porque a agregação já chega inteira e uma consulta
por tecla digitada seria desperdício. Clicar numa pessoa abre o detalhe: tempo,
aberturas, dias, série diária e a tabela de telas
(`fn_uso_detalhe_pessoa`, `fn_uso_detalhe_pessoa_dias`).

**Empresa nula vale para as QUATRO leituras** (migration `20260818140000`). A
`20260817200000` ensinou isso só a `fn_uso_por_pessoa`; as outras três seguiram
com `where empresa_id = p_empresa_id`, e em SQL `x = NULL` não é falso — é NULL,
que o `WHERE` descarta. Como o painel abre com **"Todas as empresas"**, a lista
de pessoas vinha cheia e três blocos vinham **vazios**: "Telas mais usadas",
"Atividade por dia" e "Adoção de uma tela". Escolher uma empresa na mão fazia os
três voltarem, o que disfarçou o defeito de "card quebrado".

> Regra que fica: leitura nova de `uso_telas` nasce com
> `(p_empresa_id is null or … = p_empresa_id)`. `SECURITY INVOKER` continua
> sendo o gate — o parâmetro amplia o pedido, nunca o direito.

**Telas sem uso.** O card "Telas mais usadas" diz onde o tempo vai; o vizinho diz
o oposto, e é a metade acionável — tela que ninguém abre em 30 dias ou não serve,
ou ninguém sabe que existe. Sai do **catálogo** (`TELA_LABEL`), não do banco,
pelo mesmo motivo da adoção: tela sem uso não tem linha em `uso_telas`. Uma tela
conta como usada quando qualquer aba dela foi aberta. Módulos exclusivos de uma
operação (Campanha Fácil, Dashboard – ADM, Fechamento, Controle de Números e Meus
Chips `[BP]`; Solicitar Atendimento `[PP]`; Vendas e as telas do Comercial) e
removidos (Ouvidoria, a aba Acompanhamento do Líder) ficam fora — na outra empresa
não é abandono, é módulo que o tenant não tem.

**Adoção conta a tela com as abas de dentro** (`20260929170518`). Com a aba no
identificador ninguém mais grava `analitico` puro; a comparação por igualdade
responderia «ninguém abriu». `analitico` vale por `analitico` e `analitico:*`;
`lider:desempenho` vale por `lider:desempenho/*`. `acordos/novo` não conta como
`acordos` — é outra tela do menu.

**Adoção.** O seletor oferece as telas de gestão fixas **mais** as que tiveram
uso no período: sem isso, perguntar pela adoção de uma tela fora da lista era
impossível e a lista envelhecia a cada módulo novo. O resumo (adoção %, média de
aberturas e de tempo) conta só **quem abriu** — diluir pelos que nunca entraram
responde outra pergunta e sempre dá um número menor e inútil. Com as duas
operações juntas, a tabela mostra a empresa de cada pessoa: "líder que não abriu"
não dá para cobrar sem saber de quem cobrar.

### 13.9 Agrupamento de eventos na trilha

Eventos que foram **uma ação** aparecem num card só, que abre. Acrescentar uma
parcela ao mesmo NR, por exemplo, produz três linhas — cria o acordo novo, move
a titularidade do NR e atualiza a contagem de parcelas do antigo — e elas pareciam
log duplicado.

Dois níveis, e a diferença entre eles é dita na tela:

| Regra | Natureza | O card diz |
|---|---|---|
| `criado_em` idêntico + mesmo autor | **exata** — `criado_em` tem default `now()`, o carimbo da **transação** no PostgreSQL | "na mesma operação" |
| Mesmo autor + mesmo NR em até 15 s | **aproximação** — o caso acima são duas transações a 79 ms | "em sequência" |

Em 17/08/2026 a regra exata cobria 2.943 das 5.357 linhas da semana, incluindo
uma importação de 428 linhas que virou um card.

**Nada é escondido.** O card guarda todos os eventos e cada um continua levando
ao detalhe completo. Auditoria que perde granularidade para ficar bonita deixa de
ser auditoria — o que se ganha aqui é apenas onde o olho pousa. E só agrupa
eventos **vizinhos** na lista: reordenar para juntar quebraria a leitura
cronológica.

**Autores diferentes nunca agrupam**, nem na mesma transação: duas pessoas
mexendo no mesmo NR no mesmo instante é exatamente o que um auditor precisa ver
separado.

#### Rótulos consertados

Duas falhas produziam texto ruim em ~872 linhas:

- `trg_log_nr_registros` passava `'a titularidade de NR'` como nome do alvo, e a
  coluna de rótulo `nr_value` já recebia o prefixo `NR ` — daí *"a titularidade
  de NR NR 12983305"*;
- `fn_log_rotulo_campo` não conhecia `acordo_id` e imprimia o nome da coluna do
  banco: *"…: acordo id"*.

A migration `20260817200000` corrige a origem. As linhas já gravadas ficam como
estão — a trilha é somente-acréscimo, e não se reescreve histórico por causa de
rótulo. Quem conserta o passado é a leitura: `normalizarDescricao`
(`src/lib/logs-catalogo.ts`), aplicada na linha do tempo, na tabela, no detalhe e
no CSV. Ela é deliberadamente conservadora — um cliente chamado "NR NR SERVICOS
LTDA" passa intacto.

### 13.10 Versão para celular (PWA)

Spec: `docs/superpowers/specs/2026-09-30-mobile-pwa-push-design.md`.

- **O que é.** O mesmo site, instalável pelo navegador (manifest + service
  worker em `public/`). Um ícone só para as duas empresas
  (`docs/mobile/gerar-icone.py`). O service worker **não tem cache**: só recebe
  aviso e abre a tela no toque — o deploy novo chega como sempre.
- **Quem cai na tela mínima (`/#/m`).** No celular (toque + largura ≤ 768 px),
  quem conta no recebimento (`PERFIS_QUE_CONTAM_NO_RECEBIMENTO`: operador e
  elite), na cobrança. O redirecionamento mora no `PainelDeEntrada` (`App.tsx`),
  por onde passam o login e quem abre `/`. «Versão completa» fica gravado no
  aparelho (`localStorage['mobile:versao']`); o ícone de celular no cabeçalho
  do site desfaz. Ver `src/lib/mobile/preferencia.ts`.
- **Super admin (teste).** Não é redirecionado; vê o ícone de celular no
  cabeçalho em qualquer aparelho. Na `/#/m`, escolhe antes um operador e entra
  como ele pela impersonação (`iniciarImpersonacao`, com auditoria) — a tela é
  da própria pessoa logada, e mostrá-la com a sessão do admin daria comissão e
  ranking errados. Durante a impersonação, «Sair» vira «Voltar à minha conta».
  Ver `src/pages/Mobile/EscolherOperador.tsx`.
- **Aviso de pagamento (Etapa 2).** «Ativar» pede a permissão só no toque e
  grava o aparelho em `push_inscricoes` por `fn_push_inscrever` (um endpoint =
  um aparelho; outra pessoa ativando no mesmo celular vira dona da linha). RLS:
  cada um só vê e apaga os próprios. Sair da conta apaga o aparelho
  (`esquecerAparelhoAoSair`, em `useAuth.signOut`). Durante a impersonação o
  card não aparece. Sem `VITE_VAPID_PUBLIC_KEY` nada disso aparece.
- **Aviso automático (Etapa 3).** Gatilho por comando em
  `analitico_recebimentos` grava em `push_fila` só linha nova, com operador,
  com aparelho inscrito e `data_pagamento` nos últimos `janela_dias` (3). A
  fila é única na chave natural e sobrevive ao «Limpar dados»: reimportar não
  avisa de novo. `pg_cron` (`push-disparar`, a cada minuto) chama a Edge
  Function `enviar-push` só com pendente; ela manda até `corte` (3) avisos por
  pessoa, acima disso um resumo, e «🎯 Você bateu a Nª meta!» (sem valor de
  comissão) quando o lote cruza uma faixa — soma do mês + ajustes, H.O. na
  PaguePlay. Aviso com mais de 6 h não sai. Desligar:
  `UPDATE public.push_config SET ativo = false;`. Migration 20260930124757.
- **Números.** Nenhuma conta própria. Recebido, meta e faixas vêm de
  `usePainelMetas` (escopo «eu», H.O. na PaguePlay); a comissão de
  `useMinhaComissao`, com a mesma regra de exibição do Dashboard
  (`temCardComissao`); o ranking das mesmas buscas da aba Analítico
  (`posicaoNoRanking`), só com `analitico_sub_ranking`.
- **Pagamentos.** Valor **bruto** (o que o cliente pagou), cliente como
  «primeiro nome + inicial do último» e forma por `formaDoPagamento`
  (`src/lib/mobile/formato.ts`). Sem `forma_detalhe` (PaguePlay) fica o
  consolidado «Pix/Boleto». O «novo» é do aparelho
  (`localStorage['mobile:visto-ate']`), não a coluna `visto`: a tela do celular
  não apaga a etiqueta «novo» da aba Analítico.

---

## 14. Mapa: onde cada regra vive

| Regra | Arquivo |
|---|---|
| Slug do tenant, branding, impersonação cruzando tenant | `src/lib/tenant.ts` |
| Diferenças de comportamento PP × BP | `src/lib/tenant-config.ts` |
| Perfis, níveis, percentuais PP, formatadores | `src/lib/index.ts` |
| Isolamento de login por tenant | `src/hooks/useAuth.tsx` |
| Resolução de permissões | `src/hooks/useCargoPermissoes.ts` |
| Catálogo de permissões | `src/pages/AdminCargos.tsx` |
| Gate de rotas | `src/components/ProtectedRoute.tsx`, `src/App.tsx` |
| Fluxo de conflito de tabulação | `src/pages/AcordoForm/index.tsx`, `src/components/AcordoNovoInline/index.tsx` |
| Titularidade de NR/Código | `src/services/nr_registros.service.ts` |
| Trava do NR no banco (recusa + par do vínculo) | `supabase/migrations/20260809d_nr_trava_no_banco.sql` |
| Direto/Extra (config e resolução) | `src/services/direto_extra.service.ts` |
| Quebra do par ao excluir | `src/services/tratarExclusaoVinculo.ts` |
| Desligamento e transferência | `src/services/desligamento.service.ts`, `src/services/situacaoUsuario.service.ts` |
| Autenticação de líder | `src/services/autorizacao_lider.service.ts` |
| Lixeira e retenção | `src/services/lixeira.service.ts` |
| Parcela no mesmo NR | `src/services/parcelas.service.ts` |
| Analítico | `src/services/analitico/` |
| Recebimento diário | `src/services/diario/` |
| Dias úteis, quartis, metas | `src/lib/diasUteis.ts`, `src/services/metas/` |
| Pix Automático: dobra, prazo, ranking, metas | `src/pages/Acordos/pixAutomaticoView.ts`, `src/services/pix_automatico.service.ts` |
| Equipes: líderes e clones | `src/services/equipes/` |
| RLS de acordos | `supabase/migrations/20260723f_acordos_rls_fail_closed.sql` |
| RPCs de transferência | `supabase/migrations/20260728a_transferencia_acordo_rpc.sql` |
| Fim do CPF | `supabase/migrations/20260728b_remove_cpf_usa_cod_cliente.sql` |

### Migrations de referência

| Migration | O que estabeleceu |
|---|---|
| `step4_fix_rls_recursion` | `perfis_select`: operador lê só a própria linha |
| `20260717b_ouvidoria` | Ouvidoria + `ouvidoria` dentro dos gates de líder |
| `20260721a_fase1_trava_metas` | Trava de meta por setor |
| `20260723c_status_usuario` | ativo / férias / desligado + arquivamento |
| `20260723d` | `acordos_deduplicados` com `security_invoker` (**pré-requisito da RLS**) |
| `20260723e` | `conta_recebimento` no clone |
| `20260723f` | RLS de acordos fail-closed e centralizada |
| `20260724a` / `20260724b` | Setor alternativo |
| `20260725a` / `20260725b` | Foto do setor · Líder por equipe |
| `20260726a` | Performance da RLS de acordos (InitPlan + índices) |
| `20260728a` | RPCs de situação e transferência de acordo |
| `20260728b` | Fim do CPF · `cliente_codigo` (**destrutiva**) |
| `20260729a` | Performance: RLS InitPlan em analítico/diário + índice `(empresa_id, data_pagamento)` |
| `20260729b` | Performance: agregado do dashboard em um único JSONB (`fn_analitico_dashboard_mes_json`) |
| `20260805b` | Acordo com entrada `[BP]` (`valor_entrada`) |
| `20260809a` | Pix: prazo do desaprovado, NR liberado na exclusão, UNIQUE da meta por equipe |
| `20260809b` | Analítico: `super_admin` fora do resumo; agrupamento pelo perfil, não pela grafia do login |
| `20260809c` | Despedida do pet (`perfis.pet_despedida`) |
| `20260809d` | **Trava do NR no banco**: trigger recusa em vez de reatribuir · `fn_sync_par_vinculo` acha o par pelo vínculo |
| `20260810a` | Comemoração: alvo por equipe (`somente_equipe` / `equipes_alvo`) · clone escolhe o setor (`setores_escolhidos`) |

> O **status de aplicação** de cada migration no Supabase é controlado fora do
> repositório. A presença do arquivo aqui não garante que ela rodou em produção.

---

*Última revisão: 2026-08-10 (comemoração por equipe e escolha de setor do clone).*
