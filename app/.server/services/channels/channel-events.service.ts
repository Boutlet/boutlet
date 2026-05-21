import { userPreviewSelect } from '../users/user.service';
import { channelRequestPreviewSelect } from './channel-requests.service';
import { channelPreviewSelect } from './channels.service';

export const channelEventPreviewSelect = {
  id: true,
  channel: {
    select: channelPreviewSelect,
  },
  type: true,
  actorUser: {
    select: userPreviewSelect,
  },
  request: {
    select: channelRequestPreviewSelect,
  },
  createdAt: true,
  extra: true,
} as const;
