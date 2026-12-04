import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';
import { positiveInteger } from '../utils/http';

export const userRole = z.enum(['attendee', 'organizer']);
const identitySchema = z.object({ id: positiveInteger, role: userRole });
export type Identity = z.infer<typeof identitySchema>;

declare global {
  namespace Express {
    interface Request {
      user?: Identity;
    }
  }
}

export const authenticate: RequestHandler = (req, _res, next) => {
  const authorization = req.get('Authorization')?.trim();
  const token = /^(?:Bearer\s+)?(\S+)$/i.exec(authorization ?? '')?.[1];
  if (!token) throw new AppError(401, 'Authentication required');

  try {
    req.user = identitySchema.parse(jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }));
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }
  next();
};

export function requireIdentity(req: Request): Identity {
  if (!req.user) throw new AppError(401, 'Authentication required');
  return req.user;
}

export const requireOrganizer: RequestHandler = (req, _res, next) => {
  if (requireIdentity(req).role !== 'organizer') throw new AppError(403, 'Organizer access required');
  next();
};
