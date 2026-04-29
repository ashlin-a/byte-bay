import { Router } from 'express';
import * as fileVersionsController from './file-versions.controller.js';

const router: Router = Router();

router.get('/:fileId/versions', fileVersionsController.listVersions);

export default router;
