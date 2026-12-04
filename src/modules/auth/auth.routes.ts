import { Router } from 'express';
import * as auth from './auth.controller';

export const authRouter = Router();
authRouter.post('/signup', auth.signup);
authRouter.post('/login', auth.login);
