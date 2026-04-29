import { eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { usersTable } from './users.schema.js';
import type { User } from './users.interfaces.js';

export const findById = async (id: string): Promise<User | undefined> => {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, id));
  return user;
};
