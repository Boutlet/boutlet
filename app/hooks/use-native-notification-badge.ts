import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import { getListSession, LIST_SESSION_RESET_EVENT } from '~/lib/lists/list-session';
import {
  postNativeNotificationBadge,
  REQUEST_MOBILE_BAR_EVENT,
} from '~/lib/native/mobile-navigation';
import { notificationUnreadCountKey } from '~/lib/notifications/notifications.types';

/** Mirror the drawer's existing count query; this bridge never starts a request. */
export function useNativeNotificationBadge(
  viewerId: string | null,
  unreadCount: number | undefined,
) {
  const client = useQueryClient();
  const viewer = useRef(viewerId);
  useLayoutEffect(() => {
    viewer.current = viewerId;
  }, [viewerId]);
  const resetGeneration = useRef<number | null>(null);
  const currentCount = useCallback(() => {
    const session = getListSession(client);
    if (
      !viewer.current ||
      session.session?.viewerId !== viewer.current ||
      resetGeneration.current === session.generation
    )
      return 0;
    const count = client.getQueryData<number>(notificationUnreadCountKey(viewer.current));
    return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0
      ? count
      : 0;
  }, [client]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const resend = () => postNativeNotificationBadge(currentCount());
    const reset = () => {
      // Reset is dispatched before the query cache/session are cleared.
      resetGeneration.current = getListSession(client).generation;
      postNativeNotificationBadge(0);
    };
    window.addEventListener(REQUEST_MOBILE_BAR_EVENT, resend);
    window.addEventListener(LIST_SESSION_RESET_EVENT, reset);
    return () => {
      window.removeEventListener(REQUEST_MOBILE_BAR_EVENT, resend);
      window.removeEventListener(LIST_SESSION_RESET_EVENT, reset);
      postNativeNotificationBadge(0);
    };
  }, [client, currentCount]);

  useEffect(() => {
    postNativeNotificationBadge(currentCount());
  }, [currentCount, unreadCount, viewerId]);
}
