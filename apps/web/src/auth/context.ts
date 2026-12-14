import { createContext, useContext } from 'react';
import type { LoginInput, PublicUser, RegisterInput, Role } from '@nestville/shared';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  user: PublicUser | null;
  status: AuthStatus;
  login: (input: LoginInput) => Promise<PublicUser>;
  register: (input: RegisterInput) => Promise<PublicUser>;
  logout: () => Promise<void>;
  setUser: (u: PublicUser) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const dashboardPath = (role: Role) =>
  role === 'owner' ? '/owner' : role === 'admin' ? '/admin' : '/me';

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
