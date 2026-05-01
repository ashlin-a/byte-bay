import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { NextFunction, Request, Response } from 'express';
import type { UpdateMeInput } from './users.interfaces.js';

const mockGetById = mock<() => Promise<unknown>>(async () => null);
const mockUpdateMe = mock<() => Promise<unknown>>(async () => null);

mock.module('./users.service.js', () => ({
  getById: mockGetById,
  updateMe: mockUpdateMe,
}));

const { getMe, getUserById, updateMe } = await import('./users.controller.js');

// --- Helpers -----------------------------------------------------------------

const makeRes = (
  locals: Record<string, unknown> = { session: { user: { id: 'user-abc' } } },
) => {
  const json = mock(() => {});
  const status = mock(() => ({ json }));
  return { res: { status, locals } as unknown as Response, status, json };
};

const next = mock() as unknown as NextFunction;

beforeEach(() => {
  (next as ReturnType<typeof mock>).mockClear();
  mockGetById.mockClear();
  mockUpdateMe.mockClear();
});

// --- Fixtures ----------------------------------------------------------------

const mockUser = {
  id: 'user-abc',
  name: 'Alice',
  email: 'alice@example.com',
  emailVerified: false,
  image: null,
};

// --- getMe -------------------------------------------------------------------

describe('getMe', () => {
  it('responds 200 with user data', async () => {
    mockGetById.mockResolvedValueOnce(mockUser);

    const { res, status, json } = makeRes();
    await getMe({} as Request, res, next);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: mockUser });
  });

  it('delegates error to next', async () => {
    const error = new Error('db error');
    mockGetById.mockRejectedValueOnce(error);

    const { res } = makeRes();
    await getMe({} as Request, res, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});

// --- getUserById -------------------------------------------------------------

describe('getUserById', () => {
  it('responds 200 when user found', async () => {
    mockGetById.mockResolvedValueOnce(mockUser);

    const { res, status, json } = makeRes();
    await getUserById(
      { params: { id: 'user-abc' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: mockUser });
  });

  it('responds 404 when user not found', async () => {
    mockGetById.mockResolvedValueOnce(null);

    const { res, status, json } = makeRes();
    await getUserById(
      { params: { id: 'missing' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'User not found',
    });
  });

  it('delegates error to next', async () => {
    mockGetById.mockRejectedValueOnce(new Error('db'));

    const { res } = makeRes();
    await getUserById(
      { params: { id: 'x' } } as Request<{ id: string }>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});

// --- updateMe ----------------------------------------------------------------

describe('updateMe', () => {
  it('responds 200 with updated user', async () => {
    const updated = { ...mockUser, name: 'Bob' };
    mockUpdateMe.mockResolvedValueOnce(updated);

    const { res, status, json } = makeRes();
    await updateMe(
      { body: { name: 'Bob' } } as Request<object, object, UpdateMeInput>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: updated });
  });

  it('delegates error to next', async () => {
    mockUpdateMe.mockRejectedValueOnce(new Error('db'));

    const { res } = makeRes();
    await updateMe(
      { body: { name: 'Bob' } } as Request<object, object, UpdateMeInput>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});
