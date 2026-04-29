import { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.js';
import * as authController from './auth.controller.js';

const router: Router = Router();

router.get('/me', requireAuth, authController.me);

export default router;
