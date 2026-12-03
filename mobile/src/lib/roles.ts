import type { Role } from '@/api/types';

/** Where each role lands after signing in. */
export function homeRoute(role: Role | undefined | null): string {
  switch (role) {
    case 'officer':
      return '/plans';
    case 'company':
    case 'rep':
    default:
      return '/goals';
  }
}

export function canSeePlans(role: Role | undefined | null): boolean {
  return role === 'officer' || role === 'company';
}

export function canSeeSales(role: Role | undefined | null): boolean {
  return role === 'company' || role === 'rep';
}

export function canManageGoals(role: Role | undefined | null): boolean {
  return role === 'company';
}
