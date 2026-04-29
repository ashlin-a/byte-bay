import { eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { fileVersionsTable } from './file-versions.schema.js';

export const findByFileId = async (fileId: string) => {
  return db
    .select()
    .from(fileVersionsTable)
    .where(eq(fileVersionsTable.fileId, fileId));
};
