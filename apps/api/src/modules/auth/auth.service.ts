import { eq } from 'drizzle-orm';
import { auth } from '../../config/auth.js';
import { db } from '../../config/database.js';
import { usersTable } from '../users/users.schema.js';
import { SignUpInput } from './auth.interfaces.js';

export const findUserByEmail = async (email: string) => {
  return db.select().from(usersTable).where(eq(usersTable.email, email));
};

export const signUpUser = async (input: SignUpInput) => {
  return auth.api.signUpEmail({ body: input });
};
