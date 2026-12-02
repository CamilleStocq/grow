import { db } from '../db/db';
import type { Reminder } from '../types';
import { DAY } from '../lib/format';
import { asset } from '../lib/asset';

/* ------------------------------------------------------------------
 * Reminders
 * Fired while the app is open (or installed and running in a tab):
 * a system notification when permission is granted, plus an in-app
 * toast. True background push would need a push server — see README.
 * ------------------------------------------------------------------ */

export function occurrenceAt(r: Reminder, k: number): Date {
  const [h, m] = r.time.split(':').map(Number);
  const start = new Date(`${r.startDate}T00:00:00`);
  start.setHours(h || 0, m || 0, 0, 0);
  return new Date(start.getTime() + k * r.everyDays * DAY);
}

export function nextOccurrence(r: Reminder, now = new Date()): Date {
  const first = occurrenceAt(r, 0);
  if (first >= now) return first;
  const k = Math.ceil((now.getTime() - first.getTime()) / (r.everyDays * DAY));
  // DST shifts can move the time by an hour: recompute on the calendar
  return occurrenceAt(r, k);
}

export function lastOccurrence(r: Reminder, now = new Date()): Date | null {
  const first = occurrenceAt(r, 0);
  if (first > now) return null;
  const k = Math.floor((now.getTime() - first.getTime()) / (r.everyDays * DAY));
  return occurrenceAt(r, k);
}

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function systemNotify(title: string, body: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return false;
  try {
    new Notification(title, { body, icon: asset('favicon.svg'), tag: title + body });
    return true;
  } catch {
    return false;
  }
}

/** Returns reminders that are due now and marks them as fired. */
export async function collectDueReminders(now = new Date()) {
  const reminders = await db.reminders.toArray();
  const due: Reminder[] = [];
  for (const r of reminders) {
    if (!r.enabled) continue;
    const occ = lastOccurrence(r, now);
    if (!occ) continue;
    const firedAfter = new Date(r.lastFiredAt ?? r.createdAt);
    if (occ > firedAfter && now.getTime() - occ.getTime() < 12 * 3_600_000) {
      due.push(r);
      await db.reminders.update(r.id, { lastFiredAt: now.toISOString() });
    }
  }
  return due;
}
