import { db } from '../../config/database.js';
import { auditEventsTable } from './audit-events.schema.js';
import type { InsertAuditEventDTO } from './audit-events.interfaces.js';

export const createEvent = async (payload: InsertAuditEventDTO) => {
  const [event] = await db.insert(auditEventsTable).values(payload).returning();
  return event;
};
