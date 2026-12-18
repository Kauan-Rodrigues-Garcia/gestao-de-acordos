# Imagem do link único no Coolify (server/main.ts + site do Vite).
#
# Duas etapas: a primeira instala tudo e monta o site; a segunda leva só o
# resultado (dist/ e dist-server/), sem node_modules nem código-fonte. O
# servidor é um arquivo só, sem dependência em tempo de execução
# (scripts/build-server.mjs), então a imagem final é o Node e os arquivos.
#
# A etapa final não tem RUN de propósito: o Coolify declara as variáveis de
# build como ARG depois de cada FROM, e um RUN gravaria os valores no
# histórico da imagem (entre elas a service role key).

# ── 1. Montagem ──────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS montagem
WORKDIR /app

# `prepare` roda o husky, que não serve para nada sem .git.
ENV HUSKY=0

# Dependências primeiro: enquanto o package-lock não mudar, o Docker reaproveita
# esta camada e o deploy não baixa tudo de novo.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Só as VITE_ entram no site (vão para o navegador). As do servidor
# (service role, Giphy, proxy) chegam ao contêiner na hora de rodar.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_TENANT_SLUG
ARG VITE_APP_CELULAR
ARG VITE_YOUTUBE_API_KEY
ARG VITE_SUPABASE_STUDIO_URL
ARG VITE_SENTRY_DSN
ARG VITE_RETROSPECTIVA_DRIVE_ID

# NODE_ENV=production: o vite.config usa para carimbar dist/version.json, que
# o aviso de «versão nova» do app compara.
RUN NODE_ENV=production npm run build && npm run build:server

# ── 2. Imagem que roda ───────────────────────────────────────────────────────
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000

COPY --from=montagem /app/dist ./dist
COPY --from=montagem /app/dist-server ./dist-server

USER node
EXPOSE 3000
# Node direto (sem npm na frente): o SIGTERM do deploy chega ao servidor, que
# fecha as conexões antes de sair (server/main.ts).
CMD ["node", "dist-server/server.mjs"]
