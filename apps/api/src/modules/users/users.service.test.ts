import { beforeEach, describe, expect, it, mock } from 'bun:test';

// --- DB mocks ----------------------------------------------------------------

// db.select chain — default: returns []
const mockWhere = mock<() => Promise<unknown[]>>(() => Promise.resolve([]));
const mockFrom = mock(() => ({ where: mockWhere }));
const mockDbSelect = mock(() => ({ from: mockFrom }));

// db.update chain — default: returns []
const mockDbUpdateReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
const mockDbUpdateWhere = mock(() => ({ returning: mockDbUpdateReturning }));
const mockDbUpdateSet = mock(() => ({ where: mockDbUpdateWhere }));
const mockDbUpdate = mock(() => ({ set: mockDbUpdateSet }));

mock.module('../../config/database.js', () => ({
  db: {
    select: mockDbSelect,
    update: mockDbUpdate,
  },
}));

const { getById, updateMe } = await import('./users.service.js');

// --- Fixtures ----------------------------------------------------------------

const now = new Date();

const mockUser = {
  id: 'user-abc',
  name: 'Alice',
  email: 'alice@example.com',
  emailVerified: false,
  image: null,
  createdAt: now,
  updatedAt: now,
};

const clearMocks = () => {
  mockWhere.mockClear();
  mockFrom.mockClear();
  mockDbSelect.mockClear();
  mockDbUpdate.mockClear();
  mockDbUpdateSet.mockClear();
  mockDbUpdateWhere.mockClear();
  mockDbUpdateReturning.mockClear();
};

// --- Tests -------------------------------------------------------------------

describe('getById', () => {
  beforeEach(clearMocks);

  it('returns null when user not found', async () => {
    const result = await getById('user-abc');
    expect(result).toBeNull();
  });

  it('returns user when found', async () => {
    mockWhere.mockResolvedValueOnce([mockUser]);
    const result = await getById('user-abc');
    expect(result).toEqual(mockUser);
  });
});

describe('updateMe', () => {
  beforeEach(clearMocks);

  it('returns null when user not found', async () => {
    const result = await updateMe('user-abc', { name: 'Bob' });
    expect(result).toBeNull();
  });

  it('returns updated user on success', async () => {
    const updated = { ...mockUser, name: 'Bob' };
    mockDbUpdateReturning.mockResolvedValueOnce([updated]);
    const result = await updateMe('user-abc', { name: 'Bob' });
    expect(result).toEqual(updated);
    expect(result?.name).toBe('Bob');
  });

  it('returns updated user when only image provided', async () => {
    const updated = { ...mockUser, image: 'https://example.com/avatar.png' };
    mockDbUpdateReturning.mockResolvedValueOnce([updated]);
    const result = await updateMe('user-abc', {
      image: 'https://example.com/avatar.png',
    });
    expect(result?.image).toBe('https://example.com/avatar.png');
  });
});
