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

To run commands for a single app, `cd` into `apps/api` or `apps/client` and run the same commands. The API uses `bun --hot src/index.ts` for hot reload; the client uses Vite.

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

Global API layout:

```
apps/api/src/
  config/       — DB connection (Drizzle), external clients
  middlewares/  — auth, error handler, etc.
  utils/        — pure helper functions
  modules/      — one subdirectory per domain feature
  app.ts        — Express app setup
  server.ts     — entry point (app.listen)
```

## Key Conventions

- **Module system:** ES modules throughout (`"type": "module"` in all `package.json`s). Use `.js` extensions in TypeScript imports when targeting NodeNext.
- **TypeScript:** Strict mode + `noUncheckedIndexedAccess` everywhere. Base config is in `packages/typescript-config/base.json`.
- **Path alias:** `@/*` maps to `./src/*` in the client app.
- **Formatting:** Prettier enforced via pre-commit hook (single quotes, 2-space indent, trailing commas, 80-char width).
- **Pre-commit:** Husky runs `bun lint` then `lint-staged` (Prettier on staged files) before every commit.
