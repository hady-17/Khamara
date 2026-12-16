import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import * as controller from './user.controller';

/** /api/account: everything here needs a signed-in user. */
export const userRouter = Router();

userRouter.use(authenticate);
userRouter.get('/profile', controller.getProfile);
