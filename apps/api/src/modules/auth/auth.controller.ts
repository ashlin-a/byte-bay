import { NextFunction, Request, Response } from 'express';

export const me = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    res.status(200).json({ success: true, data: res.locals['session'] });
  } catch (error) {
    next(error);
  }
};
