import { NextFunction, Request, Response } from 'express';
import type {
  CreateFolderInput,
  UpdateFolderInput,
} from './folders.interfaces.js';
import { listFoldersQuerySchema } from './folders.interfaces.js';
import * as foldersService from './folders.service.js';
import { getSession } from '../../utils/session.js';

export const listFolders = async (
  req: Request<object, object, object, { parentFolderId?: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = listFoldersQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res
        .status(400)
        .json({ success: false, message: 'Invalid query parameters' });
      return;
    }
    const userId = getSession(res);
    const folders = await foldersService.listFolders(
      userId,
      parsed.data.parentFolderId,
    );
    res.status(200).json({ success: true, data: folders });
  } catch (error) {
    next(error);
  }
};

export const listTrashedFolders = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getSession(res);
    const folders = await foldersService.listTrashedFolders(userId);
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
    const userId = getSession(res);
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
    const userId = getSession(res);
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

export const updateFolder = async (
  req: Request<{ id: string }, object, UpdateFolderInput>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = getSession(res);
    const { name, parentFolderId } = req.body;
    let folder: Awaited<ReturnType<typeof foldersService.getFolder>>;
    if (name !== undefined) {
      folder = await foldersService.renameFolder(req.params.id, userId, name);
    } else {
      folder = await foldersService.moveFolder(
        req.params.id,
        userId,
        parentFolderId ?? null,
      );
    }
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
    const userId = getSession(res);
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
