import { NextFunction, Request, Response } from 'express';

export const register = async (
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

export const login = async (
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
