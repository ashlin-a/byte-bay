import { z } from 'zod';
import { foldersTable } from './folders.schema.js';

export type Folder = typeof foldersTable.$inferSelect;
export type InsertFolderDTO = typeof foldersTable.$inferInsert;

export class CircularMoveError extends Error {
  status = 400;
  constructor() {
    super('Cannot move a folder into its own subtree');
  }
}

export class ParentFolderNotFoundError extends Error {
  status = 404;
  constructor() {
    super('Parent folder not found');
  }
}

export const listFoldersQuerySchema = z.object({
  parentFolderId: z.uuid().optional(),
});

export const createFolderSchema = z.object({
  name: z.string().min(1).max(255),
  parentFolderId: z.uuid().optional(),
});

export const renameFolderSchema = z.object({
  name: z.string().min(1).max(255),
});

export const updateFolderSchema = z
  .object({
    name: z.string().min(1).max(255).optional(),
    parentFolderId: z.uuid().nullable().optional(),
  })
  .refine((d) => d.name !== undefined || d.parentFolderId !== undefined, {
    message: 'Provide at least one of name or parentFolderId',
  });

export type CreateFolderInput = z.infer<typeof createFolderSchema>;
export type RenameFolderInput = z.infer<typeof renameFolderSchema>;
export type UpdateFolderInput = z.infer<typeof updateFolderSchema>;
