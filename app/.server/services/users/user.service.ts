import { PostStatus, PostVisibility } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';
import type { UserPreview, UserSessionData } from '~/common/types/data.types';
import type { PublicUserProfile } from '~/lib/users/user-profile.types';

import { userIdFromSession } from '../cookies/user-session.service';

/** Public user previews never include private account fields. */
export const userPreviewSelect = {
  id: true,
  kind: true,
  displayName: true,
  handle: true,
  bio: true,
  currentAvatar: {
    select: {
      fileId: true,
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
      deletedAt: null,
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
          fileId: true,
          id: true,
          renderCache: true,
        },
      },
    },
  })) as any as UserSessionData | null;
  return sanitizeNsfwPayload(user);
};

export const getUserPreview = async (request: Request): Promise<UserPreview | null> => {
  const userId = await userIdFromSession(request);
  if (!userId) return null;
  const user = (await prisma.user.findUnique({
    where: {
      id: userId,
      isActive: true,
      deletedAt: null,
    },
    select: userPreviewSelect,
  })) as any as UserPreview | null;
  return sanitizeNsfwPayload(user);
};

export const findUserPostsDataByHandle = async (
  handle: string,
): Promise<PublicUserProfile | null> => {
  const authorData = await prisma.user.findUnique({
    where: {
      handle,
      isActive: true,
      deletedAt: null,
    },
    select: {
      id: true,
      kind: true,
      displayName: true,
      handle: true,
      bio: true,
      currentAvatar: {
        select: {
          fileId: true,
          id: true,
          renderCache: true,
        },
      },
      _count: {
        select: {
          authoredPosts: {
            where: {
              status: PostStatus.PUBLISHED,
              deletedAt: null,
              visibility: {
                in: [PostVisibility.PUBLIC],
              },
            },
          },
        },
      },
    },
  });
  if (!authorData) return null;
  const { _count, ...profile } = authorData;
  return sanitizeNsfwPayload({
    ...profile,
    postCount: _count.authoredPosts,
  } as unknown as PublicUserProfile);
};
