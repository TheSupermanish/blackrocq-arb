FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@latest --activate

# --- Dependencies ---
FROM base AS deps
WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY indexer/package.json ./indexer/
COPY shared/package.json ./shared/
RUN pnpm install --frozen-lockfile --filter @blackrocq/indexer

# --- Build ---
FROM base AS builder
WORKDIR /app/indexer
COPY --from=deps /app/indexer/node_modules ./node_modules
COPY indexer/ .
RUN pnpm build

# --- Runner ---
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 appuser

COPY --from=builder /app/indexer/dist ./dist
COPY --from=deps /app/indexer/node_modules ./node_modules
COPY indexer/package.json ./

USER appuser

EXPOSE 4000
CMD ["node", "dist/index.js"]
