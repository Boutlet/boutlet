import {
  type InfiniteData,
  type QueryClient,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';

import { getListSession, LIST_SESSION_RESET_EVENT } from '~/lib/lists/list-session';

import { fetchNotificationUnreadCount } from './notifications.api';
import {
  type NotificationPage,
  notificationsKey,
  notificationUnreadCountKey,
} from './notifications.types';

function currentSession(
  client: QueryClient,
  viewerId: string | null,
  generation?: number,
) {
  const current = getListSession(client);
  return (
    !!viewerId &&
    current.session?.viewerId === viewerId &&
    (generation === undefined || current.generation === generation)
  );
}

/** The owner, native refresh, and disabled menu observers use one authoritative query. */
export function notificationUnreadCountOptions(client: QueryClient, viewerId: string) {
  const listKey = notificationsKey(viewerId);
  return {
    queryKey: notificationUnreadCountKey(viewerId),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      signal.throwIfAborted();
      const generation = getListSession(client).generation;
      if (!currentSession(client, viewerId, generation))
        throw new DOMException('Notification session changed', 'AbortError');
      const count = await fetchNotificationUnreadCount(
        AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      );
      signal.throwIfAborted();
      if (!currentSession(client, viewerId, generation))
        throw new DOMException('Notification session changed', 'AbortError');
      return count;
    },
    // Only fill an empty count query. Existing SSE/read counts always take precedence.
    initialData: () => {
      if (!currentSession(client, viewerId)) return undefined;
      const count =
        client.getQueryData<InfiniteData<NotificationPage>>(listKey)?.pages[0]
          ?.unreadCount;
      return Number.isInteger(count) && count >= 0 ? count : undefined;
    },
    initialDataUpdatedAt: () => client.getQueryState(listKey)?.dataUpdatedAt,
    staleTime: 15_000,
    retry: false,
  };
}

/** Force freshness while sharing an already running owner or legacy fallback request. */
export async function refreshNotificationUnreadCount(
  client: QueryClient,
  viewerId: string,
  signal: AbortSignal,
): Promise<void> {
  if (signal.aborted || !currentSession(client, viewerId)) return;
  const generation = getListSession(client).generation;
  const queryKey = notificationUnreadCountKey(viewerId);
  const fetching = client.fetchQuery({
    ...notificationUnreadCountOptions(client, viewerId),
    staleTime: 0,
  });
  const pending = client.getQueryCache().find({ queryKey, exact: true })?.promise;
  const abort = () => {
    // An older native refresh must not cancel a replacement request after an SSE write.
    if (
      currentSession(client, viewerId, generation) &&
      client.getQueryCache().find({ queryKey, exact: true })?.promise === pending
    )
      void client.cancelQueries({ queryKey, exact: true });
  };
  signal.addEventListener('abort', abort, { once: true });
  try {
    if (signal.aborted) abort();
    await fetching;
  } finally {
    signal.removeEventListener('abort', abort);
  }
}

/** Menus only observe by default; the app shell enables the single query owner. */
export function useNotificationUnreadCount(
  viewerId: string | null,
  { enabled = false }: { enabled?: boolean } = {},
) {
  const client = useQueryClient();
  const notifySession = useRef<(() => void) | null>(null);
  const subscribe = useCallback(
    (onChange: () => void) => {
      notifySession.current = onChange;
      // Query cache events can occur while another observer is rendering.
      const changed = () => queueMicrotask(onChange);
      const unsubscribe = client.getQueryCache().subscribe(changed);
      // Root initializes its list session in a parent effect, after child subscriptions.
      if (viewerId) changed();
      if (typeof window !== 'undefined')
        window.addEventListener(LIST_SESSION_RESET_EVENT, changed);
      return () => {
        if (notifySession.current === onChange) notifySession.current = null;
        unsubscribe();
        if (typeof window !== 'undefined')
          window.removeEventListener(LIST_SESSION_RESET_EVENT, changed);
      };
    },
    [client, viewerId],
  );
  // Revalidated root data may restore the same viewer without emitting a query event.
  useEffect(() => {
    queueMicrotask(() => notifySession.current?.());
  });
  const generation = useSyncExternalStore(
    subscribe,
    () => (currentSession(client, viewerId) ? getListSession(client).generation : null),
    () => null,
  );
  const query = useQuery({
    ...notificationUnreadCountOptions(client, viewerId ?? ''),
    enabled: enabled && generation !== null,
  });
  return { ...query, data: generation === null ? undefined : query.data };
}
