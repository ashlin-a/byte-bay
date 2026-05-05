# Folders

Tests the full folder lifecycle. Runs before files so that `folderId` is available
as a move target in the files section.

**Sequence:**

1. **Create Folder** — creates `My Documents` at root, saves `folderId`
2. **List Folders** — lists all non-trashed folders (expects at least 1)
3. **Get Folder** — fetches the folder by `folderId`
4. **Rename Folder** — PATCH with `{ name }` → renames to `Work`
5. **Create Child Folder** — creates `Archive` nested inside `folderId`, saves `childFolderId`
6. **Move Folder** — PATCH with `{ parentFolderId: null }` → moves child back to root
7. **Trash Folder** — soft-deletes `childFolderId` (cascade trash via recursive CTE)

**Why trash child but not parent:**
The parent folder (`folderId`) must stay alive so step `03-files/05-move-file` can
move a file into it. Only the child is trashed here to test cascade behaviour.

**PATCH dispatch logic:**
The single `PATCH /api/folders/:id` endpoint handles both rename and move:

- `{ name }` → rename
- `{ parentFolderId }` → move (null = move to root)
- Both fields together → rename takes precedence (name branch runs first)
- Neither field → 400

**Circular move protection:**
Moving a folder into its own subtree returns 400. The service uses a recursive CTE
to compute the full subtree before attempting the update.
