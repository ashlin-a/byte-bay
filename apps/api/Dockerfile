FROM oven/bun:1.3-alpine AS base
WORKDIR /repo

# ── Install dependencies ───────────────────────────────────────────────────────
FROM base AS deps
COPY . .
RUN bun install

# ── Runner ─────────────────────────────────────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production

COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/api ./apps/api
COPY --from=deps /repo/packages ./packages
COPY package.json bun.lock ./

WORKDIR /repo/apps/api

EXPOSE 3000

CMD ["bun", "src/server.ts"]
