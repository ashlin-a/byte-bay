import { usersTable } from './users.schema.js';

export type User = typeof usersTable.$inferSelect;
export type InsertUserDTO = typeof usersTable.$inferInsert;
