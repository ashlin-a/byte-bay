# ByteBay API Collection

End-to-end Bruno collection for the ByteBay REST API. Folders run in alphabetical order — the sequence is designed so each folder's outputs (vars) feed into the next.

## Prerequisites

- API server running on `http://localhost:3000` (`bun dev` from repo root)
- RustFS / MinIO running on `http://localhost:9000` (via `docker compose up`)
- `bruno/.env` file with `TEST_PASSWORD` set (copy from `.env.example`)

## Run

```bash
# Full collection
cd bruno && bunx bru run --env local

# Single folder
cd bruno && bunx bru run 02-folders --env local
```

## Folder order

| Folder            | Purpose                                     | Vars produced                     |
| ----------------- | ------------------------------------------- | --------------------------------- |
| `01-auth`         | Sign up, sign in, verify session            | `sessionCookie`, `testEmail`      |
| `02-folders`      | Folder CRUD, rename, move, cascade trash    | `folderId`, `childFolderId`       |
| `03-files`        | Upload initiation, read, download URL, move | `fileId`, `uploadUrl`             |
| `04-shared-links` | Create link, public resolve, revoke         | `sharedLinkToken`, `sharedLinkId` |
| `05-users`        | Get and update authenticated user profile   | —                                 |
| `06-audit-events` | List all write-operation audit trail        | —                                 |
| `07-teardown`     | Soft-delete file, sign out                  | —                                 |

## Auth

All authenticated requests inject the session cookie manually via:

```
Cookie: better-auth.session_token={{sessionCookie}}
```

Better Auth requires an `Origin` header on `sign-in` and `sign-out` routes or returns 403.

## Upload flow

`POST /api/files` returns `{ uploadUrl, file }`. Full flow:

1. `POST /api/files` — creates DB record, `uploadStatus = pending`
2. `PUT {uploadUrl}` (direct to S3) — upload bytes with matching `Content-Type`
3. `POST /api/files/:id/finalize` — confirms S3 object exists, sets `uploadStatus = complete`

The API never proxies file bytes. `GET /api/files` only returns files where `uploadStatus = complete`.
Bruno exercises step 1 only — steps 2–3 require real S3 bytes.
