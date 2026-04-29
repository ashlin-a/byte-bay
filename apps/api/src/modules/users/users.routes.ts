import { Router } from 'express';
import * as usersController from './users.controller.js';

const router: Router = Router();

router.get('/:id', usersController.getUser);

export default router;
