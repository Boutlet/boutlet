import type { InfiniteData } from '@tanstack/react-query';

import type { SafeNotification } from '~/common/types/data.types';

import type {
  NotificationPage,
  NotificationReadObservation,
  NotificationReadSnapshot,
} from './notifications.types';

type VersionedNotification = {
  id: string;
  status: string;
  createdAt: string;
  bundleCount?: number;
  bundleVersion?: number;
  readVersion?: number;
  lastActivityAt?: string | null;
  lastBundledAt?: string | null;
};

export function notificationVersion(item: VersionedNotification) {
  return Math.max(1, item.bundleVersion ?? item.bundleCount ?? 1);
}

export function notificationReadVersion(item: VersionedNotification) {
  return item.readVersion ?? (item.status === 'READ' ? notificationVersion(item) : 0);
}

export function notificationActivityAt(item: VersionedNotification) {
  return item.lastActivityAt ?? item.lastBundledAt ?? item.createdAt;
}

export function notificationObservation(item: VersionedNotification) {
  return { id: item.id, version: notificationVersion(item) };
}

function mergeNotification(previous: SafeNotification, incoming: SafeNotification) {
  const previousVersion = notificationVersion(previous);
  const incomingVersion = notificationVersion(incoming);
  if (incomingVersion < previousVersion) return previous;
  if (
    incomingVersion === previousVersion &&
    new Date(notificationActivityAt(incoming)).getTime() <
      new Date(notificationActivityAt(previous)).getTime()
  )
    return previous;
  const readVersion = Math.max(
    notificationReadVersion(previous),
    notificationReadVersion(incoming),
  );
  const merged = { ...previous, ...incoming, readVersion };
  if (incoming.status === 'READ' || incoming.status === 'UNREAD')
    merged.status = readVersion >= incomingVersion ? 'READ' : 'UNREAD';
  return merged;
}

/** A moving bundle can appear in multiple pages; retain its latest generation once. */
export function notificationItems(pages: Pick<NotificationPage, 'items'>[]) {
  const byId = new Map<string, SafeNotification>();
  for (const item of pages.flatMap((page) => page.items)) {
    const previous = byId.get(item.id);
    byId.set(item.id, previous ? mergeNotification(previous, item) : item);
  }
  return [...byId.values()].sort(
    (a, b) =>
      new Date(notificationActivityAt(b)).getTime() -
        new Date(notificationActivityAt(a)).getTime() || a.id.localeCompare(b.id),
  );
}

/** SSE sends replacements, including the same ID after a previously read bundle grows. */
export function applyNotificationUpserts(
  data: InfiniteData<NotificationPage> | undefined,
  incoming: SafeNotification[],
  unreadCount?: number,
  snapshotAsOf?: string,
) {
  if (!data || !data.pages.length) return data;
  const items = notificationItems([...data.pages, { items: incoming }]);
  const incomingIds = new Set(incoming.map((item) => item.id));
  const moved = items.filter((item) => incomingIds.has(item.id));
  const byId = new Map(items.map((item) => [item.id, item]));
  const seen = new Set(incomingIds);
  const pages = data.pages.map((page, index) => ({
    ...page,
    items: [
      ...(index === 0 ? moved : []),
      ...page.items.flatMap((item) => {
        if (seen.has(item.id)) return [];
        seen.add(item.id);
        return [byId.get(item.id)!];
      }),
    ].sort(
      (a, b) =>
        new Date(notificationActivityAt(b)).getTime() -
          new Date(notificationActivityAt(a)).getTime() || a.id.localeCompare(b.id),
    ),
  }));
  const countIsCurrent =
    !snapshotAsOf ||
    !pages[0].snapshotAsOf ||
    Date.parse(snapshotAsOf) >= Date.parse(pages[0].snapshotAsOf);
  pages[0] = {
    ...pages[0],
    ...(countIsCurrent && snapshotAsOf && { snapshotAsOf }),
    realtimeRevision: (pages[0].realtimeRevision ?? 0) + 1,
    ...(countIsCurrent && unreadCount !== undefined && { unreadCount }),
  };
  return { ...data, pages };
}

export function applyNotificationReads(
  data: InfiniteData<NotificationPage> | undefined,
  snapshot: NotificationReadSnapshot,
  result?: {
    unreadCount?: number;
    expectedRevision?: number;
    snapshotAsOf?: string;
  },
) {
  if (!data) return data;
  const versions = new Map<string, number>(
    'observations' in snapshot
      ? snapshot.observations.map((item: NotificationReadObservation) => [
          item.id,
          item.version,
        ])
      : [],
  );
  const canonical = new Map(notificationItems(data.pages).map((item) => [item.id, item]));
  const changed = new Set<string>();
  const readAt = new Date().toISOString();
  const before = 'before' in snapshot ? Date.parse(snapshot.before) : undefined;
  const pages = data.pages.map((page) => ({
    ...page,
    items: page.items.map((original) => {
      const item = canonical.get(original.id)!;
      const version = notificationVersion(item);
      const observedVersion =
        before !== undefined
          ? Date.parse(notificationActivityAt(item)) < before
            ? version
            : undefined
          : versions.get(item.id);
      if (item.status !== 'UNREAD' || observedVersion === undefined) return item;
      const readVersion = Math.max(
        notificationReadVersion(item),
        Math.min(observedVersion, version),
      );
      const status = readVersion >= version ? ('READ' as const) : ('UNREAD' as const);
      if (status === 'READ') changed.add(item.id);
      return {
        ...item,
        status,
        readVersion,
        readAt: status === 'READ' ? readAt : null,
      };
    }),
  }));
  // A later SSE update must not be replaced by the count from an earlier read request.
  if (pages[0]) {
    const countIsCurrent =
      (result?.expectedRevision === undefined ||
        result.expectedRevision === (pages[0].realtimeRevision ?? 0)) &&
      (!result?.snapshotAsOf ||
        !pages[0].snapshotAsOf ||
        Date.parse(result.snapshotAsOf) >= Date.parse(pages[0].snapshotAsOf));
    pages[0] = {
      ...pages[0],
      ...(countIsCurrent &&
        result?.snapshotAsOf && { snapshotAsOf: result.snapshotAsOf }),
      unreadCount:
        countIsCurrent && result?.unreadCount !== undefined
          ? result.unreadCount
          : Math.max(0, (pages[0].unreadCount ?? 0) - changed.size),
    };
  }
  return { ...data, pages };
}
