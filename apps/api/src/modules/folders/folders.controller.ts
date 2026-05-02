import { NextFunction, Request, Response } from 'express';
import type {
  CreateFolderInput,
  RenameFolderInput,
} from './folders.interfaces.js';
import * as foldersService from './folders.service.js';

export const listFolders = async (
  req: Request<object, object, object, { parentFolderId?: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const folders = await foldersService.listFolders(
      userId,
      req.query.parentFolderId,
    );
    res.status(200).json({ success: true, data: folders });
  } catch (error) {
    next(error);
  }
};

export const createFolder = async (
  req: Request<object, object, CreateFolderInput>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const folder = await foldersService.createFolder(userId, req.body);
    res.status(201).json({ success: true, data: folder });
  } catch (error) {
    next(error);
  }
};

export const getFolder = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const folder = await foldersService.getFolder(req.params.id, userId);
    if (!folder) {
      res.status(404).json({ success: false, message: 'Folder not found' });
      return;
    }
    res.status(200).json({ success: true, data: folder });
  } catch (error) {
    next(error);
  }
};

export const renameFolder = async (
  req: Request<{ id: string }, object, RenameFolderInput>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const folder = await foldersService.renameFolder(
      req.params.id,
      userId,
      req.body.name,
    );
    if (!folder) {
      res.status(404).json({ success: false, message: 'Folder not found' });
      return;
    }
    res.status(200).json({ success: true, data: folder });
  } catch (error) {
    next(error);
  }
};

export const trashFolder = async (
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = res.locals['session'].user.id as string;
    const folder = await foldersService.trashFolder(req.params.id, userId);
    if (!folder) {
      res.status(404).json({ success: false, message: 'Folder not found' });
      return;
    }
    res.status(200).json({ success: true, data: folder });
  } catch (error) {
    next(error);
  }
};
