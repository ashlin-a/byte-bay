import express, { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { createSharedLinkSchema } from './shared-links.interfaces.js';
import * as sharedLinksController from './shared-links.controller.js';

const router: Router = Router();

router.post(
  '/',
  requireAuth,
  express.json(),
  validate(createSharedLinkSchema),
  sharedLinksController.createSharedLink,
);
router.get('/:token', sharedLinksController.resolveSharedLink);
router.delete('/:id', requireAuth, sharedLinksController.revokeSharedLink);

export default router;
