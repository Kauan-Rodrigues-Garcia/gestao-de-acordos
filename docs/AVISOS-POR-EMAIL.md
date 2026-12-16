# Avisos por e-mail (reset de senha, ticket novo e transferência)

Pedido do Cleber, 15/12/2026. Um e-mail por pedido de reset de senha, por
ticket novo e (desde 16/12/2026) por pedido de transferência de setor, para quem
aprova e atende saber que tem coisa esperando sem estar com o sistema aberto.

## Como funciona

1. `supabase/migrations/20261215150000_avisos_por_email.sql`: gatilhos em
   `senha_pedidos` e `tickets` gravam cada pedido novo em `avisos_email`.
   `20261216180000_avisos_email_transferencia.sql` acrescenta o gatilho em
   `transferencia_pedidos`.
2. `server/avisosEmail.ts`: o servidor do link único, a cada minuto, pega um
   lote (`fn_aviso_email_pegar_lote`), manda por SMTP (`server/smtp.ts`, sem
   pacote novo) e fecha (`fn_aviso_email_concluir`). Falhou: tenta de novo no
   próximo minuto, até 5 vezes. Dois contêineres no ar não duplicam.

Reset que já foi aprovado/recusado/cancelado antes de o e-mail sair não vira
e-mail. Ticket cancelado e transferência concluída ou cancelada também não. Só pedidos feitos depois da migration
entram.

## Assuntos (fixos, para filtro)

    [Gestão] Reset de senha: <de quem> (<marca>)
    [Gestão] Ticket #<número> (<prioridade>): <assunto> (<marca>)
    [Gestão] Transferência: <N pessoas> de <origem> para <destino> (<marca>)

O corpo traz quem pediu, o setor, a marca (pela cidade do setor, como
`lib/marca.ts`), quando (horário de Brasília) e o link da tela. Na
transferência, também tirar ou trazer e até 5 nomes de quem vai. Nunca vai
senha, token, link de reset, motivo do pedido nem descrição do ticket.

## Para ligar

1. Aplicar a migration no banco do Coolify (quem manda autoriza; ver
   `CLAUDE.md`).
2. No serviço do link único no Coolify, as variáveis:

| Variável | Exemplo | Obrigatória |
| --- | --- | --- |
| `AVISOS_EMAIL_PARA` | `pessoa@empresa.com.br, outra@empresa.com.br` | sim |
| `SMTP_HOST` | `smtp.gmail.com` | sim |
| `SMTP_PORTA` | `465` (padrão) ou `587` | não |
| `SMTP_SEGURO` | `true` na 465 (padrão), `false` na 587 (usa STARTTLS) | não |
| `SMTP_USUARIO` | a conta que manda | quase sempre |
| `SMTP_SENHA` | senha de app (Gmail/Workspace) ou do SMTP | quase sempre |
| `SMTP_DE` | `Gestão de Acordos <avisos@empresa.com.br>` | não (padrão: o usuário) |
| `APP_URL` | `https://gestaodeacordos.bookplay.com.br` | não (sem ela, o e-mail não traz link) |
| `AVISOS_EMAIL_INTERVALO_S` | `60` | não |

Com `SMTP_USUARIO` e sem `SMTP_SENHA` os avisos ficam desligados (o log diz
`falta SMTP_SENHA`): assim nenhum aviso gasta as tentativas com login recusado.

`SMTP_SEM_TLS=true` só para um relay na rede interna sem TLS; sem isso o
servidor se recusa a mandar a senha do SMTP em aberto.

3. Redeploy. O log do contêiner diz `[avisos-email] ligado` ou
   `[avisos-email] desligado (falta …)`.

Para desligar: tirar `AVISOS_EMAIL_PARA` e fazer redeploy. A fila continua
gravando (é leve) e não manda nada; ao religar, o que acumulou sai de uma vez
(resets já decididos e tickets cancelados ficam de fora).
