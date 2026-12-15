import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.middleware';
import { authController } from './auth.controller';
import { loginSchema, signupSchema } from './auth.validation';

export const authRoutes = Router();

authRoutes.post('/signup', validateRequest({ body: signupSchema }), authController.signup);
authRoutes.post('/login', validateRequest({ body: loginSchema }), authController.login);
