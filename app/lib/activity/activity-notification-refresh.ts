import type { QueryClient } from '@tanstack/react-query';

import { getListSession } from '~/lib/lists/list-session';

import { forceActivityReload } from './activity-cache';

export const ACTIVITY_NOTIFICATION_REFRESH = 'boutlet:activity-notification-refresh';

/** Session guards run before invalidation and again in the mounted route. This
 * refreshes private data without replacing the visible activity tab with a skeleton. */
export function refreshActivityFromNotification(client: QueryClient, viewerId: string) {
  const current = getListSession(client);
  if (current.session?.viewerId !== viewerId) return;
  forceActivityReload(client);
  if (typeof window !== 'undefined')
    window.dispatchEvent(
      new CustomEvent(ACTIVITY_NOTIFICATION_REFRESH, {
        detail: { viewerId, generation: current.generation },
      }),
    );
}
