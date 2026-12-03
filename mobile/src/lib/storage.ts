import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthUser } from '@/api/types';

const TOKEN_KEY = 'sedd.auth.token';
const USER_KEY = 'sedd.auth.user';
const isWeb = Platform.OS === 'web';

function webStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.localStorage;
}

async function getItem(key: string): Promise<string | null> {
  try {
    if (isWeb) {
      return webStorage()?.getItem(key) ?? null;
    }

    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    webStorage()?.setItem(key, value);
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

async function removeItem(key: string): Promise<void> {
  if (isWeb) {
    webStorage()?.removeItem(key);
    return;
  }

  await SecureStore.deleteItemAsync(key);
}

export function getStoredToken(): Promise<string | null> {
  return getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): Promise<void> {
  return token ? setItem(TOKEN_KEY, token) : removeItem(TOKEN_KEY);
}

export async function getStoredUser(): Promise<AuthUser | null> {
  const raw = await getItem(USER_KEY);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function setStoredUser(user: AuthUser | null): Promise<void> {
  return user ? setItem(USER_KEY, JSON.stringify(user)) : removeItem(USER_KEY);
}

export async function clearSessionStorage(): Promise<void> {
  await Promise.all([removeItem(TOKEN_KEY), removeItem(USER_KEY)]);
}
