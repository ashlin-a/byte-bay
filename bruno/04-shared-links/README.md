# Shared Links

Tests creating, resolving, and revoking public file links. Runs after `03-files`
so `fileId` points to a non-trashed file.

**Sequence:**

1. **Create Shared Link** — `POST /api/shared-links` with `fileId`, saves `sharedLinkToken` and `sharedLinkId`
2. **Resolve Shared Link** — `GET /api/shared-links/:token` — **no auth required**, returns file name, MIME type, and presigned download URL
3. **Revoke Shared Link** — `DELETE /api/shared-links/:id` — authenticated, permanently revokes the link

**Token vs ID:**

- `sharedLinkToken` — opaque string used in the public resolve URL
- `sharedLinkId` — UUID primary key used to revoke (requires auth + ownership)

**Access control:**

- `accessLevel` is currently always `view`
- Optional `expiresAt` (ISO 8601) and `maxDownloads` (1–1,000,000) limits
- After expiry or max downloads reached, resolve returns **410 Gone**
- After revocation, resolve returns **410 Gone**

**Public URL pattern:** `GET /api/shared-links/{token}` — no session cookie needed.
