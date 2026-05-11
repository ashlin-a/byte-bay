import { NextFunction, Request, Response } from 'express';
import { InitiateUploadInput, MoveFileInput } from './files.interfaces.js';
import * as filesService from './files.service.js';

export const initiateUpload = async (
  req: Request<object, object, InitiateUploadInput>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const result = await filesService.initiateUpload(req.body, userId);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const listFiles = async (
  req: Request<object, object, object, { folderId?: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const files = await filesService.listFiles(userId, req.query.folderId);
    res.status(200).json({ success: true, data: files });
  } catch (error) {
    next(error);
  }
};

export const getFile = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const file = await filesService.getFile(req.params.id, userId);
    if (!file) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }
    res.status(200).json({ success: true, data: file });
  } catch (error) {
    next(error);
  }
};

export const getDownloadUrl = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const url = await filesService.getDownloadUrl(req.params.id, userId);
    if (!url) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }
    res.status(200).json({ success: true, data: { url } });
  } catch (error) {
    next(error);
  }
};

export const moveFile = async (
  req: Request<{ id: string }, object, MoveFileInput>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const file = await filesService.moveFile(
      req.params.id,
      userId,
      req.body.folderId,
    );
    if (!file) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }
    res.status(200).json({ success: true, data: file });
  } catch (error) {
    next(error);
  }
};

export const finalizeUpload = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const file = await filesService.finalizeUpload(req.params.id, userId);
    res.status(200).json({ success: true, data: file });
  } catch (error) {
    next(error);
  }
};

export const trashFile = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const file = await filesService.trashFile(req.params.id, userId);
    if (!file) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }
    res.status(200).json({ success: true, data: file });
  } catch (error) {
    next(error);
  }
};
