import { type InfiniteData, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

import { StreamTopic } from '~/common/stream-topics';
import { useSSE } from '~/hooks/use-sse';
import { refreshActivityFromNotification } from '~/lib/activity/activity-notification-refresh';
import { getListSession } from '~/lib/lists/list-session';
import { ACTIVITY_NOTIFICATION_KINDS } from '~/lib/notifications/notification-domain';
import { parseNotificationStream } from '~/lib/notifications/notification-stream';
import { fetchNotificationUnreadCount } from '~/lib/notifications/notifications.api';
import {
  type NotificationPage,
  notificationsKey,
  notificationUnreadCountKey,
} from '~/lib/notifications/notifications.types';
import {
  applyNotificationUpserts,
  notificationItems,
  notificationVersion,
} from '~/lib/notifications/notifications-cache';

/** One global connection also refreshes the native badge's authoritative count cache. */
export function useNotificationStream(viewerId: string | null) {
  const client = useQueryClient();
  const latestSnapshot = useRef({ viewerId: '', generation: -1, asOf: '' });
  const activityVersions = useRef(new Map<string, number>());
  const receive = useCallback(
    ({ data }: { data: unknown }) => {
      const session = getListSession(client);
      if (!viewerId || session.session?.viewerId !== viewerId) return;
      if (
        latestSnapshot.current.viewerId !== viewerId ||
        latestSnapshot.current.generation !== session.generation
      ) {
        activityVersions.current.clear();
        latestSnapshot.current = {
          viewerId,
          generation: session.generation,
          asOf: '',
        };
      }
      const update = parseNotificationStream(data, viewerId);
      if (!update || (!update.notifications.length && update.unreadCount === undefined))
        return;
      const key = notificationsKey(viewerId);
      const previous = client.getQueryData<InfiniteData<NotificationPage>>(key);
      const knownNotifications = new Map(
        notificationItems(previous?.pages ?? []).map((row) => [row.id, row]),
      );
      let activityChanged = false;
      for (const row of update.notifications) {
        if (!ACTIVITY_NOTIFICATION_KINDS.some((kind) => kind === row.kind)) continue;
        const known = knownNotifications.get(row.id);
        const previousVersion = Math.max(
          activityVersions.current.get(row.id) ?? 0,
          known ? notificationVersion(known) : 0,
        );
        const version = notificationVersion(row);
        if (version <= previousVersion) continue;
        activityChanged = true;
        activityVersions.current.delete(row.id);
        activityVersions.current.set(row.id, version);
      }
      // The list may not be loaded yet. Keep a bounded replay guard independently
      // so reconnecting SSE does not repeatedly revalidate the activity page.
      while (activityVersions.current.size > 512) {
        activityVersions.current.delete(activityVersions.current.keys().next().value!);
      }
      if (activityChanged) refreshActivityFromNotification(client, viewerId);
      const knownSnapshot = [
        latestSnapshot.current.asOf,
        previous?.pages[0]?.snapshotAsOf ?? '',
      ]
        .filter(Boolean)
        .sort()
        .at(-1);
      const countIsCurrent =
        !update.snapshotAsOf ||
        !knownSnapshot ||
        Date.parse(update.snapshotAsOf) >= Date.parse(knownSnapshot);
      if (countIsCurrent && update.snapshotAsOf)
        latestSnapshot.current.asOf = update.snapshotAsOf;
      // Prevent an in-flight older list response from overwriting the replacement.
      if (previous) void client.cancelQueries({ queryKey: key });
      client.setQueryData<InfiniteData<NotificationPage>>(key, (previous) =>
        applyNotificationUpserts(
          previous,
          update.notifications,
          countIsCurrent ? update.unreadCount : undefined,
          update.snapshotAsOf,
        ),
      );
      if (!previous) {
        const pending = client.getQueryCache().find({ queryKey: key })?.promise;
        if (pending)
          void pending.then(
            () => {
              const current = getListSession(client);
              if (
                current.session?.viewerId === viewerId &&
                current.generation === session.generation
              )
                void client.invalidateQueries({ queryKey: key });
            },
            () => {},
          );
      }
      if (countIsCurrent && update.unreadCount !== undefined) {
        void client.cancelQueries({
          queryKey: notificationUnreadCountKey(viewerId),
        });
        client.setQueryData(notificationUnreadCountKey(viewerId), update.unreadCount);
      } else if (update.unreadCount === undefined) {
        // Legacy payloads cannot tell whether an existing unread bundle grew.
        void client.invalidateQueries({ queryKey: key });
        void client.invalidateQueries({
          queryKey: notificationUnreadCountKey(viewerId),
        });
        void client
          .fetchQuery({
            queryKey: notificationUnreadCountKey(viewerId),
            queryFn: ({ signal }) => fetchNotificationUnreadCount(signal),
          })
          .catch(() => {});
      }
    },
    [client, viewerId],
  );
  useSSE(`/stream/sub?topics=${StreamTopic.NOTIFICATIONS}`, receive, !!viewerId);
}
