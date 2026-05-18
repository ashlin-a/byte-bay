import { beforeEach, describe, expect, it, mock } from 'bun:test';

// --- AWS SDK mocks -----------------------------------------------------------
mock.module('@aws-sdk/client-s3', () => ({
  PutObjectCommand: function (
    this: Record<string, unknown>,
    input: Record<string, unknown>,
  ) {
    Object.assign(this, input);
  },
  GetObjectCommand: function (
    this: Record<string, unknown>,
    input: Record<string, unknown>,
  ) {
    Object.assign(this, input);
  },
  HeadObjectCommand: function (
    this: Record<string, unknown>,
    input: Record<string, unknown>,
  ) {
    Object.assign(this, input);
  },
}));

const mockGetSignedUrl = mock(
  async () => 'https://presigned.example.com/object',
);
mock.module('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: mockGetSignedUrl,
}));

const mockS3Send = mock(async () => ({}));
mock.module('../../config/s3.js', () => ({
  s3: { send: mockS3Send },
  s3Presign: {},
  S3_BUCKET: 'test-bucket',
}));

// --- DB mocks ----------------------------------------------------------------

// db.select chain — default: returns []
const mockWhere = mock<() => Promise<unknown[]>>(() => Promise.resolve([]));
const mockFrom = mock(() => ({ where: mockWhere }));
const mockDbSelect = mock(() => ({ from: mockFrom }));

// db.update chain (top-level, with .returning) — default: returns []
const mockDbUpdateReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
const mockDbUpdateWhere = mock(() => ({ returning: mockDbUpdateReturning }));
const mockDbUpdateSet = mock(() => ({ where: mockDbUpdateWhere }));
const mockDbUpdate = mock(() => ({ set: mockDbUpdateSet }));

// tx.insert chain — default: returns []
const mockTxReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
const mockTxValues = mock(() => ({ returning: mockTxReturning }));
const mockTxInsert = mock(() => ({ values: mockTxValues }));

// tx.update chain (no .returning, just awaited) — default: resolves
const mockTxUpdateWhere = mock(() => Promise.resolve());
const mockTxUpdateSet = mock(() => ({ where: mockTxUpdateWhere }));
const mockTxUpdate = mock(() => ({ set: mockTxUpdateSet }));

const mockTx = { insert: mockTxInsert, update: mockTxUpdate };
const mockTransaction = mock(
  async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx),
);

mock.module('../../config/database.js', () => ({
  db: {
    transaction: mockTransaction,
    select: mockDbSelect,
    update: mockDbUpdate,
  },
}));

mock.module('../audit-events/audit-events.service.js', () => ({
  createEvent: mock(async () => undefined),
}));

const {
  getDownloadUrl,
  getFile,
  initiateUpload,
  listFiles,
  listTrashedFiles,
  moveFile,
  trashFile,
  finalizeUpload,
} = await import('./files.service.js');

// --- Fixtures ----------------------------------------------------------------

const now = new Date();

const mockFile = {
  id: 'file-1',
  ownerId: 'user-1',
  name: 'test.txt',
  mimeType: 'text/plain',
  sizeBytes: 1024,
  currentVersionId: 'version-1',
  folderId: null,
  isTrashed: false,
  uploadStatus: 'complete',
  createdAt: now,
  updatedAt: now,
};

const mockVersion = {
  id: 'version-1',
  fileId: 'file-1',
  versionNumber: 1,
  s3Key: 'user-1/file-1/v1',
  sizeBytes: 1024,
  checksum: null,
  mimeType: 'text/plain',
  uploadedBy: 'user-1',
  createdAt: now,
};

// Use mockClear() — preserves default implementations, only resets call counts
// and the Once queue. Do NOT use mockReset() which destroys implementations.
const clearDbMocks = () => {
  mockWhere.mockClear();
  mockFrom.mockClear();
  mockDbSelect.mockClear();
  mockDbUpdate.mockClear();
  mockDbUpdateSet.mockClear();
  mockDbUpdateWhere.mockClear();
  mockDbUpdateReturning.mockClear();
  mockS3Send.mockClear();
};

