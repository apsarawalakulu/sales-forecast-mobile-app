export const DEMO_YEAR = 2027;

export const APP_NAME = 'SEDD Sales Forecast';

export type DemoAccount = {
  role: 'officer' | 'company' | 'rep';
  label: string;
  email: string;
  password: string;
};

/** Seeded by AdminUserSeeder; used by the __DEV__ Quick Demo Login card. */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'officer',
    label: 'Login as EDO Officer',
    email: 'officer@sedd.gov.lk',
    password: 'officer123',
  },
  {
    role: 'company',
    label: 'Login as Company',
    email: 'company@sedd.gov.lk',
    password: 'company123',
  },
  {
    role: 'rep',
    label: 'Login as Sales Rep',
    email: 'rep@sedd.gov.lk',
    password: 'rep123',
  },
];
