import type { LightLevel, Settings } from '../types';

export const DAY = 86_400_000;

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export function startOfDay(d: Date | string | number): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
export function addDays(d: Date | string | number, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export function diffDays(a: Date | string | number, b: Date | string | number): number {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / DAY);
}
export function isoDate(d: Date | string | number = new Date()): string {
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${x.getFullYear()}-${m}-${day}`;
}
export function sameDay(a: Date | string, b: Date | string) {
  return isoDate(a) === isoDate(b);
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', o);
const fShort = fmt({ day: 'numeric', month: 'short' });
const fLong = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
const fWeekday = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const fTime = fmt({ hour: '2-digit', minute: '2-digit' });

export const shortDate = (d: Date | string) => fShort.format(new Date(d));
export const longDate = (d: Date | string) => fLong.format(new Date(d));
export const weekdayDate = (d: Date | string) => fWeekday.format(new Date(d));
export const timeOf = (d: Date | string) => fTime.format(new Date(d));

/** "Today", "Tomorrow", "in 3 days", "2 days ago"… */
export function relDay(d: Date | string, now = new Date()): string {
  const n = diffDays(d, now);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return `In ${n} days`;
  if (n < -1 && n > -7) return `${-n} days ago`;
  if (n >= 7 && n < 14) return 'Next week';
  return shortDate(d);
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function fmtTemp(c: number | null, s?: Settings | null): string {
  if (c == null) return 'Unknown';
  if (s?.units.temp === 'F') return `${Math.round(c * 1.8 + 32)} °F`;
  return `${c} °C`;
}
export function fmtTempRange(a: number | null, b: number | null, s?: Settings | null) {
  if (a == null || b == null) return null;
  if (s?.units.temp === 'F') return `${Math.round(a * 1.8 + 32)}–${Math.round(b * 1.8 + 32)} °F`;
  return `${a}–${b} °C`;
}
export function fmtLen(cm: number | null, s?: Settings | null): string {
  if (cm == null) return '—';
  if (s?.units.length === 'in') return `${Math.round((cm / 2.54) * 10) / 10} in`;
  return `${cm} cm`;
}
/** Converts user input (in display unit) back to centimetres. */
export function toCm(v: number, s?: Settings | null) {
  return s?.units.length === 'in' ? Math.round(v * 2.54 * 10) / 10 : v;
}
export function fromCm(cm: number | null, s?: Settings | null) {
  if (cm == null) return null;
  return s?.units.length === 'in' ? Math.round((cm / 2.54) * 10) / 10 : cm;
}

export const LIGHT_ORDER: LightLevel[] = ['low', 'medium', 'bright-indirect', 'bright-direct'];
export const LIGHT_LABEL: Record<LightLevel, string> = {
  low: 'Low light',
  medium: 'Medium light',
  'bright-indirect': 'Bright, indirect',
  'bright-direct': 'Direct sun',
};
export const lightRank = (l: LightLevel | null | undefined) => (l ? LIGHT_ORDER.indexOf(l) : -1);

export function plural(n: number, one: string, many = one + 's') {
  return `${n} ${n === 1 ? one : many}`;
}

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

/** "today", "yesterday", "12 days ago" */
export function ago(d: Date | string, now = new Date()) {
  const n = diffDays(now, d);
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  return `${n} days ago`;
}
