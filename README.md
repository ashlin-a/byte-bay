# 🌊 ByteBay

> **Status:** 🛠️ Under Active Development

**ByteBay** is a modern, high-performance cloud storage application (a Google Drive clone). Built as a Turborepo monorepo with a React frontend and an Express backend, powered entirely by the Bun runtime.

## Tech Stack

| Layer                     | Technology                                            |
| ------------------------- | ----------------------------------------------------- |
| Runtime & Package Manager | [Bun](https://bun.sh/)                                |
| Monorepo Orchestration    | [Turborepo](https://turbo.build/)                     |
| Frontend                  | React 19 + Vite 8 (SWC) + TypeScript                  |
| Backend                   | Express 5 + TypeScript + Bun                          |
| Database                  | PostgreSQL + [Drizzle ORM](https://orm.drizzle.team/) |
| Authentication            | [Better Auth](https://better-auth.com/)               |
| Code Quality              | ESLint 9 (Flat Config), Prettier, Husky, lint-staged  |

## Project Structure

```
byte-bay/
├── apps/
│   ├── api/        — Express 5 backend (:3000)
│   │   └── src/
│   │       ├── config/      — DB + auth config
│   │       ├── middlewares/
│   │       ├── utils/
│   │       └── modules/     — feature modules (auth, users, files, folders, …)
│   └── client/     — React 19 + Vite frontend (:5173)
│       └── src/
│           └── lib/         — auth client, shared utilities
└── packages/
    ├── eslint-config/       — shared ESLint flat configs
    ├── typescript-config/   — shared tsconfig bases
    └── ui/                  — shared React component library
```

## Getting Started

### Prerequisites

Install [Bun](https://bun.sh/):

```bash
curl -fsSL https://bun.sh/install | bash
```

### Installation

```bash
bun install
```

### Environment Variables

Copy and fill in the env file for the API:

```bash
cp apps/api/src/.env.example apps/api/src/.env
```

Required variables in `apps/api/src/.env`:

```env
PORT=3000
DATABASE_URL=postgres://postgres:postgres@localhost:5432/bytebay
BETTER_AUTH_SECRET=<generate with: openssl rand -base64 32>
BETTER_AUTH_URL=http://localhost:3000
```

### Database

Start a local Postgres instance (Docker recommended), then run migrations:

```bash
cd apps/api
bun run db:migrate
```

### Development

```bash
bun dev
```

- Client: `http://localhost:5173`
- API: `http://localhost:3000`
- Vite proxies all `/api/*` requests to the API automatically.

## Commands

From the repo root:

| Command           | Description                    |
| ----------------- | ------------------------------ |
| `bun dev`         | Start all apps in watch mode   |
| `bun build`       | Build all apps and packages    |
| `bun lint`        | Run ESLint across the monorepo |
| `bun format`      | Format all files with Prettier |
| `bun check-types` | Type-check all packages        |

From `apps/api`:

| Command               | Description                      |
| --------------------- | -------------------------------- |
| `bun run db:generate` | Generate Drizzle migration files |
| `bun run db:migrate`  | Apply migrations to the database |
| `bun run db:studio`   | Open Drizzle Studio              |

## API Architecture

The API follows a **Feature-Based (Domain-Driven) architecture**. Every module under `src/modules/[feature]/` contains exactly five files:

| File                      | Responsibility                       |
| ------------------------- | ------------------------------------ |
| `[feature].schema.ts`     | Drizzle table definitions            |
| `[feature].interfaces.ts` | Types inferred from schema + DTOs    |
| `[feature].routes.ts`     | Route declarations + middleware only |
| `[feature].controller.ts` | HTTP layer — delegates to service    |
| `[feature].service.ts`    | Business logic + DB queries          |

Scaffolded modules: `auth`, `users`, `folders`, `files`, `file-versions`, `shared-links`, `audit-events`.

## Git Workflow

Every `git commit` runs automatically:

1. `bun lint` — ESLint across the repo
2. `lint-staged` — Prettier on staged files

Commit is aborted if any check fails.
