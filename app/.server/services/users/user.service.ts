import { prisma } from '~/.server/db/prisma/prisma';
import type { UserPreview } from '~/common/types/data.types';

import { userIdFromSession } from '../cookies/user-session.service';

export const userPreviewSelect = {
  id: true,
  kind: true,
  email: true,
  displayName: true,
  handle: true,
  bio: true,
  currentAvatar: {
    select: {
      id: true,
      renderCache: true,
    },
  },
} as const;

export const getUserPreview = async (request: Request): Promise<UserPreview | null> => {
  const userId = await userIdFromSession(request);
  if (!userId) return null;
  const user = (await prisma.user.findUnique({
    where: {
      id: userId,
      isActive: true,
    },
    select: userPreviewSelect,
  })) as any as UserPreview | null;
  return user;
};
