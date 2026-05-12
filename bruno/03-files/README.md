# Files

Tests file upload initiation, reads, and move. Trash is deferred to `06-teardown`
so the file remains live for the shared-links section.

**Sequence:**

1. **Initiate Upload** — `POST /api/files` creates DB records, returns presigned S3 PUT URL. Saves `fileId` and `uploadUrl`
2. **List Files** — lists files with `uploadStatus = complete` (returns empty here — file is still pending)
3. **Get File** — fetches the file by `fileId` (works regardless of upload status)
4. **Get Download URL** — generates a presigned S3 GET URL for the current version
5. **Move File** — `PATCH /api/files/:id` with `{ folderId }` moves the file into the folder created in `02-folders`
6. **Finalize Upload** — `POST /api/files/:id/finalize` — returns 422 here (no real S3 bytes; documents the endpoint)
7. **List Versions** — `GET /api/files/:id/versions` — returns 501 (not yet implemented)

**Full upload flow (3 steps):**

Bruno only exercises step 1 — steps 2 and 3 require sending real bytes to S3:

1. `POST /api/files` → `{ uploadUrl, file }` — creates DB record, `uploadStatus = pending`
2. `PUT {uploadUrl}` (direct to S3) — upload bytes with matching `Content-Type`
3. `POST /api/files/:id/finalize` — `HeadObject` confirms S3 object exists, sets `uploadStatus = complete`

Until step 3 completes, `GET /api/files` returns empty — it filters to
`uploadStatus = complete`. `GET /api/files/:id`, move, and trash work regardless
of status. S3 key pattern: `{userId}/{fileId}/v1`.

**Finalize errors:**

- `404` — file not found or not owned by caller
- `422` — S3 object absent (bytes were never PUT to `uploadUrl`)

**MIME allowlist:**
`mimeType` is validated against ~36 allowed types. Blocked types (e.g.
`application/x-msdownload`) return 400.

**Move validation:**
Target folder must exist, be owned by the same user, and not be trashed.
Pass `folderId: null` to move a file back to the root level.
