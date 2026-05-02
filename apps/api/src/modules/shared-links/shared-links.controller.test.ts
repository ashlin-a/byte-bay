import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { NextFunction, Request, Response } from 'express';
import type { CreateSharedLinkInput } from './shared-links.interfaces.js';

const mockCreateSharedLink = mock<() => Promise<unknown>>(async () => null);
const mockResolveLink = mock<() => Promise<unknown>>(async () => null);
const mockRevokeLink = mock<() => Promise<unknown>>(async () => null);

mock.module('./shared-links.service.js', () => ({
  createSharedLink: mockCreateSharedLink,
  resolveLink: mockResolveLink,
  revokeLink: mockRevokeLink,
  findByToken: mock(async () => undefined),
}));

const { createSharedLink, resolveSharedLink, revokeSharedLink } =
  await import('./shared-links.controller.js');

// --- Helpers -----------------------------------------------------------------

const makeRes = (
  locals: Record<string, unknown> = { session: { user: { id: 'user-1' } } },
) => {
  const json = mock(() => {});
  const status = mock(() => ({ json }));
  return { res: { status, locals } as unknown as Response, status, json };
};

const next = mock() as unknown as NextFunction;

const mockLink = {
  id: 'link-1',
  fileId: 'file-1',
  token: 'tok-abc',
  accessLevel: 'view',
  isRevoked: false,
};

beforeEach(() => {
  (next as ReturnType<typeof mock>).mockClear();
  mockCreateSharedLink.mockClear();
  mockResolveLink.mockClear();
  mockRevokeLink.mockClear();
});

// --- createSharedLink --------------------------------------------------------

describe('createSharedLink', () => {
  it('responds 201 with created link', async () => {
    mockCreateSharedLink.mockResolvedValueOnce(mockLink);
    const { res, status, json } = makeRes();
    await createSharedLink(
      {
        body: { fileId: 'file-1', accessLevel: 'view' },
      } as Request<object, object, CreateSharedLinkInput>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(201);
    expect(json).toHaveBeenCalledWith({ success: true, data: mockLink });
  });

  it('delegates error to next', async () => {
    mockCreateSharedLink.mockRejectedValueOnce(new Error('not found'));
    const { res } = makeRes();
    await createSharedLink(
      {
        body: { fileId: 'file-1', accessLevel: 'view' },
      } as Request<object, object, CreateSharedLinkInput>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});

// --- resolveSharedLink -------------------------------------------------------

describe('resolveSharedLink', () => {
  it('responds 200 with resolved data', async () => {
    const data = {
      fileName: 'doc.pdf',
      mimeType: 'application/pdf',
      downloadUrl: 'https://s3.example.com/dl',
    };
    mockResolveLink.mockResolvedValueOnce(data);
    const { res, status, json } = makeRes();
    await resolveSharedLink(
      { params: { token: 'tok-abc' } } as Request<{ token: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data });
  });

  it('responds 404 when token not found (null)', async () => {
    mockResolveLink.mockResolvedValueOnce(null);
    const { res, status, json } = makeRes();
    await resolveSharedLink(
      { params: { token: 'missing' } } as Request<{ token: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'Link not found',
    });
  });

  it('delegates GoneError and other errors to next', async () => {
    const err = new Error('gone');
    mockResolveLink.mockRejectedValueOnce(err);
    const { res } = makeRes();
    await resolveSharedLink(
      { params: { token: 'tok-abc' } } as Request<{ token: string }>,
      res,
      next,
    );
    expect(next).toHaveBeenCalledWith(err);
  });
});

// --- revokeSharedLink --------------------------------------------------------

describe('revokeSharedLink', () => {
  it('responds 200 with revoked link', async () => {
    const revoked = { ...mockLink, isRevoked: true };
    mockRevokeLink.mockResolvedValueOnce(revoked);
    const { res, status, json } = makeRes();
    await revokeSharedLink(
      { params: { id: 'link-1' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: revoked });
  });

  it('responds 404 when link not found', async () => {
    mockRevokeLink.mockResolvedValueOnce(null);
    const { res, status, json } = makeRes();
    await revokeSharedLink(
      { params: { id: 'missing' } } as Request<{ id: string }>,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'Link not found',
    });
  });

  it('delegates error to next', async () => {
    mockRevokeLink.mockRejectedValueOnce(new Error('db'));
    const { res } = makeRes();
    await revokeSharedLink(
      { params: { id: 'x' } } as Request<{ id: string }>,
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});
