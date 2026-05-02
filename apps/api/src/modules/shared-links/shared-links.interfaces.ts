import { z } from 'zod';
import { sharedLinksTable } from './shared-links.schema.js';

export type SharedLink = typeof sharedLinksTable.$inferSelect;
export type InsertSharedLinkDTO = typeof sharedLinksTable.$inferInsert;

export class NotFoundError extends Error {
  status = 404;
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class GoneError extends Error {
  status = 410;
  constructor(message: string) {
    super(message);
    this.name = 'GoneError';
  }
}

export const createSharedLinkSchema = z.object({
  fileId: z.uuid(),
  fileVersionId: z.uuid().optional(),
  accessLevel: z.enum(['view']).default('view'),
  expiresAt: z.iso.datetime().optional(),
  maxDownloads: z.number().int().min(1).max(1_000_000).optional(),
});

export type CreateSharedLinkInput = z.infer<typeof createSharedLinkSchema>;
