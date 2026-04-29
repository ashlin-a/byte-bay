import { filesTable } from './files.schema.js';

export type File = typeof filesTable.$inferSelect;
export type InsertFileDTO = typeof filesTable.$inferInsert;
