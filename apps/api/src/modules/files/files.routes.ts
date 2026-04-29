import { Router } from 'express';
import * as filesController from './files.controller.js';

const router: Router = Router();

router.get('/', filesController.listFiles);
router.post('/', filesController.createFile);

export default router;
