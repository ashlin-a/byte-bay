# CLAUDE.md

Claude Code guidance for this repo.

## Commands

All commands use `bun`, run from repo root unless noted.

| Command             | Description                                 |
| ------------------- | ------------------------------------------- |
| `bun dev`           | Start all apps in dev/watch mode            |
| `bun build`         | Build all apps and packages                 |
| `bun lint`          | Run ESLint across the monorepo              |
| `bun format`        | Format all files with Prettier              |
| `bun format:check`  | Check formatting without writing            |
| `bun check-types`   | Type-check all packages                     |
| `bun run test`      | Run unit + integration tests (needs Docker) |
| `bun run test:unit` | Unit tests only — no Docker required        |

Single app: `cd` into `apps/api` or `apps/client`, run same commands. API uses `bun --hot src/server.ts` for hot reload; client uses Vite.

> **Warning:** Never run bare `bun test` from the repo root or `apps/api`. It runs all test files in one invocation, triggering a Bun 1.3.13 `mock.module` cross-worker isolation bug that causes ~16 service test failures. Always use `bun run test` or `bun run test:unit`.

Additional API commands (run from `apps/api`):

| Command                                                             | Description                                             |
| ------------------------------------------------------------------- | ------------------------------------------------------- |
| `bun run test:unit`                                                 | Unit tests only (two sequential invocations)            |
| `bun run test:integration`                                          | Integration tests only (`src/integration/`)             |
| `bun run test:coverage`                                             | Tests with coverage report                              |
| `bun run check-types`                                               | Type-check the API                                      |
| `bun run db:generate`                                               | Generate Drizzle migration files                        |
| `bun run db:migrate`                                                | Apply migrations to the database                        |
| `bun run db:studio`                                                 | Open Drizzle Studio                                     |
| `bunx @better-auth/cli@latest generate --config src/config/auth.ts` | Regenerate Better Auth schema after auth config changes |

## Architecture

ByteBay = cloud storage app (Google Drive-style). **Turborepo monorepo**, Bun runtime + package manager.

```
apps/
  api/      — Express 5 backend, runs on :3000
  client/   — React 19 + Vite 8 (SWC) frontend, runs on :5173
packages/
  eslint-config/     — shared ESLint flat configs (base + react-internal)
  typescript-config/ — shared tsconfig bases (base, react-library, nextjs)
  ui/                — shared React component library
```

**Data flow:** Client proxies `/api/*` to Express backend. API lives in `apps/api/src/`, organized by feature modules (e.g., `modules/auth/`).

**Shared packages** referenced via `workspace:*` protocol, consumed directly — no publish step.

## API Module Structure

Every feature module under `apps/api/src/modules/[feature]/` needs exactly these five files:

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
- Module-specific error classes (e.g. `CircularMoveError`, `FinalizeS3MissingError`) belong in `[feature].interfaces.ts`. Generic HTTP errors (`NotFoundError`, `GoneError`, `ConflictError`) live in `utils/errors.ts` and are re-exported from the module's interfaces. Never use `Object.assign(new Error(), { status })` — use typed classes.
- Controllers must obtain the session user ID via `getSession(res)` from `utils/session.ts`, never inline `res.locals['session'].user.id as string`.

Global API layout:

```
apps/api/src/
  config/
    database.ts — Drizzle db instance (postgres.js driver)
    auth.ts     — Better Auth instance (betterAuth + drizzleAdapter)
    s3.ts       — S3Client + S3_BUCKET export
  middlewares/  — auth, error handler, validate (Zod), etc.
  utils/
    errors.ts   — HttpError base + NotFoundError, GoneError, ConflictError
    session.ts  — getSession(res) helper for controllers
  modules/      — one subdirectory per domain feature
  app.ts        — Express app setup + route mounting
  server.ts     — entry point (app.listen); Zod env validation at startup
```

## Authentication

Better Auth (`better-auth` v1.6.9) handles `/api/auth/*` native routes. Custom auth routes in `auth` module.

**Route ordering in `app.ts` critical — do not change:**

```typescript
app.use('/api/auth', authRouter); // 1. custom routes FIRST
app.all('/api/auth/{*any}', toNodeHandler(auth)); // 2. Better Auth wildcard
app.use(express.json()); // 3. global body parsing
```

