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

const {
  listFolders,
  listTrashedFolders,
  createFolder,
  getFolder,
  renameFolder,
  moveFolder,
  trashFolder,
} = await import('./folders.service.js');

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

describe('listTrashedFolders', () => {
  beforeEach(clearSelectMocks);

  it('returns empty array when no trashed folders', async () => {
    const result = await listTrashedFolders('user-1');
    expect(result).toEqual([]);
  });

  it('returns trashed folders for owner', async () => {
    const trashed = { ...mockFolder, isTrashed: true };
    mockWhere.mockResolvedValueOnce([trashed]);
    const result = await listTrashedFolders('user-1');
    expect(result).toEqual([trashed]);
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

describe('moveFolder', () => {
  beforeEach(() => {
    clearSelectMocks();
    clearUpdateMocks();
    clearExecuteMocks();
  });

  it('returns null when source folder not found', async () => {
    // default mockWhere returns [] — ownership check fails
    const result = await moveFolder('folder-1', 'user-1', null);
    expect(result).toBeNull();
  });

  it('moves to root (parentFolderId null) without CTE check', async () => {
    mockWhere.mockResolvedValueOnce([mockFolder]); // source found
    const moved = { ...mockFolder, parentFolderId: null };
    mockUpdateReturning.mockResolvedValueOnce([moved]);
    const result = await moveFolder('folder-1', 'user-1', null);
    expect(result?.parentFolderId).toBeNull();
    expect(mockDbExecute).not.toHaveBeenCalled();
  });

  it('moves to a valid parent folder', async () => {
    const targetFolder = { ...mockFolder, id: 'folder-2' };
    mockWhere.mockResolvedValueOnce([mockFolder]); // source found
    mockWhere.mockResolvedValueOnce([targetFolder]); // target found
    mockDbExecute.mockResolvedValueOnce([{ id: 'folder-1' }]); // subtree (no overlap)
    const moved = { ...mockFolder, parentFolderId: 'folder-2' };
    mockUpdateReturning.mockResolvedValueOnce([moved]);
    const result = await moveFolder('folder-1', 'user-1', 'folder-2');
    expect(result?.parentFolderId).toBe('folder-2');
  });

  it('throws 404 when target folder not found', async () => {
    mockWhere.mockResolvedValueOnce([mockFolder]); // source found
    // target check returns [] → not found
    let err: unknown;
    try {
      await moveFolder('folder-1', 'user-1', 'missing');
    } catch (e) {
      err = e;
    }
    expect((err as { status?: number }).status).toBe(404);
  });

  it('throws CircularMoveError when target is in subtree', async () => {
    mockWhere.mockResolvedValueOnce([mockFolder]); // source found
    mockWhere.mockResolvedValueOnce([{ ...mockFolder, id: 'child-1' }]); // target found
    // subtree includes child-1 (= target)
    mockDbExecute.mockResolvedValueOnce([
      { id: 'folder-1' },
      { id: 'child-1' },
    ]);
    let err: unknown;
    try {
      await moveFolder('folder-1', 'user-1', 'child-1');
    } catch (e) {
      err = e;
    }
    expect((err as Error).message).toMatch(/subtree/i);
    expect((err as { status?: number }).status).toBe(400);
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
