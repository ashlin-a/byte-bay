import { beforeEach, describe, expect, it } from 'bun:test';
import request from 'supertest';
import type { Application } from 'express';
import type postgres from 'postgres';
import { getTestContext, truncateFiles } from './setup.js';

let app: Application;
let sql: ReturnType<typeof postgres>;
let sessionCookie = '';

const TEST_USER = {
  name: 'Test User',
  email: 'test@example.com',
  password: 'password123',
};

const UNKNOWN_UUID = '00000000-0000-0000-0000-000000000000';

// Bootstrap containers (singleton shared with auth test file)
const ctx = await getTestContext();
app = ctx.app;
sql = ctx.sql;

// --- Helpers -----------------------------------------------------------------

async function createFile(overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/files')
    .set('Cookie', sessionCookie)
    .send({ name: 'test.txt', sizeBytes: 12, ...overrides });
  return res.body.data as { file: { id: string }; uploadUrl: string };
}

async function uploadToS3(uploadUrl: string) {
  return fetch(uploadUrl, {
    method: 'PUT',
    body: 'test content',
    headers: { 'Content-Length': '12' },
  });
}

async function createAndFinalizeFile(overrides: Record<string, unknown> = {}) {
  const data = await createFile(overrides);
  await uploadToS3(data.uploadUrl);
  await request(app)
    .post(`/api/files/${data.file.id}/finalize`)
    .set('Cookie', sessionCookie);
  return data;
}

// --- beforeEach --------------------------------------------------------------
// Runs before every files test.
// Auth tests interleave with files tests (Bun sorts by test name globally).
// Auth's beforeEach calls truncateAll, which wipes the user + session tables.
// So we re-create the user and sign in fresh before every files test.
// Sign-up returns 409 when user already exists — that's fine, sign-in still works.

beforeEach(async () => {
  await truncateFiles(sql);

  await request(app).post('/api/auth/sign-up').send(TEST_USER);

  const signIn = await request(app)
    .post('/api/auth/sign-in/email')
    .set('Origin', 'http://localhost:3000')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  const raw = (signIn.headers['set-cookie'] as string[] | undefined)?.[0];
  sessionCookie = raw?.split(';')[0] ?? '';
});

// --- POST /api/files ---------------------------------------------------------

