import { NextFunction, Request, Response } from 'express';

export const listVersions = async (
  _req: Request<{ fileId: string }>,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // TODO
  } catch (error) {
    next(error);
  }
};
