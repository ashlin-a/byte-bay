import { z } from 'zod';
import { user } from './users.schema.js';

export type User = typeof user.$inferSelect;

export const updateMeSchema = z.object({
  name: z.string().min(1).optional(),
  image: z.string().optional(),
});

export type UpdateMeInput = z.infer<typeof updateMeSchema>;
