# Link único do gestão — design (14/12/2026)

Pedido do Cleber, junto com a migração do Supabase Cloud para o servidor da empresa.
Aprovado em 14/12/2026.

## Problema

Hoje cada produto tem um site (projeto da Vercel) com `VITE_TENANT_SLUG` fixo no build:
quatro deploys a cada atualização, e um link diferente para cada público. A visão de cada
pessoa já é decidida pelo cadastro dela (produto da empresa, regra do setor, cidade do setor,
permissões do perfil); o slug do build só sobra como trava e como palpite antes do login.

## Decisão

Um endereço só: `gestaodeacordos.bookplay.com.br`, servido pelo Coolify no servidor da empresa.

- Build sem `VITE_TENANT_SLUG`. Sem slug, `useEmpresa` já usa a empresa de quem entrou
  (`fetchEmpresaAtual`) e `siteAceitaEmpresa` aceita todo mundo.
- A visão continua igual à de hoje:
  - o produto da empresa decide o menu (cobrança, Comercial ou RH);
  - a regra do setor decide entre Nosso produto e Cofen;
  - a cidade decide a marca (BookPlay ou PaguePlay);
  - as permissões do perfil cuidam do resto, a cantina inclusive.
- O login mostra «Gestão de Acordos», sem logo de empresa.
- O app do celular fica desligado no link novo (decisão do Cleber: não é prioridade).
- Os 4 projetos da Vercel continuam como estão até a virada. No dia, passam a redirecionar
  para o link novo.

## Mudanças

1. **`src/lib/tenant.ts`**
   - O palpite pelo nome do endereço passa a valer só para os domínios antigos da Vercel
     (`*.gestaodeacordos.com.br`, `*.vercel.app`).
   - Hoje um endereço com «bookplay» no nome vira BookPlay para todo mundo e barra o
     Comercial.
2. **App do celular desligável: `VITE_APP_CELULAR=desligado`** (`src/lib/mobile/preferencia.ts`)
   - não oferece a versão celular nem abre o app sozinho;
   - a rota `/m` volta para o início em vez de mandar para o `app.` da Vercel;
   - o card de ativar avisos no celular não aparece.
   - Sem a variável, tudo fica como hoje, o que protege os deploys da Vercel.
3. **Servidor Node próprio (`server/`)**
   - Serve o `dist/`, com o `index.html` como fallback.
   - Repete os cabeçalhos de segurança do `vercel.json`.
   - Atende as 7 rotas de `api/` com os mesmos arquivos. Eles recebem `{method, body, headers}`
     e respondem com `status().json()` e `setHeader`, sem depender da Vercel.
   - Corpo JSON lido como a Vercel lê: objeto em `req.body`, até 1 MB.
   - Empacotado com esbuild em `dist-server/server.mjs`, sem dependência em tempo de
     execução.
   - Scripts: `npm run build:server` e `npm run start`.
4. **Coolify** (app `ncphwrspbx8pefivfmyefwkg`)
   - Sai do nginx estático e passa para `node dist-server/server.mjs`, na porta 3000.
   - Build: `npm run build && npm run build:server`.
   - Variáveis no dia da virada: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` do Supabase
     novo, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEY` e
     `VITE_APP_CELULAR=desligado`.
   - Copiadas da Vercel: `GIPHY_API_KEY`, `VITE_YOUTUBE_API_KEY` e `VITE_SENTRY_DSN`.
5. **Redirecionamento da Vercel**
   - Um commit separado, que só entra na main no dia da virada, põe `redirects` no
     `vercel.json` para o link novo.
   - O Coolify ignora o `vercel.json`.

## Fora do escopo

- O app do celular no link novo: volta quando o Cleber pedir, com a mesma variável.
- Mudar a regra de visão. Ela já é por cadastro; aqui só sai o slug do build.

## Testes

- `tenant.test.ts`: o domínio novo e um domínio qualquer não viram tenant, e os antigos da
  Vercel continuam como estão.
- Testes do celular com a variável desligada.
- Teste do servidor: estático, fallback, cabeçalhos, `/api` com corpo JSON, rota
  inexistente e método errado.
- `npm run typecheck`, eslint nos arquivos tocados e a suíte inteira.
- Servidor rodando local contra o Supabase novo: login real, `/api/clima` e visão de
  cobrança e de Comercial.
