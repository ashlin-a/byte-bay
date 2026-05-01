import {
  pgTable,
  text,
  uuid,
  varchar,
  timestamp,
  boolean,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

export const foldersTable = pgTable(
  'folders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id').notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    parentFolderId: uuid('parent_folder_id').references(
      (): AnyPgColumn => foldersTable.id,
    ),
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
    uniqueIndex('folders_owner_parent_name_idx').on(
      table.ownerId,
      table.parentFolderId,
      table.name,
    ),
    index('folders_owner_id_idx').on(table.ownerId),
    index('folders_parent_folder_id_idx').on(table.parentFolderId),
  ],
);
