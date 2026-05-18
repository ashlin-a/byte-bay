import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { NextFunction, Request, Response } from 'express';

const mockInitiateUpload = mock(async () => ({
  file: { id: 'file-1', name: 'test.txt' },
  uploadUrl: 'https://presigned.example.com/upload',
}));
const mockListFiles = mock<() => Promise<unknown[]>>(async () => []);
const mockListTrashedFiles = mock<() => Promise<unknown[]>>(async () => []);
const mockGetFile = mock<() => Promise<unknown>>(async () => null);
const mockGetDownloadUrl = mock<() => Promise<unknown>>(async () => null);
const mockMoveFile = mock<() => Promise<unknown>>(async () => null);
const mockTrashFile = mock<() => Promise<unknown>>(async () => null);
const mockFinalizeUpload = mock<() => Promise<unknown>>(async () => null);

mock.module('./files.service.js', () => ({
  initiateUpload: mockInitiateUpload,
  listFiles: mockListFiles,
  listTrashedFiles: mockListTrashedFiles,
  getFile: mockGetFile,
  getDownloadUrl: mockGetDownloadUrl,
  moveFile: mockMoveFile,
  trashFile: mockTrashFile,
  finalizeUpload: mockFinalizeUpload,
}));

const {
  getDownloadUrl,
  getFile,
  initiateUpload,
  listFiles,
  listTrashedFiles,
  moveFile,
  trashFile,
  finalizeUpload,
} = await import('./files.controller.js');

// --- Helpers -----------------------------------------------------------------

const makeRes = (
  locals: Record<string, unknown> = { session: { user: { id: 'user-1' } } },
) => {
  const json = mock(() => {});
  const status = mock(() => ({ json }));
  return { res: { status, locals } as unknown as Response, status, json };
};

const next = mock() as unknown as NextFunction;

beforeEach(() => {
  (next as ReturnType<typeof mock>).mockClear();
  mockInitiateUpload.mockClear();
  mockListFiles.mockClear();
  mockListTrashedFiles.mockClear();
  mockGetFile.mockClear();
  mockGetDownloadUrl.mockClear();
  mockMoveFile.mockClear();
  mockTrashFile.mockClear();
  mockFinalizeUpload.mockClear();
});

// --- initiateUpload ----------------------------------------------------------

describe('initiateUpload', () => {
  it('responds 201 with file and uploadUrl', async () => {
    const data = {
      file: { id: '1', name: 'a.txt' },
      uploadUrl: 'https://s3.example.com/put',
    };
    mockInitiateUpload.mockResolvedValueOnce(data);

    const { res, status, json } = makeRes();
    await initiateUpload(
      { body: { name: 'a.txt', sizeBytes: 100 } } as Request,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(201);
    expect(json).toHaveBeenCalledWith({ success: true, data });
  });

  it('delegates error to next', async () => {
    const error = new Error('tx failed');
    mockInitiateUpload.mockRejectedValueOnce(error);

    const { res } = makeRes();
    await initiateUpload({ body: {} } as Request, res, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});

// --- listFiles ---------------------------------------------------------------

describe('listFiles', () => {
  it('responds 200 with file array', async () => {
    const files = [{ id: '1' }, { id: '2' }];
    mockListFiles.mockResolvedValueOnce(files);

    const { res, status, json } = makeRes();
    await listFiles({ query: {} } as Request, res, next);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: files });
  });

  it('delegates error to next', async () => {
    mockListFiles.mockRejectedValueOnce(new Error('db error'));
    const { res } = makeRes();
    await listFiles({ query: {} } as Request, res, next);
    expect(next).toHaveBeenCalled();
  });
});

// --- listTrashedFiles --------------------------------------------------------

describe('listTrashedFiles', () => {
  it('responds 200 with trashed file array', async () => {
    const files = [{ id: '1', isTrashed: true }];
    mockListTrashedFiles.mockResolvedValueOnce(files);

    const { res, status, json } = makeRes();
    await listTrashedFiles({} as Request, res, next);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: files });
  });

  it('delegates error to next', async () => {
    mockListTrashedFiles.mockRejectedValueOnce(new Error('db error'));
    const { res } = makeRes();
    await listTrashedFiles({} as Request, res, next);
    expect(next).toHaveBeenCalled();
  });
});

