import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { and, eq } from 'drizzle-orm';
import { s3, s3Presign, S3_BUCKET } from '../../config/s3.js';
import { db } from '../../config/database.js';
import { createEvent } from '../audit-events/audit-events.service.js';
import { fileVersionsTable } from '../file-versions/file-versions.schema.js';
import { foldersTable } from '../folders/folders.schema.js';
import { filesTable } from './files.schema.js';
import {
  FinalizeNotFoundError,
  FinalizeS3MissingError,
  InitiateUploadInput,
  MoveFileInput,
  UploadFolderNotFoundError,
} from './files.interfaces.js';
import { NotFoundError } from '../../utils/errors.js';

const PRESIGNED_TTL = Math.min(
  parseInt(process.env.PRESIGNED_URL_TTL ?? '3600', 10),
  3600,
);

export const initiateUpload = async (
  input: InitiateUploadInput,
  userId: string,
) => {
  const result = await db.transaction(async (tx) => {
    if (input.folderId) {
      const [folder] = await tx
        .select({ id: foldersTable.id })
        .from(foldersTable)
        .where(
          and(
            eq(foldersTable.id, input.folderId),
            eq(foldersTable.ownerId, userId),
            eq(foldersTable.isTrashed, false),
          ),
        );
      if (!folder) throw new UploadFolderNotFoundError();
    }

    const [file] = await tx
      .insert(filesTable)
      .values({
        ownerId: userId,
        folderId: input.folderId ?? null,
        name: input.name,
        mimeType: input.mimeType ?? null,
        sizeBytes: input.sizeBytes,
        uploadStatus: 'pending',
      })
      .returning();

    const s3Key = `${userId}/${file!.id}/v1`;

    const [version] = await tx
      .insert(fileVersionsTable)
      .values({
        fileId: file!.id,
        versionNumber: 1,
        s3Key,
        sizeBytes: input.sizeBytes,
        mimeType: input.mimeType ?? null,
        uploadedBy: userId,
      })
      .returning();

    await tx
      .update(filesTable)
      .set({ currentVersionId: version!.id })
      .where(eq(filesTable.id, file!.id));

    const uploadUrl = await getSignedUrl(
      s3Presign,
      new PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: s3Key,
        ContentType: input.mimeType,
        ContentLength: input.sizeBytes,
      }),
      { expiresIn: PRESIGNED_TTL },
    );

    return { file: { ...file!, currentVersionId: version!.id }, uploadUrl };
  });
  await createEvent({
    userId,
    action: 'file.upload',
    fileId: result.file.id,
    metadata: { name: result.file.name, sizeBytes: result.file.sizeBytes },
  });
  return result;
};

export const getDownloadUrl = async (fileId: string, userId: string) => {
  const [file] = await db
    .select()
    .from(filesTable)
    .where(and(eq(filesTable.id, fileId), eq(filesTable.ownerId, userId)));

  if (!file?.currentVersionId) return null;

  const [version] = await db
    .select()
    .from(fileVersionsTable)
    .where(eq(fileVersionsTable.id, file.currentVersionId));

  if (!version) return null;

  return getSignedUrl(
    s3Presign,
    new GetObjectCommand({
      Bucket: S3_BUCKET,
      Key: version.s3Key,
      ResponseContentDisposition: `attachment; filename="${file.name.replace(/["\r\n\\]/g, '').slice(0, 255)}"`,
    }),
    { expiresIn: PRESIGNED_TTL },
  );
};

export const listFiles = async (userId: string, folderId?: string) => {
  if (folderId) {
    const [folder] = await db
      .select({ id: foldersTable.id })
      .from(foldersTable)
      .where(
        and(
          eq(foldersTable.id, folderId),
          eq(foldersTable.ownerId, userId),
          eq(foldersTable.isTrashed, false),
        ),
      );
    if (!folder) return [];
  }

  const conditions = [
    eq(filesTable.ownerId, userId),
    eq(filesTable.isTrashed, false),
    eq(filesTable.uploadStatus, 'complete'),
  ];
  if (folderId) conditions.push(eq(filesTable.folderId, folderId));
  return db
    .select()
    .from(filesTable)
    .where(and(...conditions));
};

export const listTrashedFiles = async (userId: string) => {
  return db
    .select()
    .from(filesTable)
    .where(
      and(
        eq(filesTable.ownerId, userId),
        eq(filesTable.isTrashed, true),
        eq(filesTable.uploadStatus, 'complete'),
      ),
    );
};

export const finalizeUpload = async (fileId: string, userId: string) => {
  const [pending] = await db
    .select()
    .from(filesTable)
    .where(
      and(
        eq(filesTable.id, fileId),
        eq(filesTable.ownerId, userId),
        eq(filesTable.uploadStatus, 'pending'),
      ),
    );
  if (!pending) throw new FinalizeNotFoundError();

  const [version] = await db
    .select()
    .from(fileVersionsTable)
    .where(eq(fileVersionsTable.id, pending.currentVersionId!));
  if (!version) throw new FinalizeNotFoundError();

  try {
    await s3.send(
      new HeadObjectCommand({ Bucket: S3_BUCKET, Key: version.s3Key }),
    );
  } catch {
    throw new FinalizeS3MissingError();
  }

  const [file] = await db
    .update(filesTable)
    .set({ uploadStatus: 'complete' })
    .where(eq(filesTable.id, fileId))
    .returning();
  if (!file) throw new FinalizeNotFoundError();
  return file;
};

export const getFile = async (fileId: string, userId: string) => {
  const [file] = await db
    .select()
    .from(filesTable)
    .where(and(eq(filesTable.id, fileId), eq(filesTable.ownerId, userId)));
  return file ?? null;
};

export const moveFile = async (
  fileId: string,
  userId: string,
  folderId: MoveFileInput['folderId'],
) => {
  const [file] = await db
    .select()
    .from(filesTable)
    .where(and(eq(filesTable.id, fileId), eq(filesTable.ownerId, userId)));

  if (!file) return null;

  if (folderId !== null) {
    const [folder] = await db
      .select()
      .from(foldersTable)
      .where(
        and(
          eq(foldersTable.id, folderId),
          eq(foldersTable.ownerId, userId),
          eq(foldersTable.isTrashed, false),
        ),
      );
    if (!folder) throw new NotFoundError('Target folder not found');
  }

  const [updated] = await db
    .update(filesTable)
    .set({ folderId })
    .where(and(eq(filesTable.id, fileId), eq(filesTable.ownerId, userId)))
    .returning();

  if (updated)
    await createEvent({
      userId,
      action: 'file.move',
      fileId,
      metadata: { folderId },
    });

  return updated ?? null;
};

export const trashFile = async (fileId: string, userId: string) => {
  const [file] = await db
    .update(filesTable)
    .set({ isTrashed: true })
    .where(and(eq(filesTable.id, fileId), eq(filesTable.ownerId, userId)))
    .returning();
  if (file)
    await createEvent({ userId, action: 'file.trash', fileId: file.id });
  return file ?? null;
};
