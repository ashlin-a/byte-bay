import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { NextFunction, Request, Response } from 'express';
import type { SignUpInput } from './auth.interfaces.js';

const mockSignUpUser = mock(async () => ({
  user: { id: 'user-1', email: 'test@example.com', name: 'Test' },
}));

mock.module('./auth.service.js', () => ({
  signUpUser: mockSignUpUser,
}));

const { me, signUp } = await import('./auth.controller.js');

// ---------------------------------------------------------------------------

const makeRes = (locals: Record<string, unknown> = {}) => {
  const json = mock(() => {});
  const status = mock(() => ({ json }));
  return { res: { status, locals } as unknown as Response, status, json };
};

// ---------------------------------------------------------------------------

describe('signUp', () => {
  beforeEach(() => mockSignUpUser.mockClear());

  it('responds 201 with data on success', async () => {
    const payload = { user: { id: '1', email: 'a@b.com', name: 'A' } };
    mockSignUpUser.mockResolvedValueOnce(payload);

    const { res, status, json } = makeRes();
    const next = mock();

    await signUp(
      {
        body: { name: 'A', email: 'a@b.com', password: 'password123' },
      } as Request<object, object, SignUpInput>,
      res,
      next as unknown as NextFunction,
    );

    expect(status).toHaveBeenCalledWith(201);
    expect(json).toHaveBeenCalledWith({ success: true, data: payload });
    expect(next).not.toHaveBeenCalled();
  });

  it('delegates error to next without responding', async () => {
    const error = new Error('db error');
    mockSignUpUser.mockRejectedValueOnce(error);

    const { res, json } = makeRes();
    const next = mock();

    await signUp(
      {
        body: { name: 'X', email: 'x@x.com', password: 'password123' },
      } as Request<object, object, SignUpInput>,
      res,
      next as unknown as NextFunction,
    );

    expect(next).toHaveBeenCalledWith(error);
    expect(json).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------

describe('me', () => {
  it('returns 200 with session from res.locals', async () => {
    const session = { user: { id: '1', email: 'me@example.com' } };
    const { res, status, json } = makeRes({ session });
    const next = mock();

    await me({} as Request, res, next as unknown as NextFunction);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: session });
    expect(next).not.toHaveBeenCalled();
  });
});
