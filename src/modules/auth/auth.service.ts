import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { DatabaseError } from 'pg';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import type { LoginDto, LoginResult, SafeUser, SignupDto } from './auth.interface';
import { authRepository } from './auth.repository';

const SALT_ROUNDS = 10;

export const authService = {
  async signup(payload: SignupDto): Promise<SafeUser> {
    const existing = await authRepository.findByEmail(payload.email);
    if (existing) {
      throw new AppError(409, 'Email already registered');
    }

    const hashedPassword = await bcrypt.hash(payload.password, SALT_ROUNDS);
    try {
      return await authRepository.createUser({
        ...payload,
        password: hashedPassword,
      });
    } catch (err) {
      if (err instanceof DatabaseError && err.code === '23505') {
        throw new AppError(409, 'Email already registered');
      }
      throw err;
    }
  },

  async login(payload: LoginDto): Promise<LoginResult> {
    const account = await authRepository.findByEmail(payload.email);
    if (!account) {
      throw new AppError(401, 'Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(payload.password, account.password);
    if (!passwordMatches) {
      throw new AppError(401, 'Invalid email or password');
    }

    const expiresIn = env.JWT_EXPIRES_IN as SignOptions['expiresIn'];
    const token = jwt.sign(
      { id: account.id, role: account.role },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn },
    );

    return {
      token,
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        role: account.role,
      },
    };
  },
};
