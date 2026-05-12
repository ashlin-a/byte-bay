import { NextFunction, Request, Response } from 'express';
import { listEventsQuerySchema } from './audit-events.interfaces.js';
import * as auditEventsService from './audit-events.service.js';
import { getSession } from '../../utils/session.js';

export const listEvents = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = listEventsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ success: false, errors: parsed.error.issues });
      return;
    }
    const userId = getSession(res);
    const events = await auditEventsService.listEvents(userId, parsed.data);
    res.status(200).json({ success: true, data: events });
  } catch (error) {
    next(error);
  }
};
