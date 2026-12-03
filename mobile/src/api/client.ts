import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { clearSessionStorage, getStoredToken } from '@/lib/storage';
import type { ApiFieldErrors } from '@/api/types';

const DEFAULT_PORT = 8000;
const API_PREFIX = '/api/v1';

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function devHostFromExpo(): string | null {
  const expoConfig = Constants.expoConfig as { hostUri?: string } | null;
  const expoGoConfig = (Constants as unknown as {
    expoGoConfig?: { debuggerHost?: string } | null;
  }).expoGoConfig;

  const hostUri = expoConfig?.hostUri ?? expoGoConfig?.debuggerHost ?? null;
  const host = hostUri?.split(':')[0]?.trim();

  if (!host || host === 'localhost' || host === '127.0.0.1') {
    return null;
  }

  return host;
}

/**
 * Resolution order:
 *  1. EXPO_PUBLIC_API_URL (explicit override, used for staging/production)
 *  2. Dev: the LAN host Expo Go is already talking to, port 8000
 *  3. Dev fallback: 10.0.2.2 for the Android emulator, localhost otherwise
 *
 * Step 2 is what makes a physical phone on the same Wi-Fi work out of the box
 * with `php artisan serve --host=0.0.0.0`.
 */
function deriveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (configured) {
    return trimTrailingSlash(configured);
  }

  if (__DEV__) {
    const lanHost = devHostFromExpo();

    if (lanHost) {
      return `http://${lanHost}:${DEFAULT_PORT}${API_PREFIX}`;
    }

    if (Platform.OS === 'android') {
      return `http://10.0.2.2:${DEFAULT_PORT}${API_PREFIX}`;
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
      return `${window.location.protocol}//${window.location.hostname}:${DEFAULT_PORT}${API_PREFIX}`;
    }

    return `http://localhost:${DEFAULT_PORT}${API_PREFIX}`;
  }

  return `https://api.sales-forecast.example${API_PREFIX}`;
}

export const API_BASE_URL = deriveApiBaseUrl();

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export function buildQuery(params?: QueryParams): string {
  if (!params) {
    return '';
  }

  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });

  const query = search.toString();
  return query ? `?${query}` : '';
}

export class ApiError extends Error {
  status: number;

  errors: ApiFieldErrors;

  payload: unknown;

  constructor(
    message: string,
    status = 0,
    errors: ApiFieldErrors = {},
    payload: unknown = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.payload = payload;
  }

  get firstFieldError(): string | null {
    const first = Object.values(this.errors)[0];
    return first && first.length > 0 ? first[0] : null;
  }
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let tokenCache: string | null | undefined;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

/** Keep the client's in-memory token in sync after login/logout. */
export function primeToken(token: string | null): void {
  tokenCache = token;
}

async function resolveToken(): Promise<string | null> {
  if (tokenCache === undefined) {
    tokenCache = await getStoredToken();
  }

  return tokenCache;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
};

function normalizeErrors(raw: unknown): ApiFieldErrors {
  if (!raw || typeof raw !== 'object') {
    return {};
  }

  const out: ApiFieldErrors = {};

  Object.entries(raw as Record<string, unknown>).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      out[key] = value.map(String);
    } else if (value !== null && value !== undefined) {
      out[key] = [String(value)];
    }
  });

  return out;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  const token = auth ? await resolveToken() : null;
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      `Cannot reach the API at ${API_BASE_URL}. Check that the Laravel server is running and that the phone is on the same network.`,
      0,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let payload: unknown = null;

  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const record = (payload ?? {}) as {
      message?: string;
      errors?: unknown;
    };
    const errors = normalizeErrors(record.errors);
    let message = record.message || `Request failed (HTTP ${response.status}).`;

    if (response.status === 401 && auth && token) {
      tokenCache = null;
      await clearSessionStorage();
      message = 'Your session expired. Please sign in again.';
      unauthorizedHandler?.();
    }

    if (!record.message && errors) {
      const first = normalizeErrors(record.errors);
      const firstValue = Object.values(first)[0]?.[0];
      if (firstValue) {
        message = firstValue;
      }
    }

    throw new ApiError(message, response.status, errors, payload);
  }

  return payload as T;
}
