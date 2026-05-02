import { z } from 'zod';
import { foldersTable } from './folders.schema.js';

export type Folder = typeof foldersTable.$inferSelect;
export type InsertFolderDTO = typeof foldersTable.$inferInsert;

export const createFolderSchema = z.object({
  name: z.string().min(1).max(255),
  parentFolderId: z.uuid().optional(),
});

export const renameFolderSchema = z.object({
  name: z.string().min(1).max(255),
});

export type CreateFolderInput = z.infer<typeof createFolderSchema>;
export type RenameFolderInput = z.infer<typeof renameFolderSchema>;
