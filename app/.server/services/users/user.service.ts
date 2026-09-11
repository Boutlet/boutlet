import { PostStatus, PostVisibility } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import type {
  AuthorPreview,
  UserPreview,
  UserSessionData,
} from '~/common/types/data.types';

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

export const getUserSessionData = async (
  request: Request,
): Promise<UserSessionData | null> => {
  const userId = await userIdFromSession(request);
  if (!userId) return null;
  return getUserSessionDataById(userId);
};

// RequestContext shares the surrounding session/user lookup across route handlers.
export const getUserSessionDataById = async (
  userId: string,
): Promise<UserSessionData | null> => {
  const user = (await prisma.user.findUnique({
    where: {
      id: userId,
      isActive: true,
    },
    select: {
      id: true,
      kind: true,
      role: true,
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
    },
  })) as any as UserSessionData | null;
  return user;
};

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

export const findUserPostsDataByHandle = async (
  handle: string,
): Promise<AuthorPreview | null> => {
  const authorData = await prisma.user.findUnique({
    where: {
      handle,
      isActive: true,
    },
    select: {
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
      _count: {
        select: {
          authoredPosts: {
            where: {
              status: PostStatus.PUBLISHED,
              visibility: {
                in: [PostVisibility.PUBLIC, PostVisibility.UNLISTED],
              },
            },
          },
        },
      },
    },
  });
  return {
    ...authorData,
    postCount: authorData?._count?.authoredPosts || 0,
    _count: undefined,
  } as unknown as AuthorPreview;
};
