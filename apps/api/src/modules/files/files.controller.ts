import { NextFunction, Request, Response } from 'express';

export const listFiles = async (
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

export const createFile = async (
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
