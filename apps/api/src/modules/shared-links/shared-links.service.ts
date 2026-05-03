import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { and, eq, sql } from 'drizzle-orm';
import { s3Presign, S3_BUCKET } from '../../config/s3.js';
import { db } from '../../config/database.js';
import { createEvent } from '../audit-events/audit-events.service.js';
import { filesTable } from '../files/files.schema.js';
import { fileVersionsTable } from '../file-versions/file-versions.schema.js';
import { sharedLinksTable } from './shared-links.schema.js';
import {
  GoneError,
  NotFoundError,
  type CreateSharedLinkInput,
} from './shared-links.interfaces.js';

export { GoneError, NotFoundError };

const PRESIGNED_TTL = parseInt(process.env.PRESIGNED_URL_TTL ?? '3600', 10);

export const findByToken = async (token: string) => {
  const [link] = await db
    .select()
    .from(sharedLinksTable)
    .where(eq(sharedLinksTable.token, token));
  return link;
};

export const createSharedLink = async (
  userId: string,
  input: CreateSharedLinkInput,
) => {
  const [file] = await db
    .select()
    .from(filesTable)
    .where(
      and(eq(filesTable.id, input.fileId), eq(filesTable.ownerId, userId)),
    );
  if (!file) throw new NotFoundError('File not found');

  const token = crypto.randomUUID();

  const [link] = await db
    .insert(sharedLinksTable)
    .values({
      fileId: input.fileId,
      fileVersionId: input.fileVersionId ?? null,
      createdBy: userId,
      token,
      accessLevel: input.accessLevel,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      maxDownloads: input.maxDownloads ?? null,
    })
    .returning();

  await createEvent({
    userId,
    action: 'shared-link.create',
    fileId: input.fileId,
    metadata: { linkId: link!.id },
  });
  return link!;
};

export const resolveLink = async (token: string) => {
  const link = await findByToken(token);
  if (!link) return null;

  if (link.isRevoked) throw new GoneError('This link has been revoked');
  if (link.expiresAt && link.expiresAt < new Date())
    throw new GoneError('This link has expired');
  if (link.maxDownloads !== null && link.downloadCount >= link.maxDownloads)
    throw new GoneError('Download limit reached');

  const [file] = await db
    .select()
    .from(filesTable)
    .where(eq(filesTable.id, link.fileId));
  if (!file) throw new GoneError('File no longer exists');

  const versionId = link.fileVersionId ?? file.currentVersionId;
  if (!versionId) throw new GoneError('File has no version');

  const [version] = await db
    .select()
    .from(fileVersionsTable)
    .where(eq(fileVersionsTable.id, versionId));
  if (!version) throw new GoneError('File version not found');

  const safeName = file.name.replace(/["\r\n\\]/g, '').slice(0, 255);
  const downloadUrl = await getSignedUrl(
    s3Presign,
    new GetObjectCommand({
      Bucket: S3_BUCKET,
      Key: version.s3Key,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
    }),
    { expiresIn: PRESIGNED_TTL },
  );

  await db
    .update(sharedLinksTable)
    .set({ downloadCount: sql`${sharedLinksTable.downloadCount} + 1` })
    .where(eq(sharedLinksTable.id, link.id));

  await createEvent({
    userId: null,
    action: 'shared-link.resolve',
    fileId: link.fileId,
    metadata: { token },
  });

  return {
    fileName: file.name,
    mimeType: version.mimeType ?? null,
    downloadUrl,
  };
};

export const revokeLink = async (id: string, userId: string) => {
  const [link] = await db
    .update(sharedLinksTable)
    .set({ isRevoked: true })
    .where(
      and(eq(sharedLinksTable.id, id), eq(sharedLinksTable.createdBy, userId)),
    )
    .returning();
  if (link)
    await createEvent({
      userId,
      action: 'shared-link.revoke',
      metadata: { linkId: id },
    });
  return link ?? null;
};