describe('POST /api/files', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app)
      .post('/api/files')
      .send({ name: 'file.txt', sizeBytes: 1024 });

    expect(res.status).toBe(401);
  });

  it('400 when name is missing', async () => {
    const res = await request(app)
      .post('/api/files')
      .set('Cookie', sessionCookie)
      .send({ sizeBytes: 1024 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 when sizeBytes is zero', async () => {
    const res = await request(app)
      .post('/api/files')
      .set('Cookie', sessionCookie)
      .send({ name: 'file.txt', sizeBytes: 0 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 when folderId is not a valid UUID', async () => {
    const res = await request(app)
      .post('/api/files')
      .set('Cookie', sessionCookie)
      .send({ name: 'file.txt', sizeBytes: 1024, folderId: 'not-a-uuid' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 when mimeType is not in allowlist', async () => {
    const res = await request(app)
      .post('/api/files')
      .set('Cookie', sessionCookie)
      .send({
        name: 'evil.exe',
        sizeBytes: 1024,
        mimeType: 'application/x-msdownload',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('201 creates DB records and returns valid presigned PUT URL', async () => {
    const res = await request(app)
      .post('/api/files')
      .set('Cookie', sessionCookie)
      .send({ name: 'test.txt', sizeBytes: 12 });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    const { file, uploadUrl } = res.body.data as {
      file: {
        id: string;
        name: string;
        isTrashed: boolean;
        currentVersionId: string;
      };
      uploadUrl: string;
    };

    // Verify file record in real DB
    const fileRows = await sql`SELECT * FROM files WHERE id = ${file.id}`;
    expect(fileRows).toHaveLength(1);
    expect(fileRows[0]!.name).toBe('test.txt');
    expect(fileRows[0]!.is_trashed).toBe(false);

    // Verify version record in real DB
    const versionRows =
      await sql`SELECT * FROM file_versions WHERE file_id = ${file.id}`;
    expect(versionRows).toHaveLength(1);
    expect(versionRows[0]!.version_number).toBe(1);

    // Verify currentVersionId is set on the file
    expect(file.currentVersionId).toBe(versionRows[0]!.id);

    // Presigned URL points to real MinIO and upload succeeds
    expect(uploadUrl).toMatch(/^http:\/\/localhost:\d+/);
    const upload = await fetch(uploadUrl, {
      method: 'PUT',
      body: 'test content',
      headers: { 'Content-Length': '12' },
    });
    expect(upload.status).toBe(200);
  });
});

// --- GET /api/files ----------------------------------------------------------

describe('GET /api/files', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).get('/api/files');
    expect(res.status).toBe(401);
  });

  it('200 with empty array when no files', async () => {
    const res = await request(app)
      .get('/api/files')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });

  it('200 returns list of files from real DB', async () => {
    await createAndFinalizeFile({ name: 'a.txt' });
    await createAndFinalizeFile({ name: 'b.txt' });

    const res = await request(app)
      .get('/api/files')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    const names = (res.body.data as Array<{ name: string }>)
      .map((f) => f.name)
      .sort();
    expect(names).toEqual(['a.txt', 'b.txt']);
  });
});

// --- GET /api/files/trash ----------------------------------------------------

describe('GET /api/files/trash', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).get('/api/files/trash');
    expect(res.status).toBe(401);
  });

  it('200 with empty array when nothing trashed', async () => {
    const res = await request(app)
      .get('/api/files/trash')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });

  it('200 returns only trashed files', async () => {
    const live = await createAndFinalizeFile({ name: 'keep.txt' });
    const toTrash = await createAndFinalizeFile({ name: 'gone.txt' });

    await request(app)
      .delete(`/api/files/${toTrash.file.id}`)
      .set('Cookie', sessionCookie);

    const res = await request(app)
      .get('/api/files/trash')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe(toTrash.file.id);
    expect(res.body.data[0].isTrashed).toBe(true);

    // Sanity: live file still in normal list, not in trash list
    const liveList = await request(app)
      .get('/api/files')
      .set('Cookie', sessionCookie);
    expect(liveList.body.data).toHaveLength(1);
    expect(liveList.body.data[0].id).toBe(live.file.id);
  });

  it('200 excludes pending (non-finalized) trashed files', async () => {
    // Pending file (created but not finalized)
    const pending = await createFile({ name: 'pending.txt' });
    await request(app)
      .delete(`/api/files/${pending.file.id}`)
      .set('Cookie', sessionCookie);

    const res = await request(app)
      .get('/api/files/trash')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

// --- GET /api/files/:id ------------------------------------------------------

describe('GET /api/files/:id', () => {
  it('404 when file not found', async () => {
    const res = await request(app)
      .get(`/api/files/${UNKNOWN_UUID}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('File not found');
  });

  it('200 returns file from real DB', async () => {
    const { file } = await createFile({ name: 'my-doc.pdf' });

    const res = await request(app)
      .get(`/api/files/${file.id}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(file.id);
    expect(res.body.data.name).toBe('my-doc.pdf');
    expect(res.body.data.isTrashed).toBe(false);
  });
});

// --- GET /api/files/:id/download-url -----------------------------------------

describe('GET /api/files/:id/download-url', () => {
  it('404 when file not found', async () => {
    const res = await request(app)
      .get(`/api/files/${UNKNOWN_UUID}/download-url`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('200 returns presigned download URL for existing file', async () => {
    const { file } = await createFile({ name: 'report.pdf' });

    const res = await request(app)
      .get(`/api/files/${file.id}/download-url`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.url).toBe('string');
    expect(res.body.data.url).toMatch(/^http:\/\/localhost:\d+/);
  });
});

// --- PATCH /api/files/:id ----------------------------------------------------

describe('PATCH /api/files/:id', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app)
      .patch(`/api/files/${UNKNOWN_UUID}`)
      .send({ folderId: null });
    expect(res.status).toBe(401);
  });

  it('400 when folderId is not a valid UUID or null', async () => {
    const { file } = await createFile();
    const res = await request(app)
      .patch(`/api/files/${file.id}`)
      .set('Cookie', sessionCookie)
      .send({ folderId: 'not-a-uuid' });
    expect(res.status).toBe(400);
  });

  it('404 when file not found', async () => {
    const res = await request(app)
      .patch(`/api/files/${UNKNOWN_UUID}`)
      .set('Cookie', sessionCookie)
      .send({ folderId: null });
    expect(res.status).toBe(404);
  });

  it('404 when target folder not found', async () => {
    const { file } = await createFile();
    const res = await request(app)
      .patch(`/api/files/${file.id}`)
      .set('Cookie', sessionCookie)
      .send({ folderId: UNKNOWN_UUID });
    expect(res.status).toBe(404);
  });

  it('200 moves file into a folder', async () => {
    const folderRes = await request(app)
      .post('/api/folders')
      .set('Cookie', sessionCookie)
      .send({ name: 'Target' });
    const folderId = folderRes.body.data.id as string;

    const { file } = await createFile();

    const res = await request(app)
      .patch(`/api/files/${file.id}`)
      .set('Cookie', sessionCookie)
      .send({ folderId });

    expect(res.status).toBe(200);
    expect(res.body.data.folderId).toBe(folderId);

    const rows = await sql`SELECT folder_id FROM files WHERE id = ${file.id}`;
    expect(rows[0]!.folder_id).toBe(folderId);
  });

  it('200 moves file to root (folderId null)', async () => {
    const folderRes = await request(app)
      .post('/api/folders')
      .set('Cookie', sessionCookie)
      .send({ name: 'SomeFolder' });
    const folderId = folderRes.body.data.id as string;

    const { file } = await createFile({ folderId });

    const res = await request(app)
      .patch(`/api/files/${file.id}`)
      .set('Cookie', sessionCookie)
      .send({ folderId: null });

    expect(res.status).toBe(200);
    expect(res.body.data.folderId).toBeNull();
  });
});

// --- POST /api/files/:id/finalize --------------------------------------------

describe('POST /api/files/:id/finalize', () => {
  it('401 when unauthenticated', async () => {
    const { file } = await createFile();
    const res = await request(app).post(`/api/files/${file.id}/finalize`);
    expect(res.status).toBe(401);
  });

  it('404 when file not found', async () => {
    const res = await request(app)
      .post(`/api/files/${UNKNOWN_UUID}/finalize`)
      .set('Cookie', sessionCookie);
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('200 marks pending file as complete', async () => {
    const { file, uploadUrl } = await createFile({ name: 'upload.txt' });

    // Verify file starts as pending
    const before =
      await sql`SELECT upload_status FROM files WHERE id = ${file.id}`;
    expect(before[0]!.upload_status).toBe('pending');

    await uploadToS3(uploadUrl);

    const res = await request(app)
      .post(`/api/files/${file.id}/finalize`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.uploadStatus).toBe('complete');

    // Verify DB updated
    const after =
      await sql`SELECT upload_status FROM files WHERE id = ${file.id}`;
    expect(after[0]!.upload_status).toBe('complete');
  });

  it('200 file appears in list after finalize', async () => {
    const { file, uploadUrl } = await createFile({ name: 'hidden.txt' });

    // Not visible before finalize (pending)
    const before = await request(app)
      .get('/api/files')
      .set('Cookie', sessionCookie);
    expect(before.body.data).toHaveLength(0);

    await uploadToS3(uploadUrl);

    await request(app)
      .post(`/api/files/${file.id}/finalize`)
      .set('Cookie', sessionCookie);

    const after = await request(app)
      .get('/api/files')
      .set('Cookie', sessionCookie);
    expect(after.body.data).toHaveLength(1);
    expect(after.body.data[0].id).toBe(file.id);
  });

  it('404 on second finalize call (already complete)', async () => {
    const { file, uploadUrl } = await createFile();

    await uploadToS3(uploadUrl);
    await request(app)
      .post(`/api/files/${file.id}/finalize`)
      .set('Cookie', sessionCookie);

    const res = await request(app)
      .post(`/api/files/${file.id}/finalize`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(404);
  });
});

// --- DELETE /api/files/:id ---------------------------------------------------

describe('DELETE /api/files/:id', () => {
  it('404 when file not found', async () => {
    const res = await request(app)
      .delete(`/api/files/${UNKNOWN_UUID}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('File not found');
  });

  it('200 soft-deletes file and verifies isTrashed in DB', async () => {
    const { file } = await createFile();

    const res = await request(app)
      .delete(`/api/files/${file.id}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(file.id);
    expect(res.body.data.isTrashed).toBe(true);

    // Verify isTrashed in real DB
    const rows = await sql`SELECT is_trashed FROM files WHERE id = ${file.id}`;
    expect(rows[0]!.is_trashed).toBe(true);

    // Trashed file excluded from list
    const list = await request(app)
      .get('/api/files')
      .set('Cookie', sessionCookie);
    expect(list.body.data).toHaveLength(0);
  });
});
