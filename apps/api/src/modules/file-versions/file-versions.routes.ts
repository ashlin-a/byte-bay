import { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.js';
import * as fileVersionsController from './file-versions.controller.js';

const router: Router = Router();

router.get(
  '/:fileId/versions',
  requireAuth,
  fileVersionsController.listVersions,
);

export default router;