// --- getFile -----------------------------------------------------------------

describe('getFile', () => {
  it('responds 200 when file found', async () => {
    const file = { id: 'file-1', name: 'doc.pdf' };
    mockGetFile.mockResolvedValueOnce(file);

    const { res, status, json } = makeRes();
    await getFile(
      { params: { id: 'file-1' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: file });
  });

  it('responds 404 when file not found', async () => {
    mockGetFile.mockResolvedValueOnce(null);

    const { res, status, json } = makeRes();
    await getFile(
      { params: { id: 'missing' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'File not found',
    });
  });

  it('delegates error to next', async () => {
    mockGetFile.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await getFile(
      { params: { id: 'x' } } as Request<{ id: string }>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});

// --- getDownloadUrl ----------------------------------------------------------

describe('getDownloadUrl', () => {
  it('responds 200 with url when found', async () => {
    mockGetDownloadUrl.mockResolvedValueOnce('https://s3.example.com/get');

    const { res, status, json } = makeRes();
    await getDownloadUrl(
      { params: { id: 'file-1' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({
      success: true,
      data: { url: 'https://s3.example.com/get' },
    });
  });

  it('responds 404 when not found', async () => {
    mockGetDownloadUrl.mockResolvedValueOnce(null);

    const { res, status, json } = makeRes();
    await getDownloadUrl(
      { params: { id: 'x' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
  });
});

// --- moveFile ----------------------------------------------------------------

describe('moveFile', () => {
  it('responds 200 with moved file', async () => {
    const file = { id: 'file-1', folderId: 'folder-1' };
    mockMoveFile.mockResolvedValueOnce(file);

    const { res, status, json } = makeRes();
    await moveFile(
      { params: { id: 'file-1' }, body: { folderId: 'folder-1' } } as Request<
        { id: string },
        object,
        { folderId: string | null }
      >,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: file });
  });

  it('responds 200 when moving to root (folderId null)', async () => {
    const file = { id: 'file-1', folderId: null };
    mockMoveFile.mockResolvedValueOnce(file);

    const { res, status, json } = makeRes();
    await moveFile(
      { params: { id: 'file-1' }, body: { folderId: null } } as Request<
        { id: string },
        object,
        { folderId: string | null }
      >,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: file });
  });

  it('responds 404 when file not found', async () => {
    mockMoveFile.mockResolvedValueOnce(null);

    const { res, status, json } = makeRes();
    await moveFile(
      { params: { id: 'missing' }, body: { folderId: null } } as Request<
        { id: string },
        object,
        { folderId: string | null }
      >,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'File not found',
    });
  });

  it('delegates error to next', async () => {
    mockMoveFile.mockRejectedValueOnce(new Error('target not found'));
    const { res } = makeRes();
    await moveFile(
      { params: { id: 'x' }, body: { folderId: 'folder-1' } } as Request<
        { id: string },
        object,
        { folderId: string | null }
      >,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});

// --- finalizeUpload ----------------------------------------------------------

describe('finalizeUpload', () => {
  it('responds 200 with finalized file', async () => {
    const file = { id: 'file-1', uploadStatus: 'complete' };
    mockFinalizeUpload.mockResolvedValueOnce(file);

    const { res, status, json } = makeRes();
    await finalizeUpload(
      { params: { id: 'file-1' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: file });
  });

  it('delegates error to next when service throws', async () => {
    const error = new Error('not found');
    mockFinalizeUpload.mockRejectedValueOnce(error);

    const { res } = makeRes();
    await finalizeUpload(
      { params: { id: 'file-1' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(next).toHaveBeenCalledWith(error);
  });
});

// --- trashFile ---------------------------------------------------------------

describe('trashFile', () => {
  it('responds 200 with trashed file', async () => {
    const file = { id: 'file-1', isTrashed: true };
    mockTrashFile.mockResolvedValueOnce(file);

    const { res, status, json } = makeRes();
    await trashFile(
      { params: { id: 'file-1' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: file });
  });

  it('responds 404 when file not found', async () => {
    mockTrashFile.mockResolvedValueOnce(null);

    const { res, status, json } = makeRes();
    await trashFile(
      { params: { id: 'gone' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
  });

  it('delegates error to next', async () => {
    mockTrashFile.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await trashFile(
      { params: { id: 'x' } } as Request<{ id: string }>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});
