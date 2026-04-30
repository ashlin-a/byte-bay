import { eq } from 'drizzle-orm';
import { auth } from '../../config/auth.js';
import { db } from '../../config/database.js';
import { usersTable } from '../users/users.schema.js';
import { SignUpInput } from './auth.interfaces.js';

export const findUserByEmail = async (email: string) => {
  return db.select().from(usersTable).where(eq(usersTable.email, email));
};

export class ConflictError extends Error {
  status = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export const signUpUser = async (input: SignUpInput) => {
  const existing = await findUserByEmail(input.email);
  if (existing.length > 0)
    throw new ConflictError('User already exists. Use another email.');
  return auth.api.signUpEmail({ body: input });
};
