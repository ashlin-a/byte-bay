import express, { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { updateMeSchema } from './users.interfaces.js';
import * as usersController from './users.controller.js';

const router: Router = Router();

router.use(requireAuth);

// /me must precede /:id — Express would match 'me' as an id param otherwise
router.get('/me', usersController.getMe);
router.patch(
  '/me',
  express.json(),
  validate(updateMeSchema),
  usersController.updateMe,
);
router.get('/:id', usersController.getUserById);

export default router;
