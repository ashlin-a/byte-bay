import { NextFunction, Request, Response } from 'express';
import type { UpdateMeInput } from './users.interfaces.js';
import * as usersService from './users.service.js';

export const getMe = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const userData = await usersService.getById(userId);
    res.status(200).json({ success: true, data: userData });
  } catch (error) {
    next(error);
  }
};

export const getUserById = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    if (req.params.id !== userId) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const userData = await usersService.getById(userId);
    res.status(200).json({ success: true, data: userData });
  } catch (error) {
    next(error);
  }
};

export const updateMe = async (
  req: Request<object, object, UpdateMeInput>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const updated = await usersService.updateMe(userId, req.body);
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
