import { eq } from 'drizzle-orm';
import { db } from '../../config/database.js';
import { user } from './users.schema.js';
import type { UpdateMeInput } from './users.interfaces.js';

export const getById = async (id: string) => {
  const [row] = await db.select().from(user).where(eq(user.id, id));
  return row ?? null;
};

export const updateMe = async (id: string, input: UpdateMeInput) => {
  const [row] = await db
    .update(user)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(user.id, id))
    .returning();
  return row ?? null;
};
