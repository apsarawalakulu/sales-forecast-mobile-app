import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { apiLogin, apiLogout, apiMe, apiRegister } from '@/api/auth';
import { primeToken, setUnauthorizedHandler } from '@/api/client';
import type { AuthUser, LoginResponse } from '@/api/types';
import { defaultDeviceName } from '@/lib/device';
import {
  clearSessionStorage,
  getStoredToken,
  getStoredUser,
  setStoredToken,
  setStoredUser,
} from '@/lib/storage';

type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

type SignUpInput = {
  name: string;
  email: string;
  organization_name?: string;
  password: string;
  password_confirmation: string;
};

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  signIn: (email: string, password: string, deviceName?: string) => Promise<AuthUser>;
  signUp: (input: SignUpInput) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  clearSession: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }

  return context;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  const applySession = useCallback(async (response: LoginResponse) => {
    await Promise.all([setStoredToken(response.token), setStoredUser(response.user)]);
    primeToken(response.token);
    setUser(response.user);
    setStatus('signedIn');
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const [token, storedUser] = await Promise.all([getStoredToken(), getStoredUser()]);
      primeToken(token);

      if (!token) {
        if (!cancelled) {
          setStatus('signedOut');
        }
        return;
      }

      // Show the cached user immediately, then verify the token in the
      // background. A 401 is handled by the API client (clear + redirect).
      if (storedUser && !cancelled) {
        setUser(storedUser);
        setStatus('signedIn');
      }

      try {
        const me = await apiMe();

        if (cancelled) {
          return;
        }

        setUser(me);
        await setStoredUser(me);
        setStatus('signedIn');
      } catch {
        if (!cancelled) {
          setUser(null);
          setStatus('signedOut');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setStatus('signedOut');
      queryClient.clear();
      router.replace('/login');
    });

    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  const signIn = useCallback(
    async (email: string, password: string, deviceName?: string) => {
      const response = await apiLogin({
        email: email.trim(),
        password,
        device_name: deviceName ?? defaultDeviceName(),
      });

      await applySession(response);
      return response.user;
    },
    [applySession],
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      const response = await apiRegister({
        ...input,
        email: input.email.trim(),
        device_name: defaultDeviceName(),
      });

      await applySession(response);
      return response.user;
    },
    [applySession],
  );

  const clearSession = useCallback(async () => {
    await clearSessionStorage();
    primeToken(null);
    setUser(null);
    setStatus('signedOut');
    queryClient.clear();
    router.replace('/login');
  }, [queryClient]);

  const signOut = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      // The local session is cleared even when the network call fails.
    }

    await clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const me = await apiMe();
    setUser(me);
    await setStoredUser(me);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, signIn, signUp, signOut, clearSession, refreshUser }),
    [status, user, signIn, signUp, signOut, clearSession, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
