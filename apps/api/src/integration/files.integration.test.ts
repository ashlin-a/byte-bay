import { beforeEach, describe, expect, it } from 'bun:test';
import request from 'supertest';
import {
  app,
  mockDbFrom,
  mockDbSelect,
  mockDbUpdate,
  mockDbUpdateReturning,
  mockDbUpdateSet,
  mockDbUpdateWhere,
  mockDbWhere,
  mockGetSession,
  mockGetSignedUrl,
  mockTransaction,
  mockTxInsert,
  mockTxReturning,
  mockTxUpdate,
  mockTxUpdateSet,
  mockTxUpdateWhere,
  mockTxValues,
} from './setup.js';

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

const mockSession = {
  user: { id: 'user-1', email: 'test@example.com', name: 'Test' },
  session: { id: 'session-1', userId: 'user-1' },
};

// --- Helpers -----------------------------------------------------------------

const clearDbMocks = () => {
  mockDbWhere.mockClear();
  mockDbFrom.mockClear();
  mockDbSelect.mockClear();
  mockDbUpdate.mockClear();
  mockDbUpdateSet.mockClear();
  mockDbUpdateWhere.mockClear();
  mockDbUpdateReturning.mockClear();
};

const clearTxMocks = () => {
  mockTransaction.mockClear();
  mockTxInsert.mockClear();
  mockTxValues.mockClear();
  mockTxReturning.mockClear();
  mockTxUpdate.mockClear();
  mockTxUpdateSet.mockClear();
  mockTxUpdateWhere.mockClear();
};

// All files routes require auth — set a default session before each test.
// Tests that need 401 override with mockResolvedValueOnce(null).
const setupAuth = () => {
  mockGetSession.mockResolvedValue(mockSession);
};

// --- GET /api/files ----------------------------------------------------------

describe('GET /api/files', () => {
  beforeEach(() => {
    mockGetSession.mockClear();
    clearDbMocks();
    setupAuth();
  });

  it('401 when unauthenticated', async () => {
    mockGetSession.mockResolvedValueOnce(null);

    const res = await request(app).get('/api/files');

    expect(res.status).toBe(401);
  });

  it('200 with empty array when no files', async () => {
    const res = await request(app).get('/api/files');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });

  it('200 with file list', async () => {
    mockDbWhere.mockResolvedValueOnce([mockFile]);

    const res = await request(app).get('/api/files');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe('file-1');
  });
});

// --- POST /api/files ---------------------------------------------------------

describe('POST /api/files', () => {
  beforeEach(() => {
    mockGetSession.mockClear();
    clearTxMocks();
    mockGetSignedUrl.mockClear();
    setupAuth();
  });

  it('401 when unauthenticated', async () => {
    mockGetSession.mockResolvedValueOnce(null);

    const res = await request(app)
      .post('/api/files')
      .send({ name: 'file.txt', sizeBytes: 1024 });

    expect(res.status).toBe(401);
  });

  it('400 when name is missing', async () => {
    const res = await request(app).post('/api/files').send({ sizeBytes: 1024 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 when sizeBytes is zero', async () => {
    const res = await request(app)
      .post('/api/files')
      .send({ name: 'file.txt', sizeBytes: 0 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 when folderId is not a valid UUID', async () => {
    const res = await request(app)
      .post('/api/files')
      .send({ name: 'file.txt', sizeBytes: 1024, folderId: 'not-a-uuid' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('201 with valid body returns file and uploadUrl', async () => {
    mockTxReturning
      .mockResolvedValueOnce([mockFile])
      .mockResolvedValueOnce([mockVersion]);

    const res = await request(app)
      .post('/api/files')
      .send({ name: 'test.txt', sizeBytes: 1024, mimeType: 'text/plain' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.file.id).toBe('file-1');
    expect(res.body.data.uploadUrl).toBe(
      'https://presigned.example.com/upload',
    );
  });
});

// --- GET /api/files/:id ------------------------------------------------------

describe('GET /api/files/:id', () => {
  beforeEach(() => {
    mockGetSession.mockClear();
    clearDbMocks();
    setupAuth();
  });

  it('404 when file not found', async () => {
    const res = await request(app).get('/api/files/file-1');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('File not found');
  });

  it('200 when file found', async () => {
    mockDbWhere.mockResolvedValueOnce([mockFile]);

    const res = await request(app).get('/api/files/file-1');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe('file-1');
    expect(res.body.data.name).toBe('test.txt');
  });
});

// --- GET /api/files/:id/download-url -----------------------------------------

describe('GET /api/files/:id/download-url', () => {
  beforeEach(() => {
    mockGetSession.mockClear();
    clearDbMocks();
    mockGetSignedUrl.mockClear();
    setupAuth();
  });

  it('404 when file not found', async () => {
    const res = await request(app).get('/api/files/file-1/download-url');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('200 with presigned URL when file and version exist', async () => {
    mockDbWhere
      .mockResolvedValueOnce([mockFile])
      .mockResolvedValueOnce([mockVersion]);

    const res = await request(app).get('/api/files/file-1/download-url');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.url).toBe('https://presigned.example.com/upload');
    expect(mockGetSignedUrl).toHaveBeenCalledTimes(1);
  });
});

// --- DELETE /api/files/:id ---------------------------------------------------

describe('DELETE /api/files/:id', () => {
  beforeEach(() => {
    mockGetSession.mockClear();
    clearDbMocks();
    setupAuth();
  });

  it('404 when file not found', async () => {
    const res = await request(app).delete('/api/files/file-1');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('File not found');
  });

  it('200 with trashed file', async () => {
    const trashed = { ...mockFile, isTrashed: true };
    mockDbUpdateReturning.mockResolvedValueOnce([trashed]);

    const res = await request(app).delete('/api/files/file-1');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe('file-1');
    expect(res.body.data.isTrashed).toBe(true);
  });
});
