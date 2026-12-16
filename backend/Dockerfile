# syntax=docker/dockerfile:1
#
# Build from the REPOSITORY ROOT (the pnpm workspace and lockfile live there):
#   docker build -f backend/Dockerfile -t sk-aurum-api .
# backend/docker-compose.yml does this for you (`docker compose --profile full up`).
#
# Verified 2026-12-16: builds, applies migrations on start, passes its health check, and serves the API in production
# mode. Also used by Cloudflare Containers (backend/wrangler.jsonc), where `wrangler deploy` builds it with local Docker.

FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    HUSKY=0 \
    CI=true
RUN corepack enable \
 && apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

# ---- build: install all deps, generate the Prisma client, compile TypeScript ----
FROM base AS build
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
# The postinstall hook runs `prisma generate`, so the schema must exist before install.
COPY backend/prisma backend/prisma
COPY backend/prisma.config.ts backend/prisma.config.ts
RUN pnpm install --frozen-lockfile --filter backend...
COPY backend/tsconfig.json backend/tsconfig.build.json backend/
COPY backend/src backend/src
RUN pnpm --filter backend build
# Self-contained production tree: dist, prisma (migrations), prod node_modules only.
RUN pnpm --filter backend deploy --legacy --prod /out

# ---- runtime ----
FROM node:22-slim AS runtime
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates tini \
 && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PORT=4000 \
    HOST=0.0.0.0 \
    UPLOAD_DIR=/data/uploads
WORKDIR /app
COPY --from=build --chown=node:node /out ./
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
EXPOSE 4000
VOLUME ["/data/uploads"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
# Applies pending migrations, then starts the API. On platforms with a release command
# (Render, Fly.io) run `node_modules/.bin/prisma migrate deploy` there and override CMD with
# `node dist/server.js` instead.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/server.js"]
