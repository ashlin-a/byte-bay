import { NextFunction, Request, Response } from 'express';

export const errorHandler = (
  err: Error & { status?: number },
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  console.error(err.stack);
  res.status(err.status ?? 500).json({ success: false, message: err.message });
};
