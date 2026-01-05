import { useEffect, useState } from 'react';

import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';

import type { ClientNotification } from './types/alerts';

export default function useAlerts() {
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const { notifications: initialNotifications } = useDefaultLoaderData();
  useEffect(() => {
    if (initialNotifications && initialNotifications instanceof Promise) {
      initialNotifications
        .then((data) => {
          if (data.items) {
            setNotifications(data.items as unknown as ClientNotification[]);
          }
        })
        .catch((error) => console.error(error));
    }
  }, [initialNotifications]);

  return {
    notifications,
  };
}
