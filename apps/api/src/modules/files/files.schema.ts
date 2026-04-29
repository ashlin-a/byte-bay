import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  boolean,
  bigint,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { usersTable } from '../users/users.schema.js';
import { foldersTable } from '../folders/folders.schema.js';

export const filesTable = pgTable(
  'files',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => usersTable.id),
    folderId: uuid('folder_id').references(() => foldersTable.id),
    name: varchar('name', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 127 }),
    sizeBytes: bigint('size_bytes', { mode: 'number' }),
    // No .references() — circular dep with file_versions; enforced at DB level via migration
    currentVersionId: uuid('current_version_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    isTrashed: boolean('is_trashed').notNull().default(false),
  },
  (table) => [
    uniqueIndex('files_owner_folder_name_idx').on(
      table.ownerId,
      table.folderId,
      table.name,
    ),
    index('files_folder_id_idx').on(table.folderId),
    index('files_owner_id_idx').on(table.ownerId),
  ],
);
