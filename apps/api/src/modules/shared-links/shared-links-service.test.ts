import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { GoneError, NotFoundError } from './shared-links.interfaces.js';

// --- AWS SDK mocks -----------------------------------------------------------

mock.module('@aws-sdk/client-s3', () => ({
  GetObjectCommand: function (
    this: Record<string, unknown>,
    input: Record<string, unknown>,
  ) {
    Object.assign(this, input);
  },
}));

const mockGetSignedUrl = mock(async () => 'https://presigned.example.com/dl');
mock.module('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: mockGetSignedUrl,
}));

mock.module('../../config/s3.js', () => ({
  s3Presign: {},
  S3_BUCKET: 'test-bucket',
}));

// --- DB mocks ----------------------------------------------------------------

const mockWhere = mock<() => Promise<unknown[]>>(() => Promise.resolve([]));
const mockFrom = mock(() => ({ where: mockWhere }));
const mockDbSelect = mock(() => ({ from: mockFrom }));

const mockInsertReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
const mockInsertValues = mock(() => ({ returning: mockInsertReturning }));
const mockDbInsert = mock(() => ({ values: mockInsertValues }));

const mockUpdateReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
const mockUpdateWhere = mock(() => ({ returning: mockUpdateReturning }));
const mockUpdateSet = mock(() => ({ where: mockUpdateWhere }));
const mockDbUpdate = mock(() => ({ set: mockUpdateSet }));

mock.module('../../config/database.js', () => ({
  db: {
    select: mockDbSelect,
    insert: mockDbInsert,
    update: mockDbUpdate,
  },
}));

mock.module('../audit-events/audit-events.service.js', () => ({
  createEvent: mock(async () => undefined),
  listEvents: mock(async () => []),
}));

const { findByToken, createSharedLink, resolveLink, revokeLink } =
  await import('./shared-links.service.js');

// --- Fixtures ----------------------------------------------------------------

const now = new Date();
const future = new Date(Date.now() + 86_400_000);
const past = new Date(Date.now() - 86_400_000);

const mockLink = {
  id: 'link-1',
  fileId: 'file-1',
  fileVersionId: null,
  createdBy: 'user-1',
  token: 'tok-abc',
  accessLevel: 'view' as const,
  expiresAt: null,
  maxDownloads: null,
  downloadCount: 0,
  isRevoked: false,
  createdAt: now,
};

const mockFile = {
  id: 'file-1',
  ownerId: 'user-1',
  name: 'report.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 2048,
  currentVersionId: 'version-1',
  folderId: null,
  isTrashed: false,
  createdAt: now,
  updatedAt: now,
};

const mockVersion = {
  id: 'version-1',
  fileId: 'file-1',
  versionNumber: 1,
  s3Key: 'user-1/file-1/v1',
  sizeBytes: 2048,
  checksum: null,
  mimeType: 'application/pdf',
  uploadedBy: 'user-1',
  createdAt: now,
};

const clearSelectMocks = () => {
  mockWhere.mockClear();
  mockFrom.mockClear();
  mockDbSelect.mockClear();
};

const clearInsertMocks = () => {
  mockInsertReturning.mockClear();
  mockInsertValues.mockClear();
  mockDbInsert.mockClear();
};

const clearUpdateMocks = () => {
  mockUpdateReturning.mockClear();
  mockUpdateWhere.mockClear();
  mockUpdateSet.mockClear();
  mockDbUpdate.mockClear();
};

// --- Tests -------------------------------------------------------------------

describe('findByToken', () => {
  beforeEach(clearSelectMocks);

  it('returns undefined when not found', async () => {
    const result = await findByToken('tok-xyz');
    expect(result).toBeUndefined();
  });

  it('returns link when found', async () => {
    mockWhere.mockResolvedValueOnce([mockLink]);
    const result = await findByToken('tok-abc');
    expect(result).toEqual(mockLink);
  });
});

describe('createSharedLink', () => {
  beforeEach(() => {
    clearSelectMocks();
    clearInsertMocks();
  });

  it('throws NotFoundError when file not owned by user', async () => {
    // select returns [] — file not found
    await expect(
      createSharedLink('user-1', {
        fileId: '123e4567-e89b-12d3-a456-426614174000',
        accessLevel: 'view',
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('returns created link', async () => {
    mockWhere.mockResolvedValueOnce([mockFile]); // file ownership check
    mockInsertReturning.mockResolvedValueOnce([mockLink]);

    const result = await createSharedLink('user-1', {
      fileId: 'file-1',
      accessLevel: 'view',
    });
    expect(result).toEqual(mockLink);
  });
});

describe('resolveLink', () => {
  beforeEach(() => {
    clearSelectMocks();
    clearUpdateMocks();
    mockGetSignedUrl.mockClear();
  });

  it('returns null when token not found', async () => {
    const result = await resolveLink('unknown-token');
    expect(result).toBeNull();
  });

  it('throws GoneError when link is revoked', async () => {
    mockWhere.mockResolvedValueOnce([{ ...mockLink, isRevoked: true }]);
    await expect(resolveLink('tok-abc')).rejects.toBeInstanceOf(GoneError);
  });

  it('throws GoneError when link has expired', async () => {
    mockWhere.mockResolvedValueOnce([{ ...mockLink, expiresAt: past }]);
    await expect(resolveLink('tok-abc')).rejects.toBeInstanceOf(GoneError);
  });

  it('throws GoneError when download limit reached', async () => {
    mockWhere.mockResolvedValueOnce([
      { ...mockLink, maxDownloads: 3, downloadCount: 3 },
    ]);
    await expect(resolveLink('tok-abc')).rejects.toBeInstanceOf(GoneError);
  });

  it('returns fileName, mimeType, downloadUrl on success', async () => {
    mockWhere.mockResolvedValueOnce([mockLink]); // findByToken
    mockWhere.mockResolvedValueOnce([mockFile]); // file select
    mockWhere.mockResolvedValueOnce([mockVersion]); // version select

    const result = await resolveLink('tok-abc');

    expect(result?.fileName).toBe('report.pdf');
    expect(result?.mimeType).toBe('application/pdf');
    expect(result?.downloadUrl).toBe('https://presigned.example.com/dl');
    expect(mockGetSignedUrl).toHaveBeenCalledTimes(1);
  });

  it('uses link.fileVersionId over file.currentVersionId when set', async () => {
    const linkWithVersion = { ...mockLink, fileVersionId: 'version-2' };
    mockWhere.mockResolvedValueOnce([linkWithVersion]);
    mockWhere.mockResolvedValueOnce([mockFile]);
    mockWhere.mockResolvedValueOnce([{ ...mockVersion, id: 'version-2' }]);

    const result = await resolveLink('tok-abc');
    expect(result).not.toBeNull();
  });
});

describe('revokeLink', () => {
  beforeEach(clearUpdateMocks);

  it('returns null when not found', async () => {
    const result = await revokeLink('link-1', 'user-1');
    expect(result).toBeNull();
  });

  it('returns revoked link', async () => {
    const revoked = { ...mockLink, isRevoked: true };
    mockUpdateReturning.mockResolvedValueOnce([revoked]);
    const result = await revokeLink('link-1', 'user-1');
    expect(result?.isRevoked).toBe(true);
  });
});
