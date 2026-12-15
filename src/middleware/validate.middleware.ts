import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { AppError, type ErrorDetail } from '../utils/AppError';

interface ValidationSchemas {
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
}

function collectIssues(
  schema: ZodType,
  input: unknown,
  fallbackField: string,
  errors: ErrorDetail[],
): { ok: true; data: unknown } | { ok: false } {
  const result = schema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  for (const issue of result.error.issues) {
    errors.push({
      field: issue.path.join('.') || fallbackField,
      message: issue.message,
    });
  }
  return { ok: false };
}

export function validateRequest(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    const errors: ErrorDetail[] = [];

    if (schemas.params) {
      collectIssues(schemas.params, req.params, 'params', errors);
    }
    if (schemas.query) {
      collectIssues(schemas.query, req.query, 'query', errors);
    }
    if (schemas.body) {
      const parsed = collectIssues(schemas.body, req.body ?? {}, 'body', errors);
      if (parsed.ok) {
        req.body = parsed.data;
      }
    }

    if (errors.length > 0) {
      throw new AppError(400, 'Validation Error', errors);
    }
    next();
  };
}