const clearTxMocks = () => {
  mockTxReturning.mockClear();
  mockTxValues.mockClear();
  mockTxInsert.mockClear();
  mockTxUpdateWhere.mockClear();
  mockTxUpdateSet.mockClear();
  mockTxUpdate.mockClear();
  mockTransaction.mockClear();
};

// --- Tests -------------------------------------------------------------------

describe('getFile', () => {
  beforeEach(clearDbMocks);

  it('returns null when file not found', async () => {
    const result = await getFile('file-1', 'user-1');
    expect(result).toBeNull();
  });

  it('returns file when found', async () => {
    mockWhere.mockResolvedValueOnce([mockFile]);
    const result = await getFile('file-1', 'user-1');
    expect(result).toEqual(mockFile);
  });
});

describe('listFiles', () => {
  beforeEach(clearDbMocks);

  it('returns empty array when no files', async () => {
    const result = await listFiles('user-1');
    expect(result).toEqual([]);
  });

  it('returns files for the user', async () => {
    mockWhere.mockResolvedValueOnce([mockFile]);
    const result = await listFiles('user-1');
    expect(result).toEqual([mockFile]);
  });
});

describe('listTrashedFiles', () => {
  beforeEach(clearDbMocks);

  it('returns empty array when no trashed files', async () => {
    const result = await listTrashedFiles('user-1');
    expect(result).toEqual([]);
  });

  it('returns trashed files for the user', async () => {
    const trashed = { ...mockFile, isTrashed: true };
    mockWhere.mockResolvedValueOnce([trashed]);
    const result = await listTrashedFiles('user-1');
    expect(result).toEqual([trashed]);
  });
});

describe('moveFile', () => {
  beforeEach(clearDbMocks);

  it('returns null when file not found', async () => {
    const result = await moveFile('file-1', 'user-1', null);
    expect(result).toBeNull();
  });

  it('returns updated file when moving to root (folderId null)', async () => {
    const moved = { ...mockFile, folderId: null };
    mockWhere.mockResolvedValueOnce([mockFile]); // file ownership check
    mockDbUpdateReturning.mockResolvedValueOnce([moved]);
    const result = await moveFile('file-1', 'user-1', null);
    expect(result).toEqual(moved);
    expect(result?.folderId).toBeNull();
  });

  it('returns updated file when moving to a folder', async () => {
    const moved = { ...mockFile, folderId: 'folder-1' };
    mockWhere.mockResolvedValueOnce([mockFile]); // file ownership check
    mockWhere.mockResolvedValueOnce([{ id: 'folder-1' }]); // folder existence check
    mockDbUpdateReturning.mockResolvedValueOnce([moved]);
    const result = await moveFile('file-1', 'user-1', 'folder-1');
    expect(result?.folderId).toBe('folder-1');
  });

  it('throws 404 error when target folder not found', async () => {
    mockWhere.mockResolvedValueOnce([mockFile]); // file found
    // folder check returns [] → not found
    let err: unknown;
    try {
      await moveFile('file-1', 'user-1', 'missing-folder');
    } catch (e) {
      err = e;
    }
    expect((err as { status?: number }).status).toBe(404);
  });
});

describe('trashFile', () => {
  beforeEach(clearDbMocks);

  it('returns null when file not found', async () => {
    const result = await trashFile('file-1', 'user-1');
    expect(result).toBeNull();
  });

  it('returns trashed file on success', async () => {
    const trashed = { ...mockFile, isTrashed: true };
    mockDbUpdateReturning.mockResolvedValueOnce([trashed]);
    const result = await trashFile('file-1', 'user-1');
    expect(result).toEqual(trashed);
    expect(result?.isTrashed).toBe(true);
  });
});

