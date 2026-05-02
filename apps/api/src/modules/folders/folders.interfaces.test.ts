import { describe, expect, it } from 'bun:test';
import {
  createFolderSchema,
  renameFolderSchema,
} from './folders.interfaces.js';

describe('createFolderSchema', () => {
  it('accepts name only', () => {
    expect(createFolderSchema.safeParse({ name: 'Work' }).success).toBe(true);
  });

  it('accepts name with valid UUID parentFolderId', () => {
    expect(
      createFolderSchema.safeParse({
        name: 'Work',
        parentFolderId: '123e4567-e89b-12d3-a456-426614174000',
      }).success,
    ).toBe(true);
  });

  it('rejects empty name', () => {
    expect(createFolderSchema.safeParse({ name: '' }).success).toBe(false);
  });

  it('rejects missing name', () => {
    expect(createFolderSchema.safeParse({}).success).toBe(false);
  });

  it('rejects non-UUID parentFolderId', () => {
    expect(
      createFolderSchema.safeParse({
        name: 'Work',
        parentFolderId: 'not-a-uuid',
      }).success,
    ).toBe(false);
  });
});

describe('renameFolderSchema', () => {
  it('accepts valid name', () => {
    expect(renameFolderSchema.safeParse({ name: 'New Name' }).success).toBe(
      true,
    );
  });

  it('rejects empty name', () => {
    expect(renameFolderSchema.safeParse({ name: '' }).success).toBe(false);
  });

  it('rejects missing name', () => {
    expect(renameFolderSchema.safeParse({}).success).toBe(false);
  });
});
