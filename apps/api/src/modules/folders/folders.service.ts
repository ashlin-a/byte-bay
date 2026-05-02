import { and, eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { foldersTable } from './folders.schema.js';
import type { CreateFolderInput } from './folders.interfaces.js';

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

export const createFolder = async (
  ownerId: string,
  input: CreateFolderInput,
) => {
  const [folder] = await db
    .insert(foldersTable)
    .values({
      ownerId,
      name: input.name,
      parentFolderId: input.parentFolderId ?? null,
    })
    .returning();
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
  return folder ?? null;
};

export const trashFolder = async (id: string, ownerId: string) => {
  const [folder] = await db
    .update(foldersTable)
    .set({ isTrashed: true })
    .where(and(eq(foldersTable.id, id), eq(foldersTable.ownerId, ownerId)))
    .returning();
  return folder ?? null;
};
