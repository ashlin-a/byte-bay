import { NextFunction, Request, Response } from 'express';

export const createSharedLink = async (
  _req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // TODO
  } catch (error) {
    next(error);
  }
};

export const resolveSharedLink = async (
  _req: Request<{ token: string }>,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // TODO
  } catch (error) {
    next(error);
  }
};
