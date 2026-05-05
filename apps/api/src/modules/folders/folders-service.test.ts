import { beforeEach, describe, expect, it, mock } from 'bun:test';

// --- DB mocks ----------------------------------------------------------------

const mockWhere = mock<() => Promise<unknown[]>>(() => Promise.resolve([]));
const mockFrom = mock(() => ({ where: mockWhere }));
const mockDbSelect = mock(() => ({ from: mockFrom }));

const mockInsertReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
const mockInsertValues = mock(() => ({ returning: mockInsertReturning }));
const mockDbInsert = mock(() => ({ values: mockInsertValues }));

const mockUpdateReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
const mockUpdateWhere = mock(() => ({ returning: mockUpdateReturning }));
const mockUpdateSet = mock(() => ({ where: mockUpdateWhere }));
const mockDbUpdate = mock(() => ({ set: mockUpdateSet }));

const mockDbExecute = mock<() => Promise<Array<{ id: string }>>>(() =>
  Promise.resolve([]),
);

mock.module('../../config/database.js', () => ({
  db: {
    select: mockDbSelect,
    insert: mockDbInsert,
    update: mockDbUpdate,
    execute: mockDbExecute,
  },
}));

mock.module('../audit-events/audit-events.service.js', () => ({
  createEvent: mock(async () => undefined),
}));

const { listFolders, createFolder, getFolder, renameFolder, trashFolder } =
  await import('./folders.service.js');

// --- Fixtures ----------------------------------------------------------------

const now = new Date();

const mockFolder = {
  id: 'folder-1',
  ownerId: 'user-1',
  name: 'Work',
  parentFolderId: null,
  isTrashed: false,
  createdAt: now,
  updatedAt: now,
};

const clearSelectMocks = () => {
  mockWhere.mockClear();
  mockFrom.mockClear();
  mockDbSelect.mockClear();
};

const clearInsertMocks = () => {
  mockInsertReturning.mockClear();
  mockInsertValues.mockClear();
  mockDbInsert.mockClear();
};

const clearUpdateMocks = () => {
  mockUpdateReturning.mockClear();
  mockUpdateWhere.mockClear();
  mockUpdateSet.mockClear();
  mockDbUpdate.mockClear();
};

const clearExecuteMocks = () => {
  mockDbExecute.mockClear();
};

// --- Tests -------------------------------------------------------------------

describe('listFolders', () => {
  beforeEach(clearSelectMocks);

  it('returns empty array when no folders', async () => {
    const result = await listFolders('user-1');
    expect(result).toEqual([]);
  });

  it('returns folders for owner', async () => {
    mockWhere.mockResolvedValueOnce([mockFolder]);
    const result = await listFolders('user-1');
    expect(result).toEqual([mockFolder]);
  });
});

describe('createFolder', () => {
  beforeEach(clearInsertMocks);

  it('returns created folder', async () => {
    mockInsertReturning.mockResolvedValueOnce([mockFolder]);
    const result = await createFolder('user-1', { name: 'Work' });
    expect(result).toEqual(mockFolder);
  });
});

describe('getFolder', () => {
  beforeEach(clearSelectMocks);

  it('returns null when not found', async () => {
    const result = await getFolder('folder-1', 'user-1');
    expect(result).toBeNull();
  });

  it('returns folder when found', async () => {
    mockWhere.mockResolvedValueOnce([mockFolder]);
    const result = await getFolder('folder-1', 'user-1');
    expect(result).toEqual(mockFolder);
  });
});

describe('renameFolder', () => {
  beforeEach(clearUpdateMocks);

  it('returns null when not found', async () => {
    const result = await renameFolder('folder-1', 'user-1', 'New Name');
    expect(result).toBeNull();
  });

  it('returns renamed folder', async () => {
    const renamed = { ...mockFolder, name: 'New Name' };
    mockUpdateReturning.mockResolvedValueOnce([renamed]);
    const result = await renameFolder('folder-1', 'user-1', 'New Name');
    expect(result?.name).toBe('New Name');
  });
});

describe('trashFolder', () => {
  beforeEach(() => {
    clearSelectMocks();
    clearUpdateMocks();
    clearExecuteMocks();
  });

  it('returns null when not found', async () => {
    // default mockWhere returns [] — ownership check fails
    const result = await trashFolder('folder-1', 'user-1');
    expect(result).toBeNull();
  });

  it('returns trashed folder with isTrashed true', async () => {
    mockWhere.mockResolvedValueOnce([mockFolder]);
    mockDbExecute.mockResolvedValueOnce([{ id: 'folder-1' }]);
    const result = await trashFolder('folder-1', 'user-1');
    expect(result?.isTrashed).toBe(true);
  });

  it('cascades: calls update for both folders and files tables', async () => {
    mockWhere.mockResolvedValueOnce([mockFolder]);
    mockDbExecute.mockResolvedValueOnce([
      { id: 'folder-1' },
      { id: 'folder-2' },
    ]);
    await trashFolder('folder-1', 'user-1');
    expect(mockDbUpdate).toHaveBeenCalledTimes(2);
  });
});
