import { useMemo } from 'react';

import type { NotificationReadObservation } from '~/lib/notifications/notifications.types';
import { useNotificationReader } from '~/routes/pages/notifications/use-notification-reader';

interface UseNotificationReadObserverOptions {
  threshold?: number;
  rootMargin?: string;
  delayMs?: number;
  rootRef?: React.RefObject<Element | null>;
  rootEl?: Element | null;
}

interface UseNotificationReadObserverArgs {
  unreadIds?: string[];
  unreadObservations?: NotificationReadObservation[];
  onRead: (ids: string[], observations?: NotificationReadObservation[]) => void;
  options?: UseNotificationReadObserverOptions;
}

/** Legacy ID consumers and version-aware consumers share the same dwell lifecycle. */
export function useNotificationReadObserver({
  unreadIds = [],
  unreadObservations,
  onRead,
  options = {},
}: UseNotificationReadObserverArgs) {
  const observations = useMemo(
    () => unreadObservations ?? unreadIds.map((id) => ({ id, version: 1 })),
    [unreadObservations, unreadIds],
  );
  const observe = useNotificationReader<HTMLElement>(
    observations,
    async (observed) =>
      onRead(
        observed.map((item) => item.id),
        observed,
      ),
    options.rootRef?.current ?? options.rootEl ?? null,
    options,
  );
  return { observe };
}
