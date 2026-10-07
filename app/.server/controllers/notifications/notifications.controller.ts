import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import { searchNotificationsList } from '~/.server/services/notifications/notifications-list.service';
import type { NotificationPage } from '~/lib/notifications/notifications.types';
import { toSafeJson } from '~/lib/utils';

export const NOTIFICATIONS_HEADERS = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
};

export const notificationsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'notificationsLoader' },
  async ({ context, request }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const [user, t] = await Promise.all([ctx.getUser(), ctx.localize('notifications')]);
    let initialPage: NotificationPage | null = null;
    if (user) {
      try {
        const page = await searchNotificationsList({ recipientId: user.id, limit: 20 });
        initialPage = toSafeJson(page) as unknown as NotificationPage;
      } catch (error) {
        void reportControllerError(error, {
          request,
          context,
          kind: 'loader',
          operation: 'notificationsLoader.list',
        });
      }
    }
    return data(
      {
        viewerId: user?.id ?? null,
        language: ctx.getLanguage(),
        t: t.notifications,
        initialPage,
      },
      { headers: NOTIFICATIONS_HEADERS },
    );
  },
);
