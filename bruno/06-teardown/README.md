# Teardown

Cleans up session-scoped resources and invalidates the session. Always runs last.

**Sequence:**

1. **Trash File** — soft-deletes the file created in `03-files`. Runs before sign-out so the user is still authenticated
2. **Sign Out** — invalidates the session cookie. Requires `Origin` header

**Why trash here and not in `03-files`:**
The shared-links section (`04-shared-links`) needs to resolve a live file to generate
a presigned download URL. Trashing earlier would cause the resolve step to return
a URL for a trashed file (which still technically works, but is semantically wrong).
Deferring trash to teardown keeps the flow clean.

**Note:** Folder cleanup is not done here — the test database is ephemeral in CI
and wiped between runs. In manual testing, re-running the collection will create
new folders each time (unique timestamps prevent email conflicts; folder names may
accumulate).
