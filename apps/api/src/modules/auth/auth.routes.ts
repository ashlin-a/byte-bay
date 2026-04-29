import express, { Router } from 'express';
import { validate } from '../../middlewares/validate.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { signUpSchema } from './auth.interfaces.js';
import * as authController from './auth.controller.js';

const router: Router = Router();

router.post(
  '/sign-up',
  express.json(),
  validate(signUpSchema),
  authController.signUp,
);
router.get('/me', requireAuth, authController.me);

export default router;
