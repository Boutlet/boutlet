import type { SafeNotification } from '~/common/types/data.types';

import { notificationActivityAt } from './notifications-cache';

export type NotificationDateGroupKey = 'today' | 'yesterday' | 'earlier';
export type NotificationDateGroup = {
  key: NotificationDateGroupKey;
  items: SafeNotification[];
};

function calendarFormatter(timeZone: string) {
  const options: Intl.DateTimeFormatOptions = {
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    timeZone,
  };
  try {
    return new Intl.DateTimeFormat('en', options);
  } catch {
    return new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' });
  }
}

/** Compare local calendar dates, not elapsed hours across midnight or DST. */
function calendarDay(timestamp: number, formatter: Intl.DateTimeFormat) {
  if (!Number.isFinite(timestamp) || !Number.isFinite(new Date(timestamp).getTime()))
    return NaN;
  const parts = formatter.formatToParts(timestamp);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((value) => value.type === type)?.value);
  const day = new Date(0);
  day.setUTCFullYear(part('year'), part('month') - 1, part('day'));
  return day.getTime() / 86_400_000;
}

/** The caller supplies its deduplicated list; preserve each group's item order. */
export function groupNotificationsByDate(
  items: readonly SafeNotification[],
  now: number,
  timeZone = 'UTC',
): NotificationDateGroup[] {
  if (!items.length) return [];
  const formatter = calendarFormatter(timeZone);
  const today = calendarDay(now, formatter);
  const groups: NotificationDateGroup[] = [
    { key: 'today', items: [] },
    { key: 'yesterday', items: [] },
    { key: 'earlier', items: [] },
  ];
  for (const item of items) {
    const activityDay = calendarDay(Date.parse(notificationActivityAt(item)), formatter);
    const daysAgo = today - activityDay;
    groups[daysAgo === 0 ? 0 : daysAgo === 1 ? 1 : 2].items.push(item);
  }
  return groups.filter((group) => group.items.length > 0);
}
