import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {verifyUser, verifyPassword, logoutUser} from 'srm-academia-api';

type AuthContextValue = {
  isAuthenticated: boolean;
  cookies: string | null;
  login: (username: string, password: string) => Promise<{ok: boolean; message?: string}>;
  logout: () => Promise<void>;
  isLoading: boolean;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const COOKIE_KEY = 'academia.cookies';

export function AuthProvider({children}: {children: React.ReactNode}): React.JSX.Element {
  const [cookies, setCookies] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(COOKIE_KEY);
        if (stored) {
          setCookies(stored);
        }
      } catch {}
    })();
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    setIsLoading(true);
    try {
      const userRes = await verifyUser(username.trim());
      if (userRes.error || !userRes.data?.identifier || !userRes.data?.digest) {
        return {ok: false, message: userRes.errorReason ? String(userRes.errorReason) : userRes.data?.message ?? 'Verification failed'};
      }
      const {identifier, digest} = userRes.data;
      const passRes = await verifyPassword({identifier, digest, password});
      if (passRes.error || !passRes.isAuthenticated || !passRes.data?.cookies) {
        return {ok: false, message: passRes.errorReason ? String(passRes.errorReason) : passRes.data?.message ?? 'Authentication failed'};
      }
      const cookie = passRes.data.cookies;
      setCookies(cookie);
      await AsyncStorage.setItem(COOKIE_KEY, cookie);
      return {ok: true};
    } catch (e) {
      return {ok: false, message: e instanceof Error ? e.message : 'Login failed'};
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      if (cookies) {
        try { await logoutUser(cookies); } catch {}
      }
    } finally {
      setCookies(null);
      await AsyncStorage.removeItem(COOKIE_KEY);
    }
  }, [cookies]);

  const value = useMemo<AuthContextValue>(() => ({
    isAuthenticated: Boolean(cookies),
    cookies,
    login,
    logout,
    isLoading,
  }), [cookies, login, logout, isLoading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}


