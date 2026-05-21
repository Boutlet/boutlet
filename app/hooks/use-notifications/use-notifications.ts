import { useEffect, useState } from 'react';

import type { SafeNotification } from '~/common/types/data.types';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useNotificationStore } from '~/stores/use-notification-store';

export default function useNotifications() {
  const [isLoading, setIsLoading] = useState(true);
  const store = useNotificationStore();

  const {
    notifications: initialNotifications,
    unreadNotificationsCount: initialUnreadNotificationsCount,
  } = useDefaultLoaderData();
  useEffect(() => {
    if (initialNotifications && initialNotifications instanceof Promise) {
      initialNotifications
        .then((data) => {
          if (Array.isArray(data?.items)) {
            store.setNotifications(data.items as unknown as SafeNotification[]);
            store.setCursor(data.cursor ?? null);
          }
        })
        .catch((error) => console.error(error))
        .finally(() => {
          setIsLoading(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialNotifications]);
  useEffect(() => {
    if (
      initialUnreadNotificationsCount &&
      initialUnreadNotificationsCount instanceof Promise
    ) {
      initialUnreadNotificationsCount
        .then((data) => {
          if (typeof data === 'number') {
            store.setUnreadNotificationsCount(data);
          }
        })
        .catch((error) => console.error(error));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUnreadNotificationsCount]);

  return {
    isLoading,
    store,
  };
}