Custom routes must precede `toNodeHandler` or wildcard swallows them (404). `express.json()` after `toNodeHandler` — routes parsing body must add it inline:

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
- **IP address:** `advanced.ipAddress.ipAddressHeaders: ['x-forwarded-for', 'x-real-ip']` — required so Better Auth's own rate limiter can read the client IP forwarded by nginx. Without it, Better Auth logs a warning and skips its rate limiting.
- **React client:** `apps/client/src/lib/auth-client.ts` — import `{ signIn, signUp, signOut, useSession }` from here. `baseURL: window.location.origin` — works with both Vite dev proxy (`:5173→:3000`) and Docker nginx proxy (`:80→api:3000`). No `VITE_API_URL` needed.
- **Vite proxy:** `/api/*` → `http://localhost:3000` (configured in `vite.config.ts`)
- **Better Auth tables** (`user`, `session`, `account`, `verification`) — schema in `src/modules/auth/auth.schema.ts`
- **Custom routes:** `POST /api/auth/sign-up` (Zod validated), `GET /api/auth/me` (requireAuth)
- **Native routes (toNodeHandler):** `/sign-in/email`, `/sign-out`

## AWS S3

S3 client config: `apps/api/src/config/s3.ts` — exports two clients and `S3_BUCKET`:

- `s3` — internal ops (uses `AWS_ENDPOINT_URL`, e.g. `http://rustfs:9000` inside Docker)
- `s3Presign` — presigned URL generation only (uses `AWS_PRESIGN_ENDPOINT_URL`, e.g. `http://localhost:9000` so clients outside Docker resolve URL)

Required env vars: `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET`, `AWS_ENDPOINT_URL` (optional, omit for real AWS), `AWS_PRESIGN_ENDPOINT_URL` (optional).

Both clients set `requestChecksumCalculation: 'WHEN_REQUIRED'` and `forcePathStyle: true` — required for non-AWS S3 providers.

**Upload flow:** `POST /api/files` creates DB records + returns presigned PUT URL signed by `s3Presign`. Client uploads directly to S3 — API never proxies file bytes. S3 key pattern: `{userId}/{fileId}/v1`.

**User ID type rule:** Better Auth user IDs are `text` (not UUID format). Any domain table column referencing user must use `text(...)` with no `.references()` to `usersTable`. Enforce ownership in service layer with `and(eq(table.ownerId, userId), ...)`. Get user ID in controllers from `res.locals['session'].user.id as string`.

## Error Handling

`src/middlewares/error-handler.ts` reads `err.status` when present; falls back to 500. Also handles Better Auth `APIError` which uses string status codes (e.g. `"UNPROCESSABLE_ENTITY"`) — mapped to numeric HTTP codes via `NAMED_STATUS` map. Throw typed errors from services:

```typescript
class ConflictError extends Error {
  status = 409;
}
```

## API Testing

Bruno collection in `bruno/`. Run with `@usebruno/cli` (dev dep at repo root).

```bash
cd bruno && bunx bru run --env local            # full collection
cd bruno && bunx bru run 02-folders --env local # single folder
```

**Folder order matters** — Bruno executes folders alphabetically:

| Folder             | Contents                                             | Vars produced                     |
| ------------------ | ---------------------------------------------------- | --------------------------------- |
| `01-auth/`         | sign-up, sign-in, me                                 | `sessionCookie`, `testEmail`      |
| `02-folders/`      | create, list, get, rename, create-child, move, trash | `folderId`, `childFolderId`       |
| `03-files/`        | initiate-upload, list, get, download-url, move       | `fileId`, `uploadUrl`             |
| `04-shared-links/` | create, resolve (public — no auth), revoke           | `sharedLinkToken`, `sharedLinkId` |
| `05-audit-events/` | list                                                 | —                                 |
| `06-teardown/`     | trash-file, sign-out                                 | —                                 |

Trash deferred to `06-teardown/` so `04-shared-links/` can resolve a live file.

Session cookie set in `01-auth/02-sign-in` (post-response script) flows into all subsequent requests. Sign-out last — doesn't invalidate session mid-run.

**Secrets:** `bruno/.env` (gitignored) holds `TEST_PASSWORD`. Copy from `bruno/.env.example`. Referenced in `.bru` files via `{{$dotenv TEST_PASSWORD}}`.

