# Audit Events

Lists the audit trail for all write operations performed during this collection run.

**Sequence:**

1. **List Audit Events** — `GET /api/audit-events` with optional filters

**Events emitted by this collection run (in order):**

- `folder.create` — from `02-folders/01-create-folder`
- `folder.rename` — from `02-folders/04-rename-folder`
- `folder.create` — from `02-folders/05-create-child-folder`
- `folder.move` — from `02-folders/06-move-folder`
- `folder.trash` — from `02-folders/07-trash-folder`
- `file.upload` — from `03-files/01-initiate-upload`
- `file.move` — from `03-files/05-move-file`
- `file.trash` — from `06-teardown/01-trash-file` (not yet when this runs)

**Query params:**
| Param | Type | Description |
| -------- | ------------- | ---------------------------------- |
| `fileId` | UUID | Filter to events for a single file |
| `action` | string | Exact match, e.g. `file.upload` |
| `from` | ISO 8601 | Events after this timestamp |
| `to` | ISO 8601 | Events before this timestamp |
| `limit` | number 1–100 | Page size (default 50) |
| `offset` | number ≥ 0 | Pagination offset (default 0) |
