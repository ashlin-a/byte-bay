import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { NextFunction, Request, Response } from 'express';

const mockListEvents = mock<() => Promise<unknown>>(async () => []);

mock.module('./audit-events.service.js', () => ({
  listEvents: mockListEvents,
  createEvent: mock(async () => undefined),
}));

const { listEvents } = await import('./audit-events.controller.js');

// --- Helpers -----------------------------------------------------------------

const makeRes = (
  locals: Record<string, unknown> = { session: { user: { id: 'user-1' } } },
) => {
  const json = mock(() => {});
  const status = mock(() => ({ json }));
  return { res: { status, locals } as unknown as Response, status, json };
};

const next = mock() as unknown as NextFunction;

const mockEvent = {
  id: 1,
  userId: 'user-1',
  action: 'file.upload',
  fileId: null,
  fileVersionId: null,
  metadata: null,
  createdAt: new Date(),
};

beforeEach(() => {
  (next as ReturnType<typeof mock>).mockClear();
  mockListEvents.mockClear();
});

// --- listEvents --------------------------------------------------------------

describe('listEvents', () => {
  it('responds 200 with empty array when no events', async () => {
    const { res, status, json } = makeRes();
    await listEvents({ query: {} } as Request, res, next);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: [] });
  });

  it('responds 200 with events on valid query', async () => {
    mockListEvents.mockResolvedValueOnce([mockEvent]);
    const { res, status, json } = makeRes();
    await listEvents(
      { query: { action: 'file.upload', limit: '10' } } as unknown as Request,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: [mockEvent] });
  });

  it('responds 400 for invalid fileId', async () => {
    const { res, status, json } = makeRes();
    await listEvents(
      { query: { fileId: 'not-a-uuid' } } as unknown as Request,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false }),
    );
    expect(mockListEvents).not.toHaveBeenCalled();
  });

  it('responds 400 for limit out of range', async () => {
    const { res, status } = makeRes();
    await listEvents(
      { query: { limit: '0' } } as unknown as Request,
      res,
      next,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(mockListEvents).not.toHaveBeenCalled();
  });

  it('delegates service error to next', async () => {
    const err = new Error('db');
    mockListEvents.mockRejectedValueOnce(err);
    const { res } = makeRes();
    await listEvents({ query: {} } as Request, res, next);

    expect(next).toHaveBeenCalledWith(err);
  });
});
