import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  bigserial,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';
import { usersTable } from '../users/users.schema.js';
import { filesTable } from '../files/files.schema.js';
import { fileVersionsTable } from '../file-versions/file-versions.schema.js';

export const auditEventsTable = pgTable(
  'audit_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id').references(() => usersTable.id),
    action: varchar('action', { length: 100 }).notNull(),
    fileId: uuid('file_id').references(() => filesTable.id),
    fileVersionId: uuid('file_version_id').references(
      () => fileVersionsTable.id,
    ),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('audit_events_user_id_idx').on(table.userId),
    index('audit_events_file_id_idx').on(table.fileId),
    index('audit_events_created_at_idx').on(table.createdAt),
  ],
);
