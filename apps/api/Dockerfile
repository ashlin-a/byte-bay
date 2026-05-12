FROM oven/bun:1.3.13-alpine AS base
WORKDIR /repo

# ── Install dependencies ───────────────────────────────────────────────────────
FROM base AS deps
COPY . .
RUN bun install

# ── Runner ─────────────────────────────────────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production

RUN addgroup -g 1001 bunuser && adduser -D -u 1001 -G bunuser bunuser

COPY --from=deps --chown=bunuser:bunuser /repo/node_modules ./node_modules
COPY --from=deps --chown=bunuser:bunuser /repo/apps/api ./apps/api
COPY --from=deps --chown=bunuser:bunuser /repo/packages ./packages
COPY --chown=bunuser:bunuser package.json bun.lock ./

USER bunuser

WORKDIR /repo/apps/api

EXPOSE 3000

CMD ["bun", "src/server.ts"]
