import { eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { sharedLinksTable } from './shared-links.schema.js';

export const findByToken = async (token: string) => {
  const [link] = await db
    .select()
    .from(sharedLinksTable)
    .where(eq(sharedLinksTable.token, token));
  return link;
};
