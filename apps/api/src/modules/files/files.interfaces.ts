import { z } from 'zod';
import { filesTable } from './files.schema.js';
import { fileVersionsTable } from '../file-versions/file-versions.schema.js';

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/tiff',
  'application/pdf',
  'text/plain',
  'text/csv',
  'text/markdown',
  'text/html',
  'text/css',
  'text/javascript',
  'application/json',
  'application/javascript',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/flac',
  'audio/aac',
  'application/zip',
  'application/gzip',
  'application/x-tar',
  'application/vnd.rar',
  'application/x-7z-compressed',
  'application/octet-stream',
]);

export const initiateUploadSchema = z.object({
  name: z.string().min(1).max(255),
  mimeType: z
    .string()
    .max(127)
    .refine((v) => ALLOWED_MIME_TYPES.has(v), {
      message: 'Unsupported MIME type',
    })
    .optional(),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024 * 1024),
  folderId: z.uuid().optional(),
});

export type InitiateUploadInput = z.infer<typeof initiateUploadSchema>;

export const moveFileSchema = z.object({
  folderId: z.uuid().nullable(),
});
export type MoveFileInput = z.infer<typeof moveFileSchema>;
export type File = typeof filesTable.$inferSelect;
export type InsertFileDTO = typeof filesTable.$inferInsert;
export type FileVersion = typeof fileVersionsTable.$inferSelect;

export class FinalizeNotFoundError extends Error {
  status = 404;
  constructor() {
    super('File not found');
  }
}

export class UploadFolderNotFoundError extends Error {
  status = 404;
  constructor() {
    super('Folder not found');
  }
}

export class FinalizeS3MissingError extends Error {
  status = 422;
  constructor() {
    super('Upload not found in storage — upload the file before finalizing');
  }
}
