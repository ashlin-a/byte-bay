import { NextFunction, Request, Response } from 'express';

const NAMED_STATUS: Record<string, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  GONE: 410,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
};

export const errorHandler = (
  err: Error & { status?: unknown },
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (process.env.NODE_ENV !== 'test') console.error(err.stack);
  const raw = err.status;
  const status =
    typeof raw === 'number' && Number.isInteger(raw)
      ? raw
      : typeof raw === 'string'
        ? (NAMED_STATUS[raw] ?? 500)
        : 500;
  const message = status < 500 ? err.message : 'Internal server error';
  res.status(status).json({ success: false, message });
};
