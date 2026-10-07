import { type InfiniteData, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

import { StreamTopic } from '~/common/stream-topics';
import { useSSE } from '~/hooks/use-sse';
import { getListSession } from '~/lib/lists/list-session';
import { parseNotificationStream } from '~/lib/notifications/notification-stream';
import { fetchNotificationUnreadCount } from '~/lib/notifications/notifications.api';
import {
  type NotificationPage,
  notificationsKey,
  notificationUnreadCountKey,
} from '~/lib/notifications/notifications.types';
import { applyNotificationUpserts } from '~/lib/notifications/notifications-cache';

/** One global connection also refreshes the native badge's authoritative count cache. */
export function useNotificationStream(viewerId: string | null) {
  const client = useQueryClient();
  const latestSnapshot = useRef({ viewerId: '', generation: -1, asOf: '' });
  const receive = useCallback(
    ({ data }: { data: unknown }) => {
      const session = getListSession(client);
      if (!viewerId || session.session?.viewerId !== viewerId) return;
      if (
        latestSnapshot.current.viewerId !== viewerId ||
        latestSnapshot.current.generation !== session.generation
      )
        latestSnapshot.current = {
          viewerId,
          generation: session.generation,
          asOf: '',
        };
      const update = parseNotificationStream(data, viewerId);
      if (!update || (!update.notifications.length && update.unreadCount === undefined))
        return;
      const key = notificationsKey(viewerId);
      const previous = client.getQueryData<InfiniteData<NotificationPage>>(key);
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
