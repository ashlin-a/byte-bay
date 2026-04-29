import { eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { filesTable } from './files.schema.js';

export const findByOwner = async (ownerId: string) => {
  return db.select().from(filesTable).where(eq(filesTable.ownerId, ownerId));
};