Environment vars in `bruno/environments/local.bru`. Post-response scripts set runtime vars (`sessionCookie`, `fileId`, `uploadUrl`, `folderId`, `childFolderId`, `sharedLinkToken`, `sharedLinkId`).

Each folder has a `README.md` explaining sequence, var flow, and edge cases.

**Better Auth POST routes** (sign-out, sign-in) require `Origin` header or return 403 `MISSING_OR_NULL_ORIGIN`.

## Docker

Build and run full stack:

```bash
docker compose up --build
```

Run migrations after first boot:

```bash
cd apps/api && DATABASE_URL=postgres://postgres:postgres@localhost:5432/bytebay bun run db:migrate
```

| Service  | Container port            | Host port  |
| -------- | ------------------------- | ---------- |
| postgres | 5432                      | 5432       |
| api      | 3000                      | 3000       |
| client   | 80                        | 80         |
| rustfs   | 9000 (S3), 9001 (console) | 9000, 9001 |

RustFS = local S3-compatible object storage for dev. Bucket must be created on first boot via console at `http://localhost:9001`.

Dockerfiles in `apps/api/Dockerfile` and `apps/client/Dockerfile`. Both build with repo root as context. `DATABASE_URL` overridden in `docker-compose.yml` to point at `postgres` service hostname instead of `localhost`.

### Rootless Docker (Fedora/RHEL)

Fedora ships Docker in rootless mode by default. Two host sysctls must be set for `docker compose up` to work:

```bash
echo "net.ipv4.ip_forward = 1" | sudo tee /etc/sysctl.d/99-rootless-docker.conf
echo "net.ipv4.ip_unprivileged_port_start = 80" | sudo tee -a /etc/sysctl.d/99-rootless-docker.conf
sudo sysctl --system
systemctl --user restart docker
```

- `ip_forward=1` — without it, every container start prints `IPv4 forwarding is disabled. Networking will not work.` and inter-container DNS/networking is broken.
- `ip_unprivileged_port_start=80` — the client publishes port 80; rootless `pasta` cannot bind below 1024 by default, and the failure cascades to other ports on the same daemon (e.g. api on 3000 also becomes unreachable from the host).

Restart the daemon with `systemctl --user restart docker` (not `sudo systemctl restart docker` — there is no system-level Docker service in rootless mode).

## Testing

Unit tests live alongside modules in `src/modules/`. Integration tests in `src/integration/`.

```
apps/api/src/
  modules/[feature]/
    [feature].interfaces.test.ts   — Zod schema tests (no mocks)
    [feature].service.test.ts      — service logic (mock DB + auth config)
    [feature]-service.test.ts      — same role; some modules use hyphen naming
    [feature].controller.test.ts   — HTTP layer (mock service module)
  integration/
    setup.ts                            — testcontainers bootstrap singleton + helpers
    auth.integration.test.ts            — real auth flow (real DB, real session cookies)
    files.integration.test.ts           — real file ops (real DB, real MinIO presign)
    auth.integration.test.ts            — real auth flow (real DB, real session cookies)
    files.integration.test.ts           — real file ops (real DB, real MinIO presign)
    folders.integration.test.ts         — folder CRUD + cascade trash
    shared-links.integration.test.ts    — link create/resolve/revoke
    audit-events.integration.test.ts    — real audit event listing + filtering
    users.integration.test.ts           — user profile endpoints
```

**Integration tests require Docker running.** `setup.ts` starts `postgres:17-alpine` and `minio/minio`, runs all Drizzle migrations, creates test bucket, imports app. Containers shared across all test files (singleton bootstrap promise). Always run `bun test src/integration/` — running single file skips shared bootstrap, causes ECONNREFUSED.

**Bun test runner patterns (unit tests):**

