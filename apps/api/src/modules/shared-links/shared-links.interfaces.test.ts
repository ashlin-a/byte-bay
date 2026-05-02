import { describe, expect, it } from 'bun:test';
import { createSharedLinkSchema } from './shared-links.interfaces.js';

describe('createSharedLinkSchema', () => {
  const validFileId = '123e4567-e89b-12d3-a456-426614174000';

  it('accepts fileId only (accessLevel defaults to view)', () => {
    const result = createSharedLinkSchema.safeParse({ fileId: validFileId });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.accessLevel).toBe('view');
  });

  it('accepts all optional fields', () => {
    expect(
      createSharedLinkSchema.safeParse({
        fileId: validFileId,
        fileVersionId: '223e4567-e89b-12d3-a456-426614174000',
        accessLevel: 'view',
        expiresAt: '2030-01-01T00:00:00.000Z',
        maxDownloads: 5,
      }).success,
    ).toBe(true);
  });

  it('rejects non-UUID fileId', () => {
    expect(
      createSharedLinkSchema.safeParse({ fileId: 'not-a-uuid' }).success,
    ).toBe(false);
  });

  it('rejects missing fileId', () => {
    expect(createSharedLinkSchema.safeParse({}).success).toBe(false);
  });

  it('rejects non-UUID fileVersionId', () => {
    expect(
      createSharedLinkSchema.safeParse({
        fileId: validFileId,
        fileVersionId: 'bad',
      }).success,
    ).toBe(false);
  });

  it('rejects invalid accessLevel', () => {
    expect(
      createSharedLinkSchema.safeParse({
        fileId: validFileId,
        accessLevel: 'edit',
      }).success,
    ).toBe(false);
  });

  it('rejects negative maxDownloads', () => {
    expect(
      createSharedLinkSchema.safeParse({
        fileId: validFileId,
        maxDownloads: -1,
      }).success,
    ).toBe(false);
  });

  it('rejects zero maxDownloads', () => {
    expect(
      createSharedLinkSchema.safeParse({
        fileId: validFileId,
        maxDownloads: 0,
      }).success,
    ).toBe(false);
  });

  it('rejects non-integer maxDownloads', () => {
    expect(
      createSharedLinkSchema.safeParse({
        fileId: validFileId,
        maxDownloads: 2.5,
      }).success,
    ).toBe(false);
  });

  it('rejects invalid expiresAt string', () => {
    expect(
      createSharedLinkSchema.safeParse({
        fileId: validFileId,
        expiresAt: 'not-a-date',
      }).success,
    ).toBe(false);
  });
});
