import { eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { foldersTable } from './folders.schema.js';

export const findByOwner = async (ownerId: string) => {
  return db
    .select()
    .from(foldersTable)
    .where(eq(foldersTable.ownerId, ownerId));
};
