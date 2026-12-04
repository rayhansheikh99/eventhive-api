import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { DatabaseError } from 'pg';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import type { Identity } from '../../middleware/auth.middleware';
import { AppError } from '../../utils/app-error';

type User = Identity & { name: string; email: string };
type RegisteredUser = User & { created_at: Date; updated_at: Date };
type SignupInput = Pick<User, 'name' | 'email' | 'role'> & { password: string };
type LoginInput = { email: string; password: string };

export async function signup(input: SignupInput): Promise<RegisteredUser> {
  const hash = await bcrypt.hash(input.password, 10);
  try {
    const result = await pool.query<RegisteredUser>(
      'INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role, created_at, updated_at',
      [input.name, input.email, hash, input.role],
    );
    return result.rows[0];
  } catch (error) {
    if (error instanceof DatabaseError && error.code === '23505' && error.constraint === 'users_email_key') {
      throw new AppError(409, 'Email already registered');
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<{ token: string; user: User }> {
  const { rows: [account] } = await pool.query<User & { password: string }>(
    'SELECT id, name, email, role, password FROM users WHERE email = $1',
    [input.email],
  );
  if (!account || !(await bcrypt.compare(input.password, account.password))) {
    throw new AppError(401, 'Invalid email or password');
  }

  const { id, name, email, role } = account;
  const expiresIn = /^\d+$/.test(env.JWT_EXPIRES_IN)
    ? Number(env.JWT_EXPIRES_IN)
    : env.JWT_EXPIRES_IN as SignOptions['expiresIn'];
  const token = jwt.sign({ id, role }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn });
  return { token, user: { id, name, email, role } };
}
