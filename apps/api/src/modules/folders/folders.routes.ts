import express, { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import {
  createFolderSchema,
  updateFolderSchema,
} from './folders.interfaces.js';
import * as foldersController from './folders.controller.js';

const router: Router = Router();

router.use(requireAuth);

router.get('/', foldersController.listFolders);
router.get('/trash', foldersController.listTrashedFolders);
router.post(
  '/',
  express.json(),
  validate(createFolderSchema),
  foldersController.createFolder,
);
router.get('/:id', foldersController.getFolder);
router.patch(
  '/:id',
  express.json(),
  validate(updateFolderSchema),
  foldersController.updateFolder,
);
router.delete('/:id', foldersController.trashFolder);

export default router;
