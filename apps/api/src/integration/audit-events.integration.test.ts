import { beforeEach, describe, expect, it } from 'bun:test';
import request from 'supertest';
import type { Application } from 'express';
import type postgres from 'postgres';
import { getTestContext, truncateAll } from './setup.js';
import { createEvent } from '../modules/audit-events/audit-events.service.js';

let app: Application;
let sql: ReturnType<typeof postgres>;
let sessionCookie = '';
let userId = '';

const TEST_USER = {
  name: 'Audit User',
  email: 'audit@test.com',
  password: 'password123',
};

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

  const me = await request(app)
    .get('/api/auth/me')
    .set('Cookie', sessionCookie);
  userId = (me.body.data.user.id as string) ?? '';
});

// --- GET /api/audit-events ---------------------------------------------------

describe('GET /api/audit-events', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).get('/api/audit-events');
    expect(res.status).toBe(401);
  });

  it('200 empty list when no events', async () => {
    const res = await request(app)
      .get('/api/audit-events')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });

  it('200 returns events for authenticated user', async () => {
    await createEvent({ userId, action: 'file.upload' });

    const res = await request(app)
      .get('/api/audit-events')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].action).toBe('file.upload');
    expect(res.body.data[0].userId).toBe(userId);
  });

  it('200 does not return other users events', async () => {
    await createEvent({ userId: 'other-user-id', action: 'file.upload' });

    const res = await request(app)
      .get('/api/audit-events')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('200 filters by action', async () => {
    await createEvent({ userId, action: 'file.upload' });
    await createEvent({ userId, action: 'file.trash' });

    const res = await request(app)
      .get('/api/audit-events')
      .query({ action: 'file.upload' })
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].action).toBe('file.upload');
  });

  it('200 pagination with limit and offset', async () => {
    await createEvent({ userId, action: 'event.1' });
    await createEvent({ userId, action: 'event.2' });
    await createEvent({ userId, action: 'event.3' });

    const res = await request(app)
      .get('/api/audit-events')
      .query({ limit: '2', offset: '1' })
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
  });

  it('200 returns events ordered by createdAt desc', async () => {
    await createEvent({ userId, action: 'event.first' });
    await createEvent({ userId, action: 'event.second' });

    const res = await request(app)
      .get('/api/audit-events')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data[0].action).toBe('event.second');
    expect(res.body.data[1].action).toBe('event.first');
  });

  it('400 for invalid fileId query param', async () => {
    const res = await request(app)
      .get('/api/audit-events')
      .query({ fileId: 'not-a-uuid' })
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
