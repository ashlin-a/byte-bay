import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';

export const validate =
  (schema: ZodType) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      console.error('Validation error:', result.error.issues);
      res.status(400).json({ success: false, message: 'Invalid request body' });
      return;
    }
    req.body = result.data;
    next();
  };
