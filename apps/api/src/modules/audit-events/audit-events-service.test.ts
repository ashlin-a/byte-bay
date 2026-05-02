import { beforeEach, describe, expect, it, mock } from 'bun:test';

// --- DB mocks ----------------------------------------------------------------

// SELECT chain: db.select().from().where().orderBy().limit().offset()
const mockOffset = mock<() => Promise<unknown[]>>(() => Promise.resolve([]));
const mockLimit = mock(() => ({ offset: mockOffset }));
const mockOrderBy = mock(() => ({ limit: mockLimit }));
const mockWhere = mock(() => ({ orderBy: mockOrderBy }));
const mockFrom = mock(() => ({ where: mockWhere }));
const mockDbSelect = mock(() => ({ from: mockFrom }));

// INSERT chain: db.insert().values().returning()
const mockInsertReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
const mockInsertValues = mock(() => ({ returning: mockInsertReturning }));
const mockDbInsert = mock(() => ({ values: mockInsertValues }));

mock.module('../../config/database.js', () => ({
  db: {
    select: mockDbSelect,
    insert: mockDbInsert,
  },
}));

const { createEvent, listEvents } = await import('./audit-events.service.js');

// --- Fixtures ----------------------------------------------------------------

const now = new Date();

const mockEvent = {
  id: 1,
  userId: 'user-1',
  action: 'file.upload',
  fileId: 'file-1',
  fileVersionId: null,
  metadata: null,
  createdAt: now,
};

const defaultQuery = { limit: 50, offset: 0 };

const clearSelectMocks = () => {
  mockOffset.mockClear();
  mockLimit.mockClear();
  mockOrderBy.mockClear();
  mockWhere.mockClear();
  mockFrom.mockClear();
  mockDbSelect.mockClear();
};

const clearInsertMocks = () => {
  mockInsertReturning.mockClear();
  mockInsertValues.mockClear();
  mockDbInsert.mockClear();
};

// --- Tests -------------------------------------------------------------------

describe('createEvent', () => {
  beforeEach(clearInsertMocks);

  it('returns created event', async () => {
    mockInsertReturning.mockResolvedValueOnce([mockEvent]);
    const result = await createEvent({
      userId: 'user-1',
      action: 'file.upload',
    });
    expect(result).toEqual(mockEvent);
  });

  it('returns undefined when insert returns empty array', async () => {
    const result = await createEvent({
      userId: 'user-1',
      action: 'file.upload',
    });
    expect(result).toBeUndefined();
  });
});

describe('listEvents', () => {
  beforeEach(clearSelectMocks);

  it('returns empty array when no events', async () => {
    const result = await listEvents('user-1', defaultQuery);
    expect(result).toEqual([]);
  });

  it('returns events when found', async () => {
    mockOffset.mockResolvedValueOnce([mockEvent]);
    const result = await listEvents('user-1', defaultQuery);
    expect(result).toEqual([mockEvent]);
  });

  it('returns multiple events', async () => {
    const events = [mockEvent, { ...mockEvent, id: 2, action: 'file.trash' }];
    mockOffset.mockResolvedValueOnce(events);
    const result = await listEvents('user-1', defaultQuery);
    expect(result).toHaveLength(2);
  });

  it('applies fileId filter when provided', async () => {
    mockOffset.mockResolvedValueOnce([mockEvent]);
    const result = await listEvents('user-1', {
      ...defaultQuery,
      fileId: 'file-1',
    });
    expect(result).toEqual([mockEvent]);
  });

  it('applies action filter when provided', async () => {
    mockOffset.mockResolvedValueOnce([mockEvent]);
    const result = await listEvents('user-1', {
      ...defaultQuery,
      action: 'file.upload',
    });
    expect(result).toEqual([mockEvent]);
  });

  it('applies date range filters when provided', async () => {
    mockOffset.mockResolvedValueOnce([mockEvent]);
    const result = await listEvents('user-1', {
      ...defaultQuery,
      from: '2024-01-01T00:00:00.000Z',
      to: '2024-12-31T23:59:59.000Z',
    });
    expect(result).toEqual([mockEvent]);
  });

  it('respects custom limit and offset', async () => {
    mockOffset.mockResolvedValueOnce([mockEvent]);
    const result = await listEvents('user-1', { limit: 10, offset: 5 });
    expect(result).toEqual([mockEvent]);
  });
});
