# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

All commands use `bun` and are run from the repo root unless noted.

| Command           | Description                      |
| ----------------- | -------------------------------- |
| `bun dev`         | Start all apps in dev/watch mode |
| `bun build`       | Build all apps and packages      |
| `bun lint`        | Run ESLint across the monorepo   |
| `bun format`      | Format all files with Prettier   |
| `bun check-types` | Type-check all packages          |

To run commands for a single app, `cd` into `apps/api` or `apps/client` and run the same commands. The API uses `bun --hot src/server.ts` for hot reload; the client uses Vite.

Additional API commands (run from `apps/api`):

| Command                                                             | Description                                             |
| ------------------------------------------------------------------- | ------------------------------------------------------- |
| `bun run db:generate`                                               | Generate Drizzle migration files                        |
| `bun run db:migrate`                                                | Apply migrations to the database                        |
| `bun run db:studio`                                                 | Open Drizzle Studio                                     |
| `bunx @better-auth/cli@latest generate --config src/config/auth.ts` | Regenerate Better Auth schema after auth config changes |

## Architecture

ByteBay is a cloud storage app (Google Drive-style) built as a **Turborepo monorepo** with Bun as the runtime and package manager.

```
apps/
  api/      — Express 5 backend, runs on :3000
  client/   — React 19 + Vite 8 (SWC) frontend, runs on :5173
packages/
  eslint-config/     — shared ESLint flat configs (base + react-internal)
  typescript-config/ — shared tsconfig bases (base, react-library, nextjs)
  ui/                — shared React component library
```

**Data flow:** The client proxies `/api/*` requests to the Express backend. The API lives in `apps/api/src/` and is organized by feature modules (e.g., `modules/auth/`).

**Shared packages** are referenced via `workspace:*` protocol and consumed by apps directly — no publishing step needed.

## API Module Structure

Every feature module under `apps/api/src/modules/[feature]/` must contain exactly these five files:

| File                      | Responsibility                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `[feature].schema.ts`     | Drizzle ORM table definitions only                                                                              |
| `[feature].interfaces.ts` | Types inferred from schema + custom DTOs                                                                        |
| `[feature].routes.ts`     | Endpoint declarations + middleware attachment only — no inline handlers                                         |
| `[feature].controller.ts` | HTTP layer only — typed `Request`/`Response`/`NextFunction`, delegates to service, all errors via `next(error)` |
| `[feature].service.ts`    | All business logic + Drizzle queries — never imports Express types                                              |

**Hard rules:**

- Infer types from Drizzle using `typeof table.$inferSelect` / `typeof table.$inferInsert`. Never write `any`.
- Controllers must use strongly typed `Request<Params, ResBody, ReqBody>` generics.
- Services must never import or reference Express `Request` or `Response`.
- No `ts-node`, `nodemon`, or `tsc` for dev — use `bun --hot`.
- `[feature].interfaces.ts` owns all Zod schemas and inferred input types for that module. Use `ZodType` (not deprecated `ZodSchema`) and `z.email()` top-level (not `z.string().email()`).

Global API layout:

```
apps/api/src/
  config/
    database.ts — Drizzle db instance (postgres.js driver)
    auth.ts     — Better Auth instance (betterAuth + drizzleAdapter)
    s3.ts       — S3Client + S3_BUCKET export
  middlewares/  — auth, error handler, validate (Zod), etc.
  utils/        — pure helper functions
  modules/      — one subdirectory per domain feature
  app.ts        — Express app setup + route mounting
  server.ts     — entry point (app.listen)
```

## Authentication

Better Auth (`better-auth` v1.6.9) handles `/api/auth/*` native routes. Custom auth routes live in the `auth` module.

**Route ordering in `app.ts` is critical — do not change:**

```typescript
app.use('/api/auth', authRouter); // 1. custom routes FIRST
app.all('/api/auth/{*any}', toNodeHandler(auth)); // 2. Better Auth wildcard
app.use(express.json()); // 3. global body parsing
```

Custom routes must precede `toNodeHandler` or the wildcard swallows them (404). Because `express.json()` is after `toNodeHandler`, routes that parse a body must add it inline:

```typescript
router.post(
  '/sign-up',
  express.json(),
  validate(signUpSchema),
  authController.signUp,
);
```

**Drizzle adapter** requires explicit schema: `drizzleAdapter(db, { provider: 'pg', schema: { user, session, account, verification } })` — omitting `schema` causes "model not found" at runtime.

- **Server config:** `apps/api/src/config/auth.ts`
- **React client:** `apps/client/src/lib/auth-client.ts` — import `{ signIn, signUp, signOut, useSession }` from here
- **Vite proxy:** `/api/*` → `http://localhost:3000` (configured in `vite.config.ts`)
- **Better Auth tables** (`user`, `session`, `account`, `verification`) — schema in `src/modules/auth/auth.schema.ts`
- **Custom routes:** `POST /api/auth/sign-up` (Zod validated), `GET /api/auth/me` (requireAuth)
- **Native routes (toNodeHandler):** `/sign-in/email`, `/sign-out`

## AWS S3

S3 client config: `apps/api/src/config/s3.ts` — exports `s3` (S3Client) and `S3_BUCKET`. Required env vars: `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET`.

**Upload flow:** `POST /api/files` creates DB records + returns a presigned PUT URL. Client uploads directly to S3 — API never proxies file bytes. S3 key pattern: `{userId}/{fileId}/v1`.

**User ID type rule:** Better Auth user IDs are `text` (not UUID format). Any domain table column referencing a user must use `text(...)` with no `.references()` to `usersTable`. Enforce ownership in the service layer with `and(eq(table.ownerId, userId), ...)`. Get user ID in controllers from `res.locals['session'].user.id as string`.

## Docker

Build and run the full stack:

```bash
docker compose up --build
```

Run migrations after first boot — **`bun run db:migrate` is unreliable in this project**. After `bun run db:generate`, apply each migration manually:

```bash
# 1. Apply SQL
docker compose exec postgres psql -U postgres -d bytebay -f /dev/stdin < apps/api/drizzle/<migration>.sql
# 2. Get hash
openssl dgst -sha256 apps/api/drizzle/<migration>.sql | awk '{print $2}'
# 3. Record hash
docker compose exec postgres psql -U postgres -d bytebay -c \
  "INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('<hash>', $(date +%s)000);"
```

| Service  | Container port | Host port |
| -------- | -------------- | --------- |
| postgres | 5432           | 5432      |
| api      | 3000           | 3000      |
| client   | 80             | 80        |

Dockerfiles are in `apps/api/Dockerfile` and `apps/client/Dockerfile`. Both build with repo root as context. `DATABASE_URL` is overridden in `docker-compose.yml` to point at the `postgres` service hostname instead of `localhost`.

## Key Conventions

- **Module system:** ES modules throughout (`"type": "module"` in all `package.json`s). Use `.js` extensions in TypeScript imports when targeting NodeNext.
- **TypeScript:** Strict mode + `noUncheckedIndexedAccess` everywhere. Base config is in `packages/typescript-config/base.json`. The API overrides `declaration: false` / `declarationMap: false` — it's an app, not a library.
- **Zod v4:** Use `z.email()` top-level (not `z.string().email()`). Use `ZodType` (not `ZodSchema`). Shared `validate` middleware lives in `src/middlewares/validate.ts`.
- **Path alias:** `@/*` maps to `./src/*` in the client app.
- **Formatting:** Prettier enforced via pre-commit hook (single quotes, 2-space indent, trailing commas, 80-char width).
- **Pre-commit:** Husky runs `bun lint` then `lint-staged` (Prettier on staged files) before every commit.
