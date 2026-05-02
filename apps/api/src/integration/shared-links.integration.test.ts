import { beforeEach, describe, expect, it } from 'bun:test';
import request from 'supertest';
import type { Application } from 'express';
import type postgres from 'postgres';
import { getTestContext, truncateAll } from './setup.js';

let app: Application;
let sql: ReturnType<typeof postgres>;
let sessionCookie = '';
let fileId = '';

const TEST_USER = {
  name: 'Links Test',
  email: 'linkstest@example.com',
  password: 'password123',
};

const UNKNOWN_UUID = '00000000-0000-0000-0000-000000000000';
const UNKNOWN_TOKEN = 'token-that-does-not-exist';

const ctx = await getTestContext();
app = ctx.app;
sql = ctx.sql;

beforeEach(async () => {
  await truncateAll(sql);

  await request(app).post('/api/auth/sign-up').send(TEST_USER);

  const signIn = await request(app)
    .post('/api/auth/sign-in/email')
    .set('Origin', 'http://localhost:3000')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  const raw = (signIn.headers['set-cookie'] as string[] | undefined)?.[0];
  sessionCookie = raw?.split(';')[0] ?? '';

  // Create a file so we have a fileId for shared link tests
  const fileRes = await request(app)
    .post('/api/files')
    .set('Cookie', sessionCookie)
    .send({ name: 'share-me.pdf', sizeBytes: 512 });
  fileId = (fileRes.body.data as { file: { id: string } }).file.id;
});

// --- Helper ------------------------------------------------------------------

async function createLink(overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/shared-links')
    .set('Cookie', sessionCookie)
    .send({ fileId, ...overrides });
  return res;
}

// --- POST /api/shared-links --------------------------------------------------

describe('POST /api/shared-links', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).post('/api/shared-links').send({ fileId });
    expect(res.status).toBe(401);
  });

  it('400 when fileId is not a UUID', async () => {
    const res = await createLink({ fileId: 'not-a-uuid' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('404 when file not owned by user', async () => {
    const res = await createLink({ fileId: UNKNOWN_UUID });
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('201 creates shared link and verifies in DB', async () => {
    const res = await createLink();

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.token).toBe('string');
    expect(res.body.data.fileId).toBe(fileId);
    expect(res.body.data.isRevoked).toBe(false);

    const rows =
      await sql`SELECT * FROM shared_links WHERE id = ${res.body.data.id}`;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.file_id).toBe(fileId);
    expect(rows[0]!.is_revoked).toBe(false);
  });

  it('201 creates link with maxDownloads and expiresAt', async () => {
    const expiresAt = new Date(Date.now() + 86_400_000).toISOString();
    const res = await createLink({ maxDownloads: 5, expiresAt });

    expect(res.status).toBe(201);
    expect(res.body.data.maxDownloads).toBe(5);
    expect(res.body.data.expiresAt).not.toBeNull();
  });
});

// --- GET /api/shared-links/:token --------------------------------------------

describe('GET /api/shared-links/:token', () => {
  it('404 when token not found', async () => {
    const res = await request(app).get(`/api/shared-links/${UNKNOWN_TOKEN}`);
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Link not found');
  });

  it('200 returns fileName and presigned downloadUrl (no auth required)', async () => {
    const link = await createLink();
    const token = link.body.data.token as string;

    // No Cookie header — public endpoint
    const res = await request(app).get(`/api/shared-links/${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.fileName).toBe('share-me.pdf');
    expect(typeof res.body.data.downloadUrl).toBe('string');
    expect(res.body.data.downloadUrl).toMatch(/^http:\/\/localhost:\d+/);
  });

  it('200 increments downloadCount in DB', async () => {
    const link = await createLink();
    const token = link.body.data.token as string;
    const linkId = link.body.data.id as string;

    await request(app).get(`/api/shared-links/${token}`);
    await request(app).get(`/api/shared-links/${token}`);

    const rows =
      await sql`SELECT download_count FROM shared_links WHERE id = ${linkId}`;
    expect(rows[0]!.download_count).toBe(2);
  });

  it('410 when link is revoked', async () => {
    const link = await createLink();
    const token = link.body.data.token as string;
    const linkId = link.body.data.id as string;

    await request(app)
      .delete(`/api/shared-links/${linkId}`)
      .set('Cookie', sessionCookie);

    const res = await request(app).get(`/api/shared-links/${token}`);
    expect(res.status).toBe(410);
    expect(res.body.success).toBe(false);
  });

  it('410 when link has expired', async () => {
    // expiresAt in the past
    const expiresAt = new Date(Date.now() - 1000).toISOString();
    const link = await createLink({ expiresAt });
    const token = link.body.data.token as string;

    const res = await request(app).get(`/api/shared-links/${token}`);
    expect(res.status).toBe(410);
  });

  it('410 when download limit reached', async () => {
    const link = await createLink({ maxDownloads: 1 });
    const token = link.body.data.token as string;

    await request(app).get(`/api/shared-links/${token}`); // uses the 1 download
    const res = await request(app).get(`/api/shared-links/${token}`); // over limit

    expect(res.status).toBe(410);
  });
});

// --- DELETE /api/shared-links/:id --------------------------------------------

describe('DELETE /api/shared-links/:id', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).delete(`/api/shared-links/${UNKNOWN_UUID}`);
    expect(res.status).toBe(401);
  });

  it('404 when link not found', async () => {
    const res = await request(app)
      .delete(`/api/shared-links/${UNKNOWN_UUID}`)
      .set('Cookie', sessionCookie);
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Link not found');
  });

  it('200 revokes link and verifies in DB', async () => {
    const link = await createLink();
    const linkId = link.body.data.id as string;

    const res = await request(app)
      .delete(`/api/shared-links/${linkId}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.isRevoked).toBe(true);

    const rows =
      await sql`SELECT is_revoked FROM shared_links WHERE id = ${linkId}`;
    expect(rows[0]!.is_revoked).toBe(true);
  });
});
