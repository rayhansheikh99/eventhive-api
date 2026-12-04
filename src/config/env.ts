import 'dotenv/config';
import { z } from 'zod';

export const env = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*(ms|s|m|h|d|w|y)?$/i),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
}).parse(process.env);
