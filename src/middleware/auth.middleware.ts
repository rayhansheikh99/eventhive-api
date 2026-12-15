import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import type { UserRole } from '../modules/auth/auth.interface';
import { AppError } from '../utils/AppError';

function isUserRole(value: unknown): value is UserRole {
  return value === 'attendee' || value === 'organizer';
}

function extractToken(header?: string): string | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;

  const match = /^(?:Bearer\s+)?(\S+)$/i.exec(trimmed);
  return match ? match[1] : null;
}

export const authenticate: RequestHandler = (req, _res, next) => {
  const token = extractToken(req.headers.authorization);
  if (!token) {
    throw new AppError(401, 'Authentication token is missing');
  }

  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    !('id' in decoded) ||
    !('role' in decoded) ||
    typeof decoded.id !== 'number' ||
    !Number.isInteger(decoded.id) ||
    decoded.id < 1 ||
    !isUserRole(decoded.role)
  ) {
    throw new AppError(401, 'Invalid or expired token');
  }

  req.user = { id: decoded.id, role: decoded.role };
  next();
};

export function authorize(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      throw new AppError(401, 'Authentication token is missing');
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to perform this action');
    }
    next();
  };
}
