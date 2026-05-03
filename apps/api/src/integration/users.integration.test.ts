import { beforeEach, describe, expect, it } from 'bun:test';
import request from 'supertest';
import type { Application } from 'express';
import type postgres from 'postgres';
import { getTestContext, truncateAll } from './setup.js';

let app: Application;
let sql: ReturnType<typeof postgres>;
let sessionCookie = '';
let userId = '';

const TEST_USER = {
  name: 'User Test',
  email: 'usertest@example.com',
  password: 'password123',
};

const UNKNOWN_ID = 'unknown-user-id-that-does-not-exist';

const ctx = await getTestContext();
app = ctx.app;
sql = ctx.sql;

// Auth tests (truncateAll in beforeEach) interleave with users tests.
// Re-create the user and re-sign-in before every test so session is always fresh.
beforeEach(async () => {
  await truncateAll(sql);

  await request(app).post('/api/auth/sign-up').send(TEST_USER);

  const signIn = await request(app)
    .post('/api/auth/sign-in/email')
    .set('Origin', 'http://localhost:3000')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  const raw = (signIn.headers['set-cookie'] as string[] | undefined)?.[0];
  sessionCookie = raw?.split(';')[0] ?? '';

  // Fetch user ID from DB for use in GET /:id tests
  const rows =
    await sql`SELECT id FROM "user" WHERE email = ${TEST_USER.email}`;
  userId = rows[0]!.id as string;
});

// --- GET /api/users/me -------------------------------------------------------

describe('GET /api/users/me', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('200 returns current user profile', async () => {
    const res = await request(app)
      .get('/api/users/me')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(TEST_USER.email);
    expect(res.body.data.name).toBe(TEST_USER.name);
    expect(res.body.data.id).toBe(userId);
  });
});

// --- PATCH /api/users/me -----------------------------------------------------

describe('PATCH /api/users/me', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .send({ name: 'New Name' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('400 when name is empty string', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', sessionCookie)
      .send({ name: '' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('200 updates name and verifies in DB', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', sessionCookie)
      .send({ name: 'Updated Name' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Updated Name');

    // Verify in real DB
    const rows = await sql`SELECT name FROM "user" WHERE id = ${userId}`;
    expect(rows[0]!.name).toBe('Updated Name');
  });

  it('200 updates image', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', sessionCookie)
      .send({ image: 'https://example.com/avatar.png' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.image).toBe('https://example.com/avatar.png');
  });

  it('200 with empty body (no-op update)', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', sessionCookie)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(TEST_USER.email);
  });
});

// --- GET /api/users/:id ------------------------------------------------------

describe('GET /api/users/:id', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).get(`/api/users/${userId}`);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('403 when requesting another user', async () => {
    const res = await request(app)
      .get(`/api/users/${UNKNOWN_ID}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Forbidden');
  });

  it('200 returns user by ID from real DB', async () => {
    const res = await request(app)
      .get(`/api/users/${userId}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(userId);
    expect(res.body.data.email).toBe(TEST_USER.email);
    expect(res.body.data.name).toBe(TEST_USER.name);
  });
});
