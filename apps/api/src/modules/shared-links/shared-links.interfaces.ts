import { sharedLinksTable } from './shared-links.schema.js';

export type SharedLink = typeof sharedLinksTable.$inferSelect;
export type InsertSharedLinkDTO = typeof sharedLinksTable.$inferInsert;
