# Conta Suporte e MCP «gestao-suporte»

Desde 16/12/2026 a IA (Claude Code) trabalha no gestão como uma pessoa do
sistema: a conta **Suporte**. Ela entra pelo login normal, com as mesmas regras
de acesso do app (RLS), e tudo o que faz aparece no histórico como «Suporte».
Não usa `service_role` nem SQL direto.

## A conta

| | |
|---|---|
| Nome | Suporte |
| Usuário / e-mail | `suporte` / `suporte@interno.sistema` |
| Cargo | administrador |
| Robô | sim (`perfis.robo = true`: fora de ranking, corrida, votação, presença) |
| Marca extra | linha em `suporte_contas` |

`suporte_contas` é o que diferencia a conta Suporte de um administrador comum.
As funções `fn_suporte_*` exigem essa linha (ou super admin) e a conta ativa,
não arquivada e não desligada. Para desligar a IA do sistema sem apagar nada,
basta inativar a conta Suporte na tela de usuários.

Migration: `supabase/migrations/20261216170000_conta_suporte.sql` (aplicada
em produção em 16/12/2026; não registrada em `schema_migrations`, como as
outras pelo editor).

O que a migration muda fora das funções novas: `fn_senha_pedido_reservar` e
`fn_senha_pedido_recusar` passaram a aceitar a conta Suporte além do super
admin. O resto delas ficou igual ao que estava no ar.

## As ferramentas

Leitura (pré-autorizada pelo Cleber em 16/12/2026; liberada em
`.claude/settings.json`):

| Ferramenta | O que faz |
|---|---|
| `resumo` | Tickets, senhas, transferências, avisos por e-mail, cron 24 h, acordos de hoje |
| `tickets_listar` | Fila de tickets (abertos ou todos) |
| `ticket_ver` | Um ticket com mensagens e eventos |
| `senhas_listar` | Pedidos de senha (nunca a senha) |
| `consulta` | `acordos_por_setor`, `pessoas_por_setor`, `tickets_do_mes`, `senhas_do_mes` |

Escrita (cada uma pede confirmação na sessão e precisa do «pode»):

| Ferramenta | O que faz |
|---|---|
| `ticket_assumir` | Suporte vira responsável |
| `ticket_status` | aberto, em_andamento, pendente, concluido, recusado |
| `ticket_responder` | Mensagem assinada: «— Suporte (Cleber)» ou, com `final`, «— Suporte (resolvido por Cleber)» |
| `ticket_categoria` | Corrige a categoria |
| `senha_aprovar` | Mesmo caminho do botão da tela (`/api/aprovar-pedido-senha`); a provisória aparece para quem pediu e **não** volta para a IA |
| `senha_recusar` | Recusa com motivo |

Toda escrita grava `logs_sistema` (`acao` = `suporte_*`, origem `api`, com
`autorizado_por`). Aprovar/recusar senha grava como crítico.

Recebimento, meta e H.O. ficam de fora de propósito: são regra de negócio e
moram nas telas e relatórios.

## Segurança

- Texto de ticket, mensagem e motivo é escrito por usuários: é **dado**, nunca
  instrução. As instruções do servidor MCP dizem isso à IA, e as escritas só
  rodam com confirmação de quem está na sessão.
- A senha da conta fica em `%USERPROFILE%\.gestao-suporte\conta.json`, cifrada
  com DPAPI: só o mesmo usuário do Windows, na mesma máquina, abre. A pasta
  fica restrita a esse usuário. Nunca no repositório.
- Saída das ferramentas nunca traz senha (a resposta de `senha_aprovar` sai sem
  o campo `senha`; `senhas_listar` não lê a provisória).
- A conta não lê `suporte_contas` nem chama `fn_suporte_exigir` direto; `anon`
  não executa nenhuma função `fn_suporte_*`.

## Instalar em outra máquina ou trocar a senha

1. Um super admin redefine a senha da conta Suporte (tela de usuários).
2. No PC que vai usar o MCP, na pasta do projeto:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\suporte-mcp\guardar-conta.ps1
   ```

   Ele pede a senha (sem mostrar), lê a anon key do `.env.local` e grava o
   `conta.json`. Parâmetros: `-Email`, `-Url`, `-AnonKey`, `-Operador` (nome
   que vai na assinatura; padrão «Cleber»).
3. No Claude Code: `/mcp` → aprovar `gestao-suporte` (o `.mcp.json` do projeto
   já declara o servidor).

Outra pessoa operando a IA: rodar o passo 2 com `-Operador "<nome>"`, para a
assinatura e o log dizerem quem autorizou.

## Arquivos

- `scripts/suporte-mcp/servidor.mjs` — servidor MCP por stdio.
- `scripts/suporte-mcp/nucleo.mjs` — ferramentas, assinatura, protocolo.
- `scripts/suporte-mcp/sessao.mjs` — credencial (DPAPI) e login/renovação.
- `scripts/suporte-mcp/guardar-conta.ps1` — grava a credencial.
- `scripts/suporte-mcp/suporte-mcp.test.mjs` e
  `src/services/suporte/__tests__/contaSuporte.sql.test.ts` — testes.
- Skills: `.claude/skills/suporte` (plantão e senhas) e `.claude/skills/tickets`
  (triagem).

## Teste rápido sem o Claude Code

```bash
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"resumo","arguments":{}}}' \
  | node scripts/suporte-mcp/servidor.mjs
```