describe('getDownloadUrl', () => {
  beforeEach(() => {
    clearDbMocks();
    mockGetSignedUrl.mockClear();
  });

  it('returns null when file not found', async () => {
    const result = await getDownloadUrl('file-1', 'user-1');
    expect(result).toBeNull();
  });

  it('returns null when file has no currentVersionId', async () => {
    mockWhere.mockResolvedValueOnce([{ ...mockFile, currentVersionId: null }]);
    const result = await getDownloadUrl('file-1', 'user-1');
    expect(result).toBeNull();
  });

  it('returns null when version record not found', async () => {
    mockWhere.mockResolvedValueOnce([mockFile]); // file found
    mockWhere.mockResolvedValueOnce([]); // version not found
    const result = await getDownloadUrl('file-1', 'user-1');
    expect(result).toBeNull();
  });

  it('returns presigned URL when file and version exist', async () => {
    mockWhere.mockResolvedValueOnce([mockFile]);
    mockWhere.mockResolvedValueOnce([mockVersion]);
    const result = await getDownloadUrl('file-1', 'user-1');
    expect(result).toBe('https://presigned.example.com/object');
    expect(mockGetSignedUrl).toHaveBeenCalledTimes(1);
  });
});

describe('finalizeUpload', () => {
  beforeEach(clearDbMocks);

  it('returns finalized file on success', async () => {
    const pending = { ...mockFile, uploadStatus: 'pending' };
    const finalized = { ...mockFile, uploadStatus: 'complete' };
    mockWhere.mockResolvedValueOnce([pending]); // select file
    mockWhere.mockResolvedValueOnce([mockVersion]); // select version
    // mockS3Send resolves by default
    mockDbUpdateReturning.mockResolvedValueOnce([finalized]);
    const result = await finalizeUpload('file-1', 'user-1');
    expect(result).toEqual(finalized);
    expect(result.uploadStatus).toBe('complete');
    expect(mockS3Send).toHaveBeenCalledTimes(1);
  });

  it('throws FinalizeNotFoundError when file not found or not pending', async () => {
    // mockWhere returns [] by default — file not found
    let err: unknown;
    try {
      await finalizeUpload('file-1', 'user-1');
    } catch (e) {
      err = e;
    }
    expect((err as { status?: number }).status).toBe(404);
  });

  it('throws FinalizeNotFoundError when version record missing', async () => {
    const pending = { ...mockFile, uploadStatus: 'pending' };
    mockWhere.mockResolvedValueOnce([pending]); // file found
    // version select returns [] by default
    let err: unknown;
    try {
      await finalizeUpload('file-1', 'user-1');
    } catch (e) {
      err = e;
    }
    expect((err as { status?: number }).status).toBe(404);
  });

  it('throws FinalizeS3MissingError when object not in S3', async () => {
    const pending = { ...mockFile, uploadStatus: 'pending' };
    mockWhere.mockResolvedValueOnce([pending]);
    mockWhere.mockResolvedValueOnce([mockVersion]);
    mockS3Send.mockRejectedValueOnce(new Error('NoSuchKey'));
    let err: unknown;
    try {
      await finalizeUpload('file-1', 'user-1');
    } catch (e) {
      err = e;
    }
    expect((err as { status?: number }).status).toBe(422);
  });
});

describe('initiateUpload', () => {
  beforeEach(() => {
    clearTxMocks();
    mockGetSignedUrl.mockClear();
  });

  it('returns file and uploadUrl on success', async () => {
    mockTxReturning
      .mockResolvedValueOnce([mockFile]) // insert filesTable
      .mockResolvedValueOnce([mockVersion]); // insert fileVersionsTable

    const result = await initiateUpload(
      { name: 'test.txt', sizeBytes: 1024, mimeType: 'text/plain' },
      'user-1',
    );

    expect(result.uploadUrl).toBe('https://presigned.example.com/object');
    expect(result.file.id).toBe('file-1');
    expect(result.file.currentVersionId).toBe('version-1');
  });

  it('generates S3 key with userId/fileId/v1 pattern', async () => {
    mockTxReturning
      .mockResolvedValueOnce([mockFile])
      .mockResolvedValueOnce([mockVersion]);

    await initiateUpload({ name: 'test.txt', sizeBytes: 1024 }, 'user-1');

    const command = (
      mockGetSignedUrl.mock.calls[0] as unknown as unknown[]
    )?.[1] as { Key?: string };
    expect(command?.Key).toBe('user-1/file-1/v1');
  });
});
