import { auditEventsTable } from './audit-events.schema.js';

export type AuditEvent = typeof auditEventsTable.$inferSelect;
export type InsertAuditEventDTO = typeof auditEventsTable.$inferInsert;
