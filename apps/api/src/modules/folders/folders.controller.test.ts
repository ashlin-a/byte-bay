import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { NextFunction, Request, Response } from 'express';
import type {
  CreateFolderInput,
  UpdateFolderInput,
} from './folders.interfaces.js';

const mockListFolders = mock<() => Promise<unknown[]>>(async () => []);
const mockListTrashedFolders = mock<() => Promise<unknown[]>>(async () => []);
const mockCreateFolder = mock<() => Promise<unknown>>(async () => null);
const mockGetFolder = mock<() => Promise<unknown>>(async () => null);
const mockRenameFolder = mock<() => Promise<unknown>>(async () => null);
const mockMoveFolder = mock<() => Promise<unknown>>(async () => null);
const mockTrashFolder = mock<() => Promise<unknown>>(async () => null);

mock.module('./folders.service.js', () => ({
  listFolders: mockListFolders,
  listTrashedFolders: mockListTrashedFolders,
  createFolder: mockCreateFolder,
  getFolder: mockGetFolder,
  renameFolder: mockRenameFolder,
  moveFolder: mockMoveFolder,
  trashFolder: mockTrashFolder,
}));

const {
  listFolders,
  listTrashedFolders,
  createFolder,
  getFolder,
  updateFolder,
  trashFolder,
} = await import('./folders.controller.js');

// --- Helpers -----------------------------------------------------------------

const makeRes = (
  locals: Record<string, unknown> = { session: { user: { id: 'user-1' } } },
) => {
  const json = mock(() => {});
  const status = mock(() => ({ json }));
  return { res: { status, locals } as unknown as Response, status, json };
};

const next = mock() as unknown as NextFunction;

const mockFolder = {
  id: 'folder-1',
  ownerId: 'user-1',
  name: 'Work',
  parentFolderId: null,
  isTrashed: false,
};

beforeEach(() => {
  (next as ReturnType<typeof mock>).mockClear();
  mockListFolders.mockClear();
  mockListTrashedFolders.mockClear();
  mockCreateFolder.mockClear();
  mockGetFolder.mockClear();
  mockRenameFolder.mockClear();
  mockMoveFolder.mockClear();
  mockTrashFolder.mockClear();
});

// --- listFolders -------------------------------------------------------------

describe('listFolders', () => {
  it('responds 200 with folder array', async () => {
    mockListFolders.mockResolvedValueOnce([mockFolder]);
    const { res, status, json } = makeRes();
    await listFolders({ query: {} } as Request, res, next);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: [mockFolder] });
  });

  it('delegates error to next', async () => {
    mockListFolders.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await listFolders({ query: {} } as Request, res, next);
    expect(next).toHaveBeenCalled();
  });
});

// --- listTrashedFolders ------------------------------------------------------

describe('listTrashedFolders', () => {
  it('responds 200 with trashed folder array', async () => {
    const trashed = { ...mockFolder, isTrashed: true };
    mockListTrashedFolders.mockResolvedValueOnce([trashed]);

    const { res, status, json } = makeRes();
    await listTrashedFolders({} as Request, res, next);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: [trashed] });
  });

  it('delegates error to next', async () => {
    mockListTrashedFolders.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await listTrashedFolders({} as Request, res, next);
    expect(next).toHaveBeenCalled();
  });
});

// --- createFolder ------------------------------------------------------------

