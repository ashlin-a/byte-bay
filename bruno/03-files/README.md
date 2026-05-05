# Files

Tests file upload initiation, reads, and move. Trash is deferred to `06-teardown`
so the file remains live for the shared-links section.

**Sequence:**

1. **Initiate Upload** — `POST /api/files` creates DB records, returns presigned S3 PUT URL. Saves `fileId` and `uploadUrl`
2. **List Files** — lists non-trashed files for the user
3. **Get File** — fetches the file by `fileId`
4. **Get Download URL** — generates a presigned S3 GET URL for the current version
5. **Move File** — `PATCH /api/files/:id` with `{ folderId }` moves the file into the folder created in `02-folders`

**Upload flow:**
`POST /api/files` never receives the actual bytes — it creates the DB record and
returns a presigned PUT URL. To complete the upload, send a `PUT` to `uploadUrl`
with the file bytes and a matching `Content-Type` header. The S3 key pattern is
`{userId}/{fileId}/v1`.

**MIME allowlist:**
`mimeType` is validated against ~36 allowed types. Blocked types (e.g.
`application/x-msdownload`) return 400.

**Move validation:**
Target folder must exist, be owned by the same user, and not be trashed.
Pass `folderId: null` to move a file back to the root level.
