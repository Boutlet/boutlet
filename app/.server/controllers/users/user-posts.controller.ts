import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { themeCookie } from '~/.server/services/cookies/cookie.service';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { searchPostsList } from '~/.server/services/posts/posts-list.service';
import { findUserPostsDataByHandle } from '~/.server/services/users/user.service';
import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';

export const userPostsLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { handle: handleParam } = params;
  const handle = handleParam.replace('@', '');
  const [t, userId, authorData, { theme }] = await Promise.all([
    localize(request, 'channel'),
    userIdFromSession(request),
    findUserPostsDataByHandle(handle),
    themeCookie(request),
  ]);
  if (!authorData) {
    return redirect('/');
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
    t,
    handle,
    authorData,
    pinnedPosts,
    posts: searchPostsList({
      userId,
      authorId: authorData.id,
      theme,
      orderBy: OrderBy.DESC,
      limit: 40,
    }).then((data) => toSafeJson(data)),
  };
};
