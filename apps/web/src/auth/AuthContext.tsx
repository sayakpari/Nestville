import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AuthResponse, PublicUser } from '@nestville/shared';
import { api, refreshSession, setAccessToken, setOnAuthLost } from '../lib/api';
import { AuthContext, type AuthContextValue, type AuthStatus } from './context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<PublicUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const qc = useQueryClient();

  const accept = useCallback((data: AuthResponse) => {
    setAccessToken(data.accessToken);
    setUserState(data.user);
    setStatus('authenticated');
    return data.user;
  }, []);

  // Restore the session from the httpOnly refresh cookie on first load.
  useEffect(() => {
    let alive = true;
    void refreshSession().then((data) => {
      if (!alive) return;
      if (data) accept(data);
      else setStatus('anonymous');
    });
    setOnAuthLost(() => {
      setAccessToken(null);
      setUserState(null);
      setStatus('anonymous');
    });
    return () => {
      alive = false;
      setOnAuthLost(null);
    };
  }, [accept]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login: async (input) =>
        accept(await api<AuthResponse>('/auth/login', { method: 'POST', body: input })),
      register: async (input) =>
        accept(await api<AuthResponse>('/auth/register', { method: 'POST', body: input })),
      logout: async () => {
        try {
          await api('/auth/logout', { method: 'POST' });
        } finally {
          setAccessToken(null);
          setUserState(null);
          setStatus('anonymous');
          qc.clear();
        }
      },
      setUser: (u) => setUserState(u),
    }),
    [user, status, accept, qc],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
