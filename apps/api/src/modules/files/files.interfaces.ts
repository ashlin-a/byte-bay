import { z } from 'zod';
import { filesTable } from './files.schema.js';
import { fileVersionsTable } from '../file-versions/file-versions.schema.js';

export const initiateUploadSchema = z.object({
  name: z.string().min(1).max(255),
  mimeType: z.string().max(255).optional(),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024 * 1024),
  folderId: z.uuid().optional(),
});

export type InitiateUploadInput = z.infer<typeof initiateUploadSchema>;
export type File = typeof filesTable.$inferSelect;
export type InsertFileDTO = typeof filesTable.$inferInsert;
export type FileVersion = typeof fileVersionsTable.$inferSelect;
