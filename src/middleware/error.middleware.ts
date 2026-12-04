import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError } from '../utils/app-error';

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, 'Route not found'));
};

export const handleError: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({
      success: false,
      message: error.message,
      ...(error.errors && { errors: error.errors }),
    });
    return;
  }
  if (error instanceof URIError || (
    error instanceof SyntaxError && 'status' in error && error.status === 400
  )) {
    res.status(400).json({ success: false, message: 'Invalid request' });
    return;
  }
  res.status(500).json({ success: false, message: 'Internal server error' });
};
