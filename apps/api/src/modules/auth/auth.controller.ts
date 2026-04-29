import { NextFunction, Request, Response } from 'express';
import { SignUpInput } from './auth.interfaces.js';
import { signUpUser } from './auth.service.js';

export const signUp = async (
  req: Request<object, object, SignUpInput>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const data = await signUpUser(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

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
