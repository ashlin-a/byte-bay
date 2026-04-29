import { foldersTable } from './folders.schema.js';

export type Folder = typeof foldersTable.$inferSelect;
export type InsertFolderDTO = typeof foldersTable.$inferInsert;
