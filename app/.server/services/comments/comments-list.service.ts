import { userPreviewSelect } from '../users/user.service';

export const commentPreviewSelect = {
  id: true,
  author: {
    select: userPreviewSelect,
  },
  content: true,
  contentI18n: true,
  status: true,
  reactionCount: true,
  replyCount: true,
  createdAt: true,
  updatedAt: true,
} as const;