- Use `mock.module(path, factory)` **before** `await import(module)` — mocks must register before mocked module loads.
- Use `mock<() => Promise<unknown[]>>(() => Promise.resolve([]))` explicit generics — Bun infers `never[]` from empty array literals, making `mockResolvedValueOnce` fail type-check.
- Use `mockClear()` (not `mockReset()`) in `beforeEach` — `mockReset()` destroys default implementation; `mockClear()` only resets call history and Once queue.
- `mockResolvedValue(x)` sets persistent default; `mockClear()` does NOT reset it — use `mockResolvedValue(null)` explicitly to reset.
- **Bun 1.3.13 `mock.module` isolation bug:** `mock.module` calls in one worker bleed into another worker's module registry for same path. Symptom: service test's `await import('./[feature].service.js')` returns controller test's stub. Fix: never run service tests and controller tests in same `bun test` invocation. `test:unit` uses `bash -c` to split into two sequential invocations (interfaces + service first, controllers second). Bun doesn't expand globs in test path arguments — wrap with `bash -c '...'` so shell expands first.

**Testcontainers wait strategy on macOS + Bun:**

Log-based wait strategies (`Wait.forLogMessage`) hang in Bun on macOS Docker Desktop — Docker log streaming via socket blocks. Use `Wait.forHealthCheck()` for all containers. `PostgreSqlContainer` injects `pg_isready` healthcheck internally. For MinIO, inject curl-based healthcheck manually (`curl` in image, `wget` not); interval/timeout in **milliseconds** (testcontainers converts to ns — passing nanoseconds results in multi-day intervals).

**Integration test isolation:**

Bun sorts + runs tests **alphabetically by test name across all files** in single run. Auth `beforeEach` calls `truncateAll` (wipes `user` + sessions). Files `beforeEach` calls `truncateFiles` then re-creates test user + signs in fresh — handles case where auth truncation wiped session mid-run.

## Client Architecture

React 19 + Vite 8 + TanStack Router v1 (file-based) + TanStack Query v5 + Tailwind CSS v4.

### Design System

Wabi-Sabi theme. Tokens defined in `apps/client/src/index.css` via `@theme` block (Tailwind v4 CSS-first config):

```css
@theme {
  --color-wabi-bg: #f5f0e8;
  --color-wabi-surface: #ede8de;
  --color-wabi-accent: #7c8c6e; /* sage */
  --color-wabi-alt: #b87a5a; /* terracotta */
  --color-wabi-text: #2a2520;
  --color-wabi-muted: #8a8278;
  --font-serif: 'Cormorant Garamond', Georgia, serif;
  --font-sans: 'DM Sans', system-ui, sans-serif;
}
```

Classes `bg-wabi-bg`, `text-wabi-accent`, `border-wabi-border`, `font-serif` etc. available throughout. SVG stroke/fill colors that can't be Tailwind classes use `src/lib/tokens.ts` (plain JS object with same values).

Design mockups live in `apps/client/design/` (gitignored). Reference `design/components/theme-wabi.jsx` for original component layouts.

### File Structure

```
apps/client/src/
  lib/
    auth-client.ts    — Better Auth React client; exports signIn, signUp, signOut, useSession
    api.ts            — typed fetch wrappers for all API endpoints
    query-client.ts   — TanStack Query singleton (staleTime 30s, retry 1)
    tokens.ts         — JS token object for SVG inline colors
  router.ts           — createRouter() with routeTree + queryClient context
  routeTree.gen.ts    — AUTO-GENERATED by @tanstack/router-plugin/vite; commit this file
  routes/
    __root.tsx        — root route; wraps with QueryClientProvider
    index.tsx         — redirects /files (authed) or /auth/sign-in (not)
    auth.tsx          — layout: redirects /files if already authed
    auth/sign-in.tsx  — sign-in page
    auth/sign-up.tsx  — sign-up page (POST /api/auth/sign-up then signIn.email)
    _app.tsx          — auth guard layout; beforeLoad checks session, redirects /auth/sign-in
    _app/files/index.tsx      — FileBrowser (root folder)
    _app/files/$folderId.tsx  — FileBrowser (nested folder)
    _app/trash.tsx    — trashed items list
    _app/audit.tsx    — audit events table with action filter pills
    share/$token.tsx  — public share page (no auth required)
  lib/
    focus-trap.ts  — useFocusTrap(containerRef) hook: traps Tab within modal, restores focus on unmount
  components/
    FileBrowser.tsx   — main file manager (grid/list, drag-drop, context menu, selection, trash confirm dialog)
    FileIcon.tsx      — SVG icons by file type; exports mimeToIconType(); accepts optional aria-label prop
    ActionBar.tsx     — selection toolbar (copy/move/delete/rename)
    TopBar.tsx        — brand + avatar/sign-out (no search input — no backing API)
    BreadcrumbNav.tsx — clickable folder path via getFolder queries
    ContextMenu.tsx   — right-click portal menu
    MoveModal.tsx     — move-to-folder dialog
    ShareModal.tsx    — create/revoke shared links; uses useFocusTrap for keyboard accessibility
    UploadProgress.tsx — per-file progress toasts (bottom-right)
    ErrorBoundary.tsx — class component catches unhandled errors; Wabi-Sabi error screen + reload; wraps app root
    Toast.tsx         — stacking toast cards (fixed bottom-right); exports useToast() hook: showToast(msg, type?, duration?) where type is 'info' | 'success' | 'error'. Default durations: error=5000ms, success=2500ms, info=3500ms. Each card has a left accent stripe + shrinking progress bar. Errors use wabi-alt (terracotta), others wabi-accent (sage).
```

