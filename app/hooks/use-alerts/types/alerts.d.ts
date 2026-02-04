import type { Notification } from '@prisma/client';

import type { ClientUser, ToJson } from '~/common/types';
import type { ClientComment, ClientSocial } from '~/hooks/use-feed/types/feed.types';

import type useAlerts from '../use-alerts';

export type AlertsType = ReturnType<typeof useAlerts>;

export type ClientNotification = ToJson<Notification> & {
  actor?: ClientUser;
  social?: ClientSocial;
  comment?: ClientComment;
};
