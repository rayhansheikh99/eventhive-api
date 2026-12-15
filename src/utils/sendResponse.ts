import type { Response } from 'express';

interface SuccessPayload<T> {
  statusCode: number;
  message: string;
  data: T;
}

export function sendResponse<T>(res: Response, payload: SuccessPayload<T>): void {
  res.status(payload.statusCode).json({
    success: true,
    message: payload.message,
    data: payload.data,
  });
}
