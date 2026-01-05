import { useEffect, useState } from 'react';

import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';

import type { ClientNotification } from './types/alerts';

export default function useAlerts() {
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);
  const {
    notifications: initialNotifications,
    unreadNotificationsCount: initialUnreadNotificationsCount,
  } = useDefaultLoaderData();
  useEffect(() => {
    if (initialNotifications && initialNotifications instanceof Promise) {
      initialNotifications
        .then((data) => {
          if (Array.isArray(data?.items)) {
            setNotifications(data.items as unknown as ClientNotification[]);
          }
        })
        .catch((error) => console.error(error));
    }
  }, [initialNotifications]);
  useEffect(() => {
    if (
      initialUnreadNotificationsCount &&
      initialUnreadNotificationsCount instanceof Promise
    ) {
      initialUnreadNotificationsCount
        .then((data) => {
          if (typeof data === 'number') {
            setUnreadNotificationsCount(data);
          }
        })
        .catch((error) => console.error(error));
    }
  }, [initialUnreadNotificationsCount]);

  return {
    notifications,
    unreadNotificationsCount,
  };
}
