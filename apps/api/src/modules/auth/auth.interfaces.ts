import { z } from 'zod';
export { ConflictError } from '../../utils/errors.js';

export const signUpSchema = z.object({
  name: z.string().min(1).max(255),
  email: z.email().max(254),
  password: z.string().min(8).max(128),
});

export const signInSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
