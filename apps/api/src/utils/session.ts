import type { Response } from 'express';

export const getSession = (res: Response): string =>
  res.locals['session'].user.id as string;
