ALTER TABLE "file_versions" DROP CONSTRAINT "file_versions_uploaded_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "files" DROP CONSTRAINT "files_owner_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "file_versions" ALTER COLUMN "uploaded_by" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "files" ALTER COLUMN "owner_id" SET DATA TYPE text;