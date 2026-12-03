import { apiRequest } from '@/api/client';
import type { AuthUser, Device, LoginInput, LoginResponse, RegisterInput } from '@/api/types';

export function apiLogin(input: LoginInput): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: input,
    auth: false,
  });
}

export function apiRegister(input: RegisterInput): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/register', {
    method: 'POST',
    body: input,
    auth: false,
  });
}

export async function apiMe(): Promise<AuthUser> {
  const response = await apiRequest<{ data: AuthUser }>('/auth/me');
  return response.data;
}

export function apiLogout(): Promise<void> {
  return apiRequest<void>('/auth/logout', { method: 'POST' });
}

export async function apiDevices(): Promise<Device[]> {
  const response = await apiRequest<{ data: Device[] }>('/devices');
  return response.data;
}

export function apiRevokeDevice(tokenId: number): Promise<void> {
  return apiRequest<void>(`/devices/${tokenId}`, { method: 'DELETE' });
}
