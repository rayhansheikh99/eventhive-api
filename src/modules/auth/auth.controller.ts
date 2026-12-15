import type { RequestHandler } from 'express';
import { sendResponse } from '../../utils/sendResponse';
import type { LoginDto, SignupDto } from './auth.interface';
import { authService } from './auth.service';

export const authController = {
  signup: (async (req, res) => {
    const user = await authService.signup(req.body as SignupDto);
    sendResponse(res, {
      statusCode: 201,
      message: 'User registered successfully',
      data: user,
    });
  }) as RequestHandler,

  login: (async (req, res) => {
    const result = await authService.login(req.body as LoginDto);
    sendResponse(res, {
      statusCode: 200,
      message: 'Login successful',
      data: result,
    });
  }) as RequestHandler,
};
