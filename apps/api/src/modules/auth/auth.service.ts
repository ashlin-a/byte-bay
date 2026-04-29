import { eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { usersTable } from '../users/users.schema.js';

export const findUserByEmail = async (email: string) => {
  return db.select().from(usersTable).where(eq(usersTable.email, email));
};
