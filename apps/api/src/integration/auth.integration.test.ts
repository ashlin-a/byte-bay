import { beforeEach, describe, expect, it } from 'bun:test';
import request from 'supertest';
import {
  app,
  mockDbFrom,
  mockDbSelect,
  mockDbWhere,
  mockGetSession,
  mockSignUpEmail,
} from './setup.js';

// --- Helpers -----------------------------------------------------------------

const clearMocks = () => {
  mockDbWhere.mockClear();
  mockDbFrom.mockClear();
  mockDbSelect.mockClear();
  mockGetSession.mockResolvedValue(null); // reset persistent default, not just call history
  mockSignUpEmail.mockClear();
};

const validBody = {
  name: 'Alice Test',
  email: 'alice@example.com',
  password: 'password123',
};

// --- POST /api/auth/sign-up --------------------------------------------------

describe('POST /api/auth/sign-up', () => {
  beforeEach(clearMocks);

  it('201 with valid body', async () => {
    const res = await request(app).post('/api/auth/sign-up').send(validBody);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(mockSignUpEmail).toHaveBeenCalledTimes(1);
  });

  it('400 when name is missing', async () => {
    const res = await request(app)
      .post('/api/auth/sign-up')
      .send({ email: 'a@a.com', password: 'password123' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(mockSignUpEmail).not.toHaveBeenCalled();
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
    mockDbWhere.mockResolvedValueOnce([{ id: 'existing-user' }]);

    const res = await request(app).post('/api/auth/sign-up').send(validBody);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(mockSignUpEmail).not.toHaveBeenCalled();
  });

  it('500 on unexpected service error', async () => {
    mockSignUpEmail.mockRejectedValueOnce(new Error('DB connection lost'));

    const res = await request(app).post('/api/auth/sign-up').send(validBody);

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

// --- GET /api/auth/me --------------------------------------------------------

describe('GET /api/auth/me', () => {
  beforeEach(clearMocks);

  it('401 when no session', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('200 with valid session', async () => {
    const session = {
      user: { id: 'user-1', email: 'test@example.com', name: 'Test' },
      session: { id: 'session-1', userId: 'user-1' },
    };
    mockGetSession.mockResolvedValueOnce(session);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'better-auth.session_token=test-session-token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual(session);
  });
});
