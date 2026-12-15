import { pool } from '../../config/db';
import type { SafeUser, SignupDto, UserRecord } from './auth.interface';

export const authRepository = {
  async findByEmail(email: string): Promise<UserRecord | null> {
    const result = await pool.query<UserRecord>(
      'SELECT id, name, email, password, role, created_at, updated_at FROM users WHERE email = $1',
      [email],
    );
    return result.rows[0] ?? null;
  },

  async createUser(input: SignupDto): Promise<SafeUser> {
    const result = await pool.query<SafeUser>(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at, updated_at`,
      [input.name, input.email, input.password, input.role],
    );
    return result.rows[0];
  },
};
