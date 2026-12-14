# Deploy por imagem: o build sai do servidor de produção

Estado em 14/12/2026: **preparado, desligado.** O fluxo
`.github/workflows/imagem.yml` e o `Dockerfile` estão no repositório, mas não
fazem nada até as variáveis abaixo serem ligadas. Produção continua do jeito de
hoje (Coolify monta com railpack dentro do `srv-gestao`).

## Por quê

| | Hoje | Por imagem |
|---|---|---|
| Onde monta | `srv-gestao`, o servidor que atende todo mundo | GitHub |
| Tempo do deploy | 8 a 11 min de CPU alta | menos de 1 min (só baixa e troca) |
| Disco | +~4 GB por deploy | só a camada nova da imagem |
| Voltar uma versão | novo build do commit antigo | trocar a tag e fazer deploy (segundos) |
| Commit com teste quebrado | vai para o ar se alguém clicar | não vira imagem (só roda depois do CI verde) |

Custo (documentação do GitHub, conferida em 14/12/2026): o registro de imagens
(ghcr.io) é gratuito; o build usa uns 5 min de Actions por deploy. Repositório
privado no plano Free tem US$ 12/mês de crédito (~2.000 min de Linux); o CI usa
~330 min/mês.

## Antes de começar

1. **Repositório privado primeiro.** O passo 4 põe um executor do GitHub dentro
   da empresa. Em repositório público, um pull request de qualquer pessoa pode
   pedir para rodar nele. Não registre o executor enquanto o repositório for
   público.
2. **Fora do expediente.** A troca do railpack para a imagem é um deploy.

## Passo a passo

### 1. Variáveis no GitHub

Repositório › Settings › Secrets and variables › Actions.

Em **Variables** (são públicas no navegador de qualquer jeito; copie os valores
do Coolify, app `gestao-de-acordos:main` › Environment Variables):

| Nome | De onde |
|---|---|
| `VITE_SUPABASE_URL` | igual ao Coolify |
| `VITE_SUPABASE_ANON_KEY` | igual ao Coolify |
| `VITE_TENANT_SLUG` | igual ao Coolify |
| `VITE_APP_CELULAR` | igual ao Coolify |
| `VITE_SUPABASE_STUDIO_URL` | igual ao Coolify |
| `VITE_SENTRY_DSN` | igual ao Coolify |
| `COOLIFY_URL` | `http://192.168.9.50:8000` |
| `COOLIFY_APP_UUID` | `ncphwrspbx8pefivfmyefwkg` |

Em **Secrets**:

| Nome | De onde |
|---|---|
| `VITE_YOUTUBE_API_KEY` | igual ao Coolify |
| `COOLIFY_DEPLOY_TOKEN` | token id 6 do Coolify (só leitura + deploy, só este app; está em `Documents\migracao-supabase\segredos.env`) |

**Nunca** ponha no GitHub a `SUPABASE_SERVICE_ROLE_KEY`, a `GIPHY_API_KEY` nem
as `SUPABASE_PROXY_*`: elas ficam só no Coolify, em tempo de execução.

### 2. Primeira imagem

Crie a variável `IMAGEM_LIGADA` = `true`. Em Actions › «Imagem e deploy» ›
Run workflow. Em uns 5 minutos aparece o pacote em Packages do repositório, com
as tags `main` e `sha-<commit>`.

### 3. O Coolify passa a baixar a imagem

1. **Login no registro** (o pacote de repositório privado é privado): crie um
   token clássico no GitHub só com `read:packages` e, no Terminal do servidor
   `srv-gestao` pelo Coolify, rode
   `docker login ghcr.io -u <usuário do GitHub>` colando o token como senha.
2. App `gestao-de-acordos:main` › General › **Build Pack: Docker Image**.
   Imagem `ghcr.io/kauan-rodrigues-garcia/gestao-de-acordos`, tag `main`.
   Porta 3000 (a mesma de hoje).
3. **Health check**: host `127.0.0.1` (a imagem é alpine; `localhost` pode
   resolver para IPv6), caminho `/`.
4. **Environment Variables**: desmarque «Build Variable» em
   `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `GIPHY_API_KEY` e
   `SUPABASE_PROXY_*`. Hoje elas estão marcadas como de build também, e o
   build não precisa delas (só das `VITE_*`). Isso já vale a pena mesmo antes
   da troca.
5. Deploy (fora do expediente). Conferir: site abre, login entra,
   `/version.json` mudou.

### 4. Executor dentro da empresa (deploy automático)

O Coolify não tem endereço público, então o GitHub não consegue chamá-lo. Um
executor dentro da rede faz essa única chamada: ele só se conecta **para fora**
(github.com, porta 443), sem porta de entrada aberta e sem mexer no Cloudflare.

1. Repositório › Settings › Actions › Runners › **New self-hosted runner**. O
   GitHub mostra os comandos exatos para Linux ou Windows.
2. Rode numa máquina sempre ligada que alcance `192.168.9.50:8000` (o próprio
   `srv-gestao` serve: o trabalho é uma chamada HTTP, sem build).
3. Na configuração, acrescente o rótulo **`gestao-deploy`**.
4. Instale como serviço (o GitHub mostra o `svc.sh install`), para voltar
   sozinho depois de reiniciar a máquina.

Crie a variável `DEPLOY_AUTOMATICO` = `true`. A partir daí cada push na main
com CI verde vira imagem e deploy sozinho, um por vez.

## Voltar uma versão

No Coolify, troque a tag `main` por `sha-<commit>` (os commits estão em
Packages do repositório) e faça deploy. Para voltar ao normal, tag `main` de
novo.

## Desligar

Apague (ou ponha `false` em) `DEPLOY_AUTOMATICO` para parar o deploy
automático, e `IMAGEM_LIGADA` para parar de montar imagem. Para voltar ao jeito
antigo, Build Pack: Railpack no Coolify.
