import { Router } from 'express';
import * as foldersController from './folders.controller.js';

const router: Router = Router();

router.get('/', foldersController.listFolders);
router.post('/', foldersController.createFolder);

export default router;
