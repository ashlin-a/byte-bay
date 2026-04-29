import { NextFunction, Request, Response } from 'express';

export const getUser = async (
  _req: Request<{ id: string }>,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // TODO
  } catch (error) {
    next(error);
  }
};
