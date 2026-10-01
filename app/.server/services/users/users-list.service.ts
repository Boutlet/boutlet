import { prisma } from '~/.server/db/prisma/prisma';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';

import { userPreviewSelect } from './user.service';

interface FindUsersArgs {
  ids?: string[];
  handles?: string[];
  handle?: string;
  name?: string;
  orderBy?: 'asc' | 'desc';
  offset?: number;
  limit?: number;
  isActive?: boolean;
}

export const findUsers = async ({
  ids,
  handles,
  handle,
  name,
  orderBy = 'desc',
  offset = 0,
  limit = 20,
  isActive = true,
}: FindUsersArgs) => {
  const users = await prisma.user.findMany({
    where: {
      ...(ids && { id: { in: ids } }),
      ...(handles && { handle: { in: handles } }),
      ...(handle && { handle: { contains: handle } }),
      ...(name && { name: { contains: name } }),
      ...(isActive !== undefined && { isActive }),
    },
    select: userPreviewSelect,
    orderBy: {
      createdAt: orderBy,
    },
    skip: offset,
    take: limit + 1,
  });
  const hasMore = users.length > limit;
  if (hasMore) {
    users.pop();
  }
  return sanitizeNsfwPayload({ items: users, offset: hasMore ? offset + limit : null });
};
