FROM oven/bun:1.3-alpine AS base
WORKDIR /repo

# ── Install & build ────────────────────────────────────────────────────────────
FROM base AS builder
COPY . .
RUN bun install
WORKDIR /repo/apps/client
RUN bun run build

# ── Serve with nginx ───────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runner
COPY --from=builder /repo/apps/client/dist /usr/share/nginx/html
COPY apps/client/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
