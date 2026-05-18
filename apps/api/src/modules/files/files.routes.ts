import express, { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { initiateUploadSchema, moveFileSchema } from './files.interfaces.js';
import * as filesController from './files.controller.js';

const router: Router = Router();

router.use(requireAuth);

router.get('/', filesController.listFiles);
router.get('/trash', filesController.listTrashedFiles);
router.post(
  '/',
  express.json(),
  validate(initiateUploadSchema),
  filesController.initiateUpload,
);
router.get('/:id', filesController.getFile);
router.get('/:id/download-url', filesController.getDownloadUrl);
router.patch(
  '/:id',
  express.json(),
  validate(moveFileSchema),
  filesController.moveFile,
);
router.post('/:id/finalize', express.json(), filesController.finalizeUpload);
router.delete('/:id', filesController.trashFile);

export default router;
