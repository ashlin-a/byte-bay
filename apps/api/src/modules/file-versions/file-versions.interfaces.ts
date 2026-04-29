import { fileVersionsTable } from './file-versions.schema.js';

export type FileVersion = typeof fileVersionsTable.$inferSelect;
export type InsertFileVersionDTO = typeof fileVersionsTable.$inferInsert;
