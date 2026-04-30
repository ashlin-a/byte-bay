import { z } from 'zod';
import { filesTable } from './files.schema.js';
import { fileVersionsTable } from '../file-versions/file-versions.schema.js';

export const initiateUploadSchema = z.object({
  name: z.string().min(1),
  mimeType: z.string().optional(),
  sizeBytes: z.number().int().positive(),
  folderId: z.uuid().optional(),
});

export type InitiateUploadInput = z.infer<typeof initiateUploadSchema>;
export type File = typeof filesTable.$inferSelect;
export type InsertFileDTO = typeof filesTable.$inferInsert;
export type FileVersion = typeof fileVersionsTable.$inferSelect;
