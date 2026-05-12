import { NextFunction, Request, Response } from 'express';
import type { CreateSharedLinkInput } from './shared-links.interfaces.js';
import * as sharedLinksService from './shared-links.service.js';
import { getSession } from '../../utils/session.js';

export const createSharedLink = async (
  req: Request<object, object, CreateSharedLinkInput>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getSession(res);
    const link = await sharedLinksService.createSharedLink(userId, req.body);
    res.status(201).json({ success: true, data: link });
  } catch (error) {
    next(error);
  }
};

export const resolveSharedLink = async (
  req: Request<{ token: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await sharedLinksService.resolveLink(req.params.token);
    if (!result) {
      res.status(404).json({ success: false, message: 'Link not found' });
      return;
    }
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const revokeSharedLink = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getSession(res);
    const link = await sharedLinksService.revokeLink(req.params.id, userId);
    if (!link) {
      res.status(404).json({ success: false, message: 'Link not found' });
      return;
    }
    res.status(200).json({ success: true, data: link });
  } catch (error) {
    next(error);
  }
};
