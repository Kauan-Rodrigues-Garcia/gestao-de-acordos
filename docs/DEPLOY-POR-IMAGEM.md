# Deploy por imagem: o build sai do servidor de produção

Estado em 16/12/2026:

- **GitHub: ligado.** `IMAGEM_LIGADA=true`, variáveis `VITE_*` e segredo
  `VITE_YOUTUBE_API_KEY` criados. Cada push na main com CI verde vira imagem em
  ghcr.io (~3 min).
- **Servidor: pronto.** `docker login ghcr.io` feito no `srv-gestao` (token
  clássico só `read:packages`, da conta do Kauan).
- **Coolify: falta a troca** do passo 3 (o app ainda monta com Railpack).
- **Deploy automático (passo 4): desligado**, espera o repositório ficar privado.

## Por quê

| | Railpack (antes) | Por imagem |
|---|---|---|
| Onde monta | `srv-gestao`, o servidor que atende todo mundo | GitHub |
| Tempo do deploy | 8 a 11 min de CPU alta (até 85%, carga 22 em 16/12) | segundos (só baixa e troca) |
| Disco | +4 a 6% por deploy, limpo só à meia-noite | só a camada nova da imagem |
| Commit com teste quebrado | vai para o ar se alguém clicar | não vira imagem; o deploy falha e o site fica como está |

Custo (documentação do GitHub, conferida em 14/12/2026): o registro de imagens
(ghcr.io) é gratuito; a imagem usa uns 3 a 5 min de Actions por push. Repositório
privado no plano Free tem US$ 12/mês de crédito (~2.000 min de Linux); o CI usa
~330 min/mês.

## Como funciona

O app do Coolify continua o mesmo (mesmo domínio, mesmo uuid, mesmos tokens).
Só a forma de montar muda: **Dockerfile**, apontando para o `Dockerfile.coolify`,
que tem uma linha útil:

```dockerfile
ARG SOURCE_COMMIT
FROM ghcr.io/kauan-rodrigues-garcia/gestao-de-acordos:commit-${SOURCE_COMMIT}
```

O Coolify descobre o commit da main na hora do deploy e o passa como
`SOURCE_COMMIT`. O «build» é baixar a imagem que o GitHub montou para aquele
commit. O `Dockerfile.coolify.dockerignore` deixa o repositório fora do build.

O Coolify não oferece «Docker Image» num app que vem do Git (4.7.11 lista só
Railpack, Nixpacks, Static, Dockerfile e Compose). Por isso este caminho, em vez
de um app novo.

Conferido no código do Coolify 4.7.11 (`ApplicationDeploymentJob.php`): o build
monta o `/root/.docker/config.json` do servidor (o login do ghcr.io vale); com
«Include Source Commit in Build» ligado, `SOURCE_COMMIT` vai como `--build-arg`
com o sha completo do `git ls-remote`; as variáveis do Coolify entram como ARG
depois do FROM, então não atrapalham o ARG de antes.

## Quem faz deploy: a ordem muda

1. Push na main.
2. **Esperar** o «Imagem e deploy» ficar verde em Actions (CI ~8 min + imagem
   ~3 min).
3. Deploy no Coolify, pelo botão ou pela API, igual a antes.

Deploy antes do passo 2 terminar falha com `not found` na imagem. Não derruba
nada: o Coolify mantém no ar a versão atual. É só esperar e clicar de novo.

## Passo a passo

### 1. Variáveis no GitHub (feito em 16/12)

Repositório › Settings › Secrets and variables › Actions.

Em **Variables** (vão para o navegador de qualquer jeito; os valores são os do
Coolify, app `gestao-de-acordos:main` › Environment Variables):

| Nome | De onde |
|---|---|
| `VITE_SUPABASE_URL` | igual ao Coolify |
| `VITE_SUPABASE_ANON_KEY` | igual ao Coolify |
| `VITE_APP_CELULAR` | igual ao Coolify |
| `VITE_SUPABASE_STUDIO_URL` | igual ao Coolify |
| `VITE_SENTRY_DSN` | igual ao Coolify |
| `IMAGEM_LIGADA` | `true` |

`VITE_TENANT_SLUG` está vazia no Coolify e fica de fora (vazia e ausente dão no
mesmo no app).

Em **Secrets**: `VITE_YOUTUBE_API_KEY`, igual ao Coolify.

**Nunca** ponha no GitHub a `SUPABASE_SERVICE_ROLE_KEY`, a `GIPHY_API_KEY`, as
`SMTP_*` nem as `SUPABASE_PROXY_*`: ficam só no Coolify, em tempo de execução.

### 2. Login no registro (feito em 16/12)

Token clássico no GitHub só com `read:packages`; no Terminal do `srv-gestao`
pelo Coolify, `docker login ghcr.io -u Kauan-Rodrigues-Garcia` com o token como
senha. Se o token for apagado, o servidor deixa de baixar imagens: gerar outro e
repetir o login.

### 3. O Coolify passa a baixar a imagem

Antes: a imagem do commit que está na main precisa existir (Actions › «Imagem e
deploy» verde para ele). O deploy é leve; pode ser no almoço.

1. App `gestao-de-acordos:main` › **General** › Build strategy **Dockerfile**,
   Dockerfile location `/Dockerfile.coolify`. Porta 3000 (a mesma).
2. **Advanced** › ligar **Include Source Commit in Build**. Em Environment
   Variables, «Build secrets» fica em **Standard build arguments** (com build
   secrets o commit não chega ao FROM). Opcional: **Shallow Clone**, para não
   baixar o histórico inteiro do Git.
3. **Healthcheck**: host `127.0.0.1` (a imagem é alpine; `localhost` pode
   resolver para IPv6), caminho `/`.
4. Deploy. Conferir no log que o build só baixou a imagem, e depois: site abre,
   login entra, `/version.json` mudou, CPU do servidor sem pico.

### 4. Executor dentro da empresa (deploy automático)

**Repositório privado primeiro.** Em repositório público, um pull request de
qualquer pessoa pode pedir para rodar no executor. Não registre o executor
enquanto o repositório for público.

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
5. Variables: `COOLIFY_URL` = `http://192.168.9.50:8000`, `COOLIFY_APP_UUID` =
   `ncphwrspbx8pefivfmyefwkg`. Secret: `COOLIFY_DEPLOY_TOKEN` = token id 6 do
   Coolify (só leitura + deploy, só este app; está em
   `Documents\migracao-supabase\segredos.env`).

Crie a variável `DEPLOY_AUTOMATICO` = `true`. A partir daí cada push na main
com CI verde vira imagem e deploy sozinho, um por vez, sempre depois da imagem.

## Voltar uma versão

No Coolify, aba **Rollback** do app: lista as imagens dos últimos deploys, que
ficam no servidor; escolher uma e confirmar. Para um commit mais antigo, deploy
pela API com `commit=<sha completo>` (a imagem `commit-<sha>` dele continua em
ghcr.io).

## Desligar

Para voltar ao jeito antigo: Build strategy **Railpack** no Coolify e Deploy (o
build volta a rodar no servidor). Apague (ou ponha `false` em)
`DEPLOY_AUTOMATICO` para parar o deploy automático, e `IMAGEM_LIGADA` para parar
de montar imagem.
