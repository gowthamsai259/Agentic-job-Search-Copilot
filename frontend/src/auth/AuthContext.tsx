import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import * as api from '../api';

interface AuthState {
  token: string | null;
  email: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthCtx = createContext<AuthState>(null as unknown as AuthState);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(
    localStorage.getItem('access_token'),
  );
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (token) {
      api
        .getMe()
        .then((u) => active && setEmail(u.email))
        .catch(() => {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          if (active) setToken(null);
        })
        .finally(() => active && setLoading(false));
    } else {
      setLoading(false);
    }
    return () => {
      active = false;
    };
  }, [token]);

  function persist(tokens: { access_token: string; refresh_token: string }) {
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('refresh_token', tokens.refresh_token);
    setToken(tokens.access_token);
  }

  const value = useMemo<AuthState>(
    () => ({
      token,
      email,
      loading,
      signIn: async (e, p) => persist(await api.login(e, p)),
      register: async (e, p) => persist(await api.signup(e, p)),
      signOut: async () => {
        await api.logout();
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        setToken(null);
        setEmail(null);
      },
    }),
    [token, email, loading],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  return useContext(AuthCtx);
}
