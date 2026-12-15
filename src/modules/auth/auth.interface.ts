export type UserRole = 'attendee' | 'organizer';

export interface AuthPayload {
  id: number;
  role: UserRole;
}

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export type SafeUser = Omit<UserRecord, 'password'>;
export type LoginUser = Pick<UserRecord, 'id' | 'name' | 'email' | 'role'>;

export interface SignupDto {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface LoginResult {
  token: string;
  user: LoginUser;
}