describe('createFolder', () => {
  it('responds 201 with created folder', async () => {
    mockCreateFolder.mockResolvedValueOnce(mockFolder);
    const { res, status, json } = makeRes();
    await createFolder(
      { body: { name: 'Work' } } as Request<object, object, CreateFolderInput>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(201);
    expect(json).toHaveBeenCalledWith({ success: true, data: mockFolder });
  });

  it('delegates error to next', async () => {
    mockCreateFolder.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await createFolder(
      { body: { name: 'Work' } } as Request<object, object, CreateFolderInput>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});

// --- getFolder ---------------------------------------------------------------

describe('getFolder', () => {
  it('responds 200 when folder found', async () => {
    mockGetFolder.mockResolvedValueOnce(mockFolder);
    const { res, status, json } = makeRes();
    await getFolder(
      { params: { id: 'folder-1' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: mockFolder });
  });

  it('responds 404 when not found', async () => {
    mockGetFolder.mockResolvedValueOnce(null);
    const { res, status, json } = makeRes();
    await getFolder(
      { params: { id: 'missing' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'Folder not found',
    });
  });

  it('delegates error to next', async () => {
    mockGetFolder.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await getFolder(
      { params: { id: 'x' } } as Request<{ id: string }>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});

// --- updateFolder (rename + move) -------------------------------------------

describe('updateFolder — rename (name provided)', () => {
  it('responds 200 with renamed folder', async () => {
    const renamed = { ...mockFolder, name: 'New Name' };
    mockRenameFolder.mockResolvedValueOnce(renamed);
    const { res, status, json } = makeRes();
    await updateFolder(
      {
        params: { id: 'folder-1' },
        body: { name: 'New Name' },
      } as Request<{ id: string }, object, UpdateFolderInput>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: renamed });
    expect(mockRenameFolder).toHaveBeenCalledWith(
      'folder-1',
      'user-1',
      'New Name',
    );
    expect(mockMoveFolder).not.toHaveBeenCalled();
  });

  it('responds 404 when not found', async () => {
    mockRenameFolder.mockResolvedValueOnce(null);
    const { res, status, json } = makeRes();
    await updateFolder(
      {
        params: { id: 'missing' },
        body: { name: 'X' },
      } as Request<{ id: string }, object, UpdateFolderInput>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
  });

  it('delegates error to next', async () => {
    mockRenameFolder.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await updateFolder(
      {
        params: { id: 'x' },
        body: { name: 'X' },
      } as Request<{ id: string }, object, UpdateFolderInput>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});

describe('updateFolder — move (parentFolderId provided)', () => {
  it('responds 200 with moved folder', async () => {
    const moved = { ...mockFolder, parentFolderId: 'folder-2' };
    mockMoveFolder.mockResolvedValueOnce(moved);
    const { res, status, json } = makeRes();
    await updateFolder(
      {
        params: { id: 'folder-1' },
        body: { parentFolderId: 'folder-2' },
      } as Request<{ id: string }, object, UpdateFolderInput>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: moved });
    expect(mockMoveFolder).toHaveBeenCalledWith(
      'folder-1',
      'user-1',
      'folder-2',
    );
    expect(mockRenameFolder).not.toHaveBeenCalled();
  });

  it('responds 200 when moving to root (parentFolderId null)', async () => {
    const moved = { ...mockFolder, parentFolderId: null };
    mockMoveFolder.mockResolvedValueOnce(moved);
    const { res, status, json } = makeRes();
    await updateFolder(
      {
        params: { id: 'folder-1' },
        body: { parentFolderId: null },
      } as Request<{ id: string }, object, UpdateFolderInput>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(mockMoveFolder).toHaveBeenCalledWith('folder-1', 'user-1', null);
  });

  it('responds 404 when source not found', async () => {
    mockMoveFolder.mockResolvedValueOnce(null);
    const { res, status, json } = makeRes();
    await updateFolder(
      {
        params: { id: 'missing' },
        body: { parentFolderId: 'folder-2' },
      } as Request<{ id: string }, object, UpdateFolderInput>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
  });

  it('delegates error to next (e.g. CircularMoveError)', async () => {
    mockMoveFolder.mockRejectedValueOnce(new Error('circular'));
    const { res } = makeRes();
    await updateFolder(
      {
        params: { id: 'folder-1' },
        body: { parentFolderId: 'folder-1' },
      } as Request<{ id: string }, object, UpdateFolderInput>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});

// --- trashFolder -------------------------------------------------------------

describe('trashFolder', () => {
  it('responds 200 with trashed folder', async () => {
    const trashed = { ...mockFolder, isTrashed: true };
    mockTrashFolder.mockResolvedValueOnce(trashed);
    const { res, status, json } = makeRes();
    await trashFolder(
      { params: { id: 'folder-1' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: trashed });
  });

  it('responds 404 when not found', async () => {
    mockTrashFolder.mockResolvedValueOnce(null);
    const { res, status, json } = makeRes();
    await trashFolder(
      { params: { id: 'missing' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
  });

  it('delegates error to next', async () => {
    mockTrashFolder.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await trashFolder(
      { params: { id: 'x' } } as Request<{ id: string }>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});
