import { NextFunction, Request, Response } from 'express';

export const listVersions = async (
  _req: Request<{ fileId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    res.status(501).json({ success: false, message: 'Not implemented' });
  } catch (error) {
    next(error);
  }
};
