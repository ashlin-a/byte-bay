import {
  pgTable,
  uuid,
  integer,
  text,
  varchar,
  timestamp,
  bigint,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { filesTable } from '../files/files.schema.js';

export const fileVersionsTable = pgTable(
  'file_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fileId: uuid('file_id')
      .notNull()
      .references(() => filesTable.id),
    versionNumber: integer('version_number').notNull(),
    s3Key: text('s3_key').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    checksum: varchar('checksum', { length: 255 }),
    mimeType: varchar('mime_type', { length: 127 }),
    uploadedBy: text('uploaded_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('file_versions_file_id_version_idx').on(
      table.fileId,
      table.versionNumber,
    ),
    index('file_versions_file_id_idx').on(table.fileId),
  ],
);
