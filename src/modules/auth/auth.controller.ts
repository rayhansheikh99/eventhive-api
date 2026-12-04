import type { RequestHandler } from 'express';
import { z } from 'zod';
import { userRole } from '../../middleware/auth.middleware';
import { sendSuccess, validate } from '../../utils/http';
import * as auth from './auth.service';

const loginBody = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).refine((value) => Buffer.byteLength(value) <= 72, 'Must be at most 72 bytes'),
});
const signupBody = loginBody.extend({
  name: z.string().trim().min(1),
  role: userRole.default('attendee'),
});

export const signup: RequestHandler = async (req, res) => {
  const user = await auth.signup(validate(signupBody, req.body));
  sendSuccess(res, 201, 'User registered successfully', user);
};

export const login: RequestHandler = async (req, res) => {
  const data = await auth.login(validate(loginBody, req.body));
  sendSuccess(res, 200, 'Login successful', data);
};
