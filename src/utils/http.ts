import type { Response } from 'express';
import { z } from 'zod';
import { AppError } from './app-error';

const maxDbInteger = 2_147_483_647;
export const positiveInteger = z.number().int().min(1).max(maxDbInteger);
const idParam = z.string().regex(/^[0-9]+$/).transform(Number).pipe(positiveInteger);

export function validate<T>(schema: z.ZodType<T>, input: unknown, fallbackField = 'body'): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new AppError(400, 'Validation Error', parsed.error.issues.map((issue) => ({
    field: issue.path.join('.') || fallbackField,
    message: issue.message,
  })));
}

export function readId(value: unknown): number {
  return validate(idParam, value, 'id');
}

export function sendSuccess(res: Response, status: number, message: string, data: unknown): void {
  res.status(status).json({ success: true, message, data });
}
