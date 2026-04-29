import { Router } from 'express';
import * as sharedLinksController from './shared-links.controller.js';

const router: Router = Router();

router.post('/', sharedLinksController.createSharedLink);
router.get('/:token', sharedLinksController.resolveSharedLink);

export default router;
