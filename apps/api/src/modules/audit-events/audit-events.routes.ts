import { Router } from 'express';
import * as auditEventsController from './audit-events.controller.js';

const router: Router = Router();

router.get('/', auditEventsController.listEvents);

export default router;
