const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function toInteger(value: string | number | null | undefined, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value) : fallback;
  }

  if (typeof value === 'string') {
    const parsed = Number(value.replace(/,/g, '').trim());
    return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
  }

  return fallback;
}

export function groupThousands(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  const sign = rounded < 0 ? '-' : '';
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** "LKR 360,000" - integer LKR everywhere, matching SEDD's forms. */
export function formatLKR(value: number | null | undefined): string {
  return `LKR ${groupThousands(value ?? 0)}`;
}

export function formatNumber(value: number | null | undefined): string {
  return groupThousands(value ?? 0);
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return `${Math.round(value)}%`;
}

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? `Month ${month}`;
}

/** Whole-number split whose parts always add up to the total. */
export function evenSplit(total: number, parts: number): number[] {
  if (parts <= 0) {
    return [];
  }

  const whole = Math.round(total);
  const base = Math.trunc(whole / parts);
  const extra = Math.abs(whole % parts);
  const sign = whole < 0 ? -1 : 1;
  const out: number[] = [];

  for (let index = 0; index < parts; index += 1) {
    out.push(sign * (Math.abs(base) + (index < extra ? 1 : 0)));
  }

  return out;
}

export function clampPercent(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, value));
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const normalized = value.includes(' ') ? value.replace(' ', 'T') : value;
  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatDate(value: string | null | undefined): string {
  const date = parseDate(value);

  if (!date) {
    return '—';
  }

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parseDate(value);

  if (!date) {
    return '—';
  }

  return `${formatDate(value)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Value for the sale date field: local "YYYY-MM-DD HH:mm". */
export function nowInput(): string {
  const now = new Date();
  return `${todayIso()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function isDateLike(value: string): boolean {
  return parseDate(value) !== null;
}

export function addMonthsIso(value: string, delta: number): string {
  const date = parseDate(value) ?? new Date();
  const day = date.getDate();
  const shifted = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  const lastDay = new Date(shifted.getFullYear(), shifted.getMonth() + 1, 0).getDate();
  shifted.setDate(Math.min(day, lastDay));

  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}

export function isPositiveInteger(value: string): boolean {
  return /^\d+$/.test(value.trim()) && Number(value) > 0;
}

export function numericPatchValue(value: string): number {
  return toInteger(value);
}
