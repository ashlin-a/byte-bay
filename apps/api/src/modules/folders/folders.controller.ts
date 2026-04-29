import { NextFunction, Request, Response } from 'express';

export const listFolders = async (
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

export const createFolder = async (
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
