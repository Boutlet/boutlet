import type { LoaderFunctionArgs } from 'react-router';

import { NotFoundException } from '~/.server/lib/exceptions';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import { type UserPostsData, userPostsDataSchema } from '~/.server/schemas/users';
import { themeCookie } from '~/.server/services/cookies/cookie.service';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { searchPostsList } from '~/.server/services/posts/posts-list.service';
import { findUserPostsDataByHandle } from '~/.server/services/users/user.service';
import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';

export const userPostsData = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { handle } = validateSearchParams<UserPostsData>(request, userPostsDataSchema);
    const normalizedHandle = handle.replace('@', '');
    const [userId, authorData, { theme }] = await Promise.all([
      userIdFromSession(request),
      findUserPostsDataByHandle(normalizedHandle),
      themeCookie(request),
    ]);
    if (!authorData) {
      throw new NotFoundException('User not found');
    }

    const pinnedPosts = await searchPostsList({
      userId,
      authorId: authorData.id,
      theme,
      onlyPinned: true,
      pinScope: 'user',
      orderBy: OrderBy.DESC,
      limit: 5,
    }).then((data) => toSafeJson(data));

    return {
      authorData: toSafeJson(authorData),
      pinnedPosts,
    };
  } catch (error) {
    return handleServerError(error);
  }
};
