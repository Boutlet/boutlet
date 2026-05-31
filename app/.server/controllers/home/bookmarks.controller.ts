import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import { type BookmarksLoader, bookmarksLoaderSchema } from '~/.server/schemas/posts';
import { themeCookie } from '~/.server/services/cookies/cookie.service';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { searchPostsList } from '~/.server/services/posts/posts-list.service';
import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';

export const bookmarksPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'bookmarks');
  const [userId, { theme }] = await Promise.all([
    userIdFromSession(request),
    themeCookie(request),
  ]);
  const { keyword } = validateSearchParams<BookmarksLoader>(
    request,
    bookmarksLoaderSchema,
  );
  const bookmarkPosts = userId
    ? searchPostsList({
        userId,
        theme,
        keyword,
        onlyBookmarked: true,
        orderBy: OrderBy.LATEST_BOOKMARK,
        limit: 40,
      }).then((data) => toSafeJson(data))
    : null;
  return { t, bookmarkPosts };
};
