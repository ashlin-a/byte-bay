import { describe, expect, it } from 'bun:test';
import {
  initiateUploadSchema,
  ALLOWED_MIME_TYPES,
} from './files.interfaces.js';

describe('initiateUploadSchema', () => {
  const valid = { name: 'report.pdf', sizeBytes: 2048 };

  it('accepts required fields only', () => {
    expect(initiateUploadSchema.safeParse(valid).success).toBe(true);
  });

  it('accepts optional mimeType', () => {
    expect(
      initiateUploadSchema.safeParse({ ...valid, mimeType: 'application/pdf' })
        .success,
    ).toBe(true);
  });

  it('accepts optional folderId as UUID', () => {
    expect(
      initiateUploadSchema.safeParse({
        ...valid,
        folderId: '123e4567-e89b-12d3-a456-426614174000',
      }).success,
    ).toBe(true);
  });

  it('rejects empty name', () => {
    expect(initiateUploadSchema.safeParse({ ...valid, name: '' }).success).toBe(
      false,
    );
  });

  it('rejects zero sizeBytes', () => {
    expect(
      initiateUploadSchema.safeParse({ ...valid, sizeBytes: 0 }).success,
    ).toBe(false);
  });

  it('rejects negative sizeBytes', () => {
    expect(
      initiateUploadSchema.safeParse({ ...valid, sizeBytes: -1 }).success,
    ).toBe(false);
  });

  it('rejects non-integer sizeBytes', () => {
    expect(
      initiateUploadSchema.safeParse({ ...valid, sizeBytes: 1.5 }).success,
    ).toBe(false);
  });

  it('rejects non-UUID folderId', () => {
    expect(
      initiateUploadSchema.safeParse({ ...valid, folderId: 'not-a-uuid' })
        .success,
    ).toBe(false);
  });

  it('rejects missing required fields', () => {
    expect(initiateUploadSchema.safeParse({}).success).toBe(false);
  });

  it('rejects disallowed MIME type', () => {
    expect(
      initiateUploadSchema.safeParse({
        ...valid,
        mimeType: 'application/x-msdownload',
      }).success,
    ).toBe(false);
  });

  it('rejects MIME type exceeding 127 chars', () => {
    expect(
      initiateUploadSchema.safeParse({ ...valid, mimeType: 'a'.repeat(128) })
        .success,
    ).toBe(false);
  });

  it('accepts all entries in ALLOWED_MIME_TYPES', () => {
    for (const mime of ALLOWED_MIME_TYPES) {
      const result = initiateUploadSchema.safeParse({
        ...valid,
        mimeType: mime,
      });
      expect(result.success, `Expected ${mime} to pass`).toBe(true);
    }
  });
});
