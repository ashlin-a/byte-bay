import { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.js';
import * as auditEventsController from './audit-events.controller.js';

const router: Router = Router();

router.use(requireAuth);
router.get('/', auditEventsController.listEvents);

export default router;
