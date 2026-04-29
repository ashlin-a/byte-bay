import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  boolean,
  integer,
  index,
  uniqueIndex,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { filesTable } from '../files/files.schema.js';
import { fileVersionsTable } from '../file-versions/file-versions.schema.js';
import { usersTable } from '../users/users.schema.js';

export const accessLevelEnum = pgEnum('access_level', ['view']);

export const sharedLinksTable = pgTable(
  'shared_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fileId: uuid('file_id')
      .notNull()
      .references(() => filesTable.id),
    fileVersionId: uuid('file_version_id').references(
      () => fileVersionsTable.id,
    ),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => usersTable.id),
    token: varchar('token', { length: 255 }).notNull(),
    accessLevel: accessLevelEnum('access_level').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    maxDownloads: integer('max_downloads'),
    downloadCount: integer('download_count').notNull().default(0),
    isRevoked: boolean('is_revoked').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('shared_links_token_idx').on(table.token),
    index('shared_links_file_id_idx').on(table.fileId),
    index('shared_links_created_by_idx').on(table.createdBy),
  ],
);
