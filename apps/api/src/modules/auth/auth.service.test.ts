import { beforeEach, describe, expect, it, mock } from 'bun:test';

// Mock DB before any import that transitively loads database.ts
const mockWhere = mock<() => Promise<unknown[]>>(() => Promise.resolve([]));
const mockFrom = mock(() => ({ where: mockWhere }));
const mockDbSelect = mock(() => ({ from: mockFrom }));

mock.module('../../config/database.js', () => ({
  db: { select: mockDbSelect },
}));

const mockSignUpEmail = mock<() => Promise<unknown>>(async () => ({
  user: { id: 'user-1', name: 'Test', email: 'test@example.com' },
}));

mock.module('../../config/auth.js', () => ({
  auth: { api: { signUpEmail: mockSignUpEmail } },
}));

const { findUserByEmail, signUpUser } = await import('./auth.service.js');
const { ConflictError } = await import('./auth.interfaces.js');

// ---------------------------------------------------------------------------

describe('ConflictError', () => {
  it('extends Error with status 409', () => {
    const err = new ConflictError('oops');
    expect(err).toBeInstanceOf(Error);
    expect(err.status).toBe(409);
    expect(err.message).toBe('oops');
    expect(err.name).toBe('ConflictError');
  });
});

// ---------------------------------------------------------------------------

describe('findUserByEmail', () => {
  beforeEach(() => {
    mockWhere.mockReset();
    mockFrom.mockReset();
    mockDbSelect.mockReset();
    mockWhere.mockResolvedValue([]);
    mockFrom.mockReturnValue({ where: mockWhere });
    mockDbSelect.mockReturnValue({ from: mockFrom });
  });

  it('returns empty array when no user found', async () => {
    const result = await findUserByEmail('nobody@example.com');
    expect(result).toEqual([]);
    expect(mockDbSelect).toHaveBeenCalledTimes(1);
  });

  it('returns matching user rows', async () => {
    const row = [{ id: '1', email: 'found@example.com' }];
    mockWhere.mockResolvedValueOnce(row);
    const result = await findUserByEmail('found@example.com');
    expect(result as unknown).toEqual(row);
  });
});

// ---------------------------------------------------------------------------

describe('signUpUser', () => {
  beforeEach(() => {
    mockWhere.mockReset();
    mockFrom.mockReset();
    mockDbSelect.mockReset();
    mockSignUpEmail.mockReset();
    // Default: no existing user, successful signup
    mockWhere.mockResolvedValue([]);
    mockFrom.mockReturnValue({ where: mockWhere });
    mockDbSelect.mockReturnValue({ from: mockFrom });
    mockSignUpEmail.mockResolvedValue({
      user: { id: '1', name: 'Test', email: 'test@example.com' },
    });
  });

  it('calls signUpEmail when email is not taken', async () => {
    const input = {
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
    };
    await signUpUser(input);
    expect(mockSignUpEmail).toHaveBeenCalledTimes(1);
    expect(mockSignUpEmail).toHaveBeenCalledWith({ body: input });
  });

  it('throws ConflictError when email is already registered', async () => {
    mockWhere.mockResolvedValueOnce([{ id: '1', email: 'taken@example.com' }]);
    await expect(
      signUpUser({
        name: 'Dup',
        email: 'taken@example.com',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('does not call signUpEmail on duplicate email', async () => {
    mockWhere.mockResolvedValueOnce([{ id: '1' }]);
    await expect(
      signUpUser({ name: 'X', email: 'x@x.com', password: 'password123' }),
    ).rejects.toThrow();
    expect(mockSignUpEmail).not.toHaveBeenCalled();
  });

  it('ConflictError carries status 409', async () => {
    mockWhere.mockResolvedValueOnce([{ id: '1' }]);
    await expect(
      signUpUser({ name: 'X', email: 'x@x.com', password: 'password123' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('returns the result from signUpEmail', async () => {
    const expected = {
      user: { id: '99', email: 'new@example.com', name: 'New' },
    };
    mockSignUpEmail.mockResolvedValueOnce(expected);
    const result = await signUpUser({
      name: 'New',
      email: 'new@example.com',
      password: 'password123',
    });
    expect(result as unknown).toEqual(expected);
  });
});
