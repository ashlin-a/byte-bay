import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { createEvent } from '../audit-events/audit-events.service.js';
import { filesTable } from '../files/files.schema.js';
import { foldersTable } from './folders.schema.js';
import {
  CircularMoveError,
  ParentFolderNotFoundError,
  type CreateFolderInput,
} from './folders.interfaces.js';
import { NotFoundError } from '../../utils/errors.js';

export const listFolders = async (ownerId: string, parentFolderId?: string) => {
  const conditions = [
    eq(foldersTable.ownerId, ownerId),
    eq(foldersTable.isTrashed, false),
  ];
  if (parentFolderId !== undefined) {
    conditions.push(eq(foldersTable.parentFolderId, parentFolderId));
  }
  return db
    .select()
    .from(foldersTable)
    .where(and(...conditions));
};

export const listTrashedFolders = async (ownerId: string) => {
  return db
    .select()
    .from(foldersTable)
    .where(
      and(eq(foldersTable.ownerId, ownerId), eq(foldersTable.isTrashed, true)),
    );
};

export const createFolder = async (
  ownerId: string,
  input: CreateFolderInput,
) => {
  if (input.parentFolderId) {
    const [parent] = await db
      .select({ id: foldersTable.id })
      .from(foldersTable)
      .where(
        and(
          eq(foldersTable.id, input.parentFolderId),
          eq(foldersTable.ownerId, ownerId),
          eq(foldersTable.isTrashed, false),
        ),
      );
    if (!parent) throw new ParentFolderNotFoundError();
  }

  const [folder] = await db
    .insert(foldersTable)
    .values({
      ownerId,
      name: input.name,
      parentFolderId: input.parentFolderId ?? null,
    })
    .returning();
  await createEvent({
    userId: ownerId,
    action: 'folder.create',
    metadata: { folderId: folder!.id, name: input.name },
  });
  return folder!;
};

export const getFolder = async (id: string, ownerId: string) => {
  const [folder] = await db
    .select()
    .from(foldersTable)
    .where(and(eq(foldersTable.id, id), eq(foldersTable.ownerId, ownerId)));
  return folder ?? null;
};

export const renameFolder = async (
  id: string,
  ownerId: string,
  name: string,
) => {
  const [folder] = await db
    .update(foldersTable)
    .set({ name })
    .where(and(eq(foldersTable.id, id), eq(foldersTable.ownerId, ownerId)))
    .returning();
  if (folder)
    await createEvent({
      userId: ownerId,
      action: 'folder.rename',
      metadata: { folderId: id, name },
    });
  return folder ?? null;
};

export const moveFolder = async (
  id: string,
  ownerId: string,
  parentFolderId: string | null,
) => {
  const [folder] = await db
    .select()
    .from(foldersTable)
    .where(and(eq(foldersTable.id, id), eq(foldersTable.ownerId, ownerId)));

  if (!folder) return null;

  if (parentFolderId !== null) {
    const [target] = await db
      .select()
      .from(foldersTable)
      .where(
        and(
          eq(foldersTable.id, parentFolderId),
          eq(foldersTable.ownerId, ownerId),
          eq(foldersTable.isTrashed, false),
        ),
      );
    if (!target) throw new NotFoundError('Target folder not found');

    const rows = await db.execute<{ id: string }>(sql`
      WITH RECURSIVE subtree AS (
        SELECT id FROM folders WHERE id = ${id} AND owner_id = ${ownerId}
        UNION ALL
        SELECT f.id FROM folders f
        INNER JOIN subtree s ON f.parent_folder_id = s.id
        WHERE f.owner_id = ${ownerId}
      )
      SELECT id FROM subtree
    `);
    const subtreeIds = new Set(rows.map((r: { id: string }) => r.id));
    if (subtreeIds.has(parentFolderId)) throw new CircularMoveError();
  }

  const [updated] = await db
    .update(foldersTable)
    .set({ parentFolderId })
    .where(and(eq(foldersTable.id, id), eq(foldersTable.ownerId, ownerId)))
    .returning();

  if (updated)
    await createEvent({
      userId: ownerId,
      action: 'folder.move',
      metadata: { folderId: id, parentFolderId },
    });

  return updated ?? null;
};

export const trashFolder = async (id: string, ownerId: string) => {
  const [folder] = await db
    .select()
    .from(foldersTable)
    .where(and(eq(foldersTable.id, id), eq(foldersTable.ownerId, ownerId)));

  if (!folder) return null;

  const rows = await db.execute<{ id: string }>(sql`
    WITH RECURSIVE subtree AS (
      SELECT id FROM folders WHERE id = ${id} AND owner_id = ${ownerId}
      UNION ALL
      SELECT f.id FROM folders f
      INNER JOIN subtree s ON f.parent_folder_id = s.id
      WHERE f.owner_id = ${ownerId}
    )
    SELECT id FROM subtree
  `);

  const folderIds = rows.map((r: { id: string }) => r.id);

  await db
    .update(foldersTable)
    .set({ isTrashed: true })
    .where(inArray(foldersTable.id, folderIds));

  await db
    .update(filesTable)
    .set({ isTrashed: true })
    .where(inArray(filesTable.folderId, folderIds));

  await createEvent({
    userId: ownerId,
    action: 'folder.trash',
    metadata: { folderId: id },
  });

  return { ...folder, isTrashed: true };
};