### Route Tree Generation

`@tanstack/router-plugin/vite` in `vite.config.ts` auto-generates `src/routeTree.gen.ts` on dev server start / build. **Always commit this file** — TypeScript route types come from it. After adding/removing route files, re-run `bun dev` (from `apps/client`) to regenerate.

```ts
// vite.config.ts
TanStackRouterVite({
  routesDirectory: './src/routes',
  generatedRouteTree: './src/routeTree.gen.ts',
});
```

Route files: `_app` prefix = pathless layout (auth guard). `auth` prefix = unauthenticated-only layout. Underscore routes don't add path segments.

### Auth Guard Pattern

`_app.tsx` uses `beforeLoad` to check session:

```ts
beforeLoad: async ({ location }) => {
  const session = await authClient.getSession();
  if (!session.data?.session)
    throw redirect({
      to: '/auth/sign-in',
      search: { redirect: location.href },
    });
};
```

### API Layer

`src/lib/api.ts` exports typed namespaces: `foldersApi`, `filesApi`, `sharedLinksApi`, `auditApi`, `usersApi`, `authApi`. All use **axios** (not fetch) via a shared `request()` wrapper that validates responses with Zod schemas. Axios client configured with `withCredentials: true` and `timeout: 30_000`. Vite proxy routes `/api/*` to `:3000`. Errors throw `ApiError(status, message, errors)`.

### Upload Flow

1. Client validates file size (max 5 GB) and MIME type against `ALLOWED_MIME_TYPES` constant in `FileBrowser.tsx` — must stay in sync with `apps/api/src/modules/files/files.interfaces.ts:ALLOWED_MIME_TYPES`
2. `filesApi.initiateUpload({ name, mimeType, sizeBytes, folderId })` → `{ uploadUrl, file }`
3. `axios.put(uploadUrl, fileBlob, { headers, onUploadProgress })` — direct to S3, never through API
4. Invalidate `['files', folderId]` query on completion

### Tailwind v4 Notes

No `tailwind.config.js` — config lives entirely in `src/index.css` via `@import "tailwindcss"` + `@theme {}`. Vite plugin is `@tailwindcss/vite` (not PostCSS). Arbitrary values like `text-[13px]`, `rounded-[10px]`, `shadow-[0_4px_32px_rgba(42,37,32,0.08)]` used extensively for pixel-exact Wabi-Sabi design.

## Key Conventions

- **Module system:** ES modules throughout (`"type": "module"` in all `package.json`s). Use `.js` extensions in TypeScript imports when targeting NodeNext.
- **TypeScript:** Strict mode + `noUncheckedIndexedAccess` everywhere. Base config in `packages/typescript-config/base.json`. API overrides `declaration: false` / `declarationMap: false` — app, not library.
- **Zod v4:** Use `z.email()` top-level (not `z.string().email()`). Use `ZodType` (not `ZodSchema`). Shared `validate` middleware in `src/middlewares/validate.ts`.
- **Path alias:** `@/*` maps to `./src/*` in client app.
- **Formatting:** Prettier enforced via pre-commit hook (single quotes, 2-space indent, trailing commas, 80-char width).
- **Git hooks:** Pre-commit runs `bun lint` → `lint-staged` (Prettier on staged files) → `bun check-types`. Pre-push runs `bun format:check` → `cd apps/api && bun run test:unit && bun test src/integration/`.
