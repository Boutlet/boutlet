import { userPreviewSelect } from '../users/user.service';
import { channelPreviewSelect } from './channels.service';

export const channelRequestPreviewSelect = {
  id: true,
  channel: {
    select: channelPreviewSelect,
  },
  requester: {
    select: userPreviewSelect,
  },
  type: true,
  status: true,
  reviewedBy: {
    select: userPreviewSelect,
  },
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;
