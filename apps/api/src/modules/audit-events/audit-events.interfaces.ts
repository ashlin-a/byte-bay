import { z } from 'zod';
import { auditEventsTable } from './audit-events.schema.js';

export type AuditEvent = typeof auditEventsTable.$inferSelect;
export type InsertAuditEventDTO = typeof auditEventsTable.$inferInsert;

export const listEventsQuerySchema = z.object({
  fileId: z.uuid().optional(),
  action: z.string().max(100).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
