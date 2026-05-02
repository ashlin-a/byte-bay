import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { auditEventsTable } from './audit-events.schema.js';
import type {
  InsertAuditEventDTO,
  ListEventsQuery,
} from './audit-events.interfaces.js';

export const createEvent = async (payload: InsertAuditEventDTO) => {
  const [event] = await db.insert(auditEventsTable).values(payload).returning();
  return event;
};

export const listEvents = async (userId: string, query: ListEventsQuery) => {
  const conditions = [eq(auditEventsTable.userId, userId)];

  if (query.fileId) conditions.push(eq(auditEventsTable.fileId, query.fileId));
  if (query.action) conditions.push(eq(auditEventsTable.action, query.action));
  if (query.from)
    conditions.push(gte(auditEventsTable.createdAt, new Date(query.from)));
  if (query.to)
    conditions.push(lte(auditEventsTable.createdAt, new Date(query.to)));

  return db
    .select()
    .from(auditEventsTable)
    .where(and(...conditions))
    .orderBy(desc(auditEventsTable.createdAt))
    .limit(query.limit)
    .offset(query.offset);
};
