import { beforeEach, describe, expect, it } from 'bun:test';
import request from 'supertest';
import type { Application } from 'express';
import type postgres from 'postgres';
import { getTestContext, truncateAll } from './setup.js';

let app: Application;
let sql: ReturnType<typeof postgres>;

// beforeAll equivalent: runs once before this file's tests.
// getTestContext() is a singleton — containers start only once across all test files.
const ctx = await getTestContext();
app = ctx.app;
sql = ctx.sql;

beforeEach(async () => {
  await truncateAll(sql);
});

// --- Fixtures ----------------------------------------------------------------

const validBody = {
  name: 'Alice Test',
  email: 'alice@example.com',
  password: 'password123',
};

// --- POST /api/auth/sign-up --------------------------------------------------

describe('POST /api/auth/sign-up', () => {
  it('201 with valid body', async () => {
    const res = await request(app).post('/api/auth/sign-up').send(validBody);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    // Verify user exists in real DB
    const rows =
      await sql`SELECT * FROM "user" WHERE email = ${validBody.email}`;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.name).toBe(validBody.name);
  });

  it('400 when name is missing', async () => {
    const res = await request(app)
      .post('/api/auth/sign-up')
      .send({ email: 'a@a.com', password: 'password123' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 when email is invalid', async () => {
    const res = await request(app)
      .post('/api/auth/sign-up')
      .send({ name: 'Alice', email: 'not-an-email', password: 'password123' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 when password is too short', async () => {
    const res = await request(app)
      .post('/api/auth/sign-up')
      .send({ name: 'Alice', email: 'a@a.com', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('409 when email is already taken', async () => {
    // First sign-up populates the "user" table
    await request(app).post('/api/auth/sign-up').send(validBody);

    // Second sign-up with same email hits the findUserByEmail check → 409
    const res = await request(app).post('/api/auth/sign-up').send(validBody);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });
});

// --- GET /api/auth/me --------------------------------------------------------

describe('GET /api/auth/me', () => {
  it('401 when no session', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('200 with valid session', async () => {
    // Sign up
    await request(app).post('/api/auth/sign-up').send(validBody);

    // Sign in via Better Auth native route — requires Origin header
    const signIn = await request(app)
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://localhost:3000')
      .send({ email: validBody.email, password: validBody.password });

    expect(signIn.status).toBe(200);

    // Extract session cookie from set-cookie header
    const rawCookie = (
      signIn.headers['set-cookie'] as string[] | undefined
    )?.[0];
    const sessionCookie = rawCookie?.split(';')[0] ?? '';
    expect(sessionCookie).toContain('better-auth.session_token=');

    // Use cookie on authenticated endpoint
    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(validBody.email);
    expect(res.body.data.user.name).toBe(validBody.name);
  });
});
