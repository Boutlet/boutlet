import { InvalidException } from '~/.server/lib/exceptions';
import type { ExplorePostsRequest } from '~/lib/explore/explore.types';
import {
  EXPLORE_ISSUES_LIMIT,
  EXPLORE_RECRUITMENTS_LIMIT,
} from '~/lib/explore/explore-filters';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

import { toHomePostsPage } from '../posts/home-posts.dto';
import { searchPostsList } from '../posts/posts-list.service';
import { explorePostsWhere, isValidExplorePostsCursor } from './explore-posts-policy';

/** Shared by the initial Explore loader and its scoped retry/pagination endpoint. */
export async function loadExplorePosts({
  scope,
  request,
  cursor,
  signal,
  now = new Date(),
}: {
  scope: HomePostsScope;
  request: ExplorePostsRequest;
  cursor?: string | null;
  signal: AbortSignal;
  now?: Date;
}): Promise<HomePostsPage> {
  signal.throwIfAborted();
  if (!isValidExplorePostsCursor(cursor, request.section, now))
    throw new InvalidException('Invalid Explore posts cursor');
  const issues = request.section === 'issues';
  const result = await searchPostsList({
    userId: scope.viewerId ?? undefined,
    excludeBlockedUsers: true,
    orderBy: issues ? 'three-day-engagement-desc' : 'desc',
    limit: issues ? EXPLORE_ISSUES_LIMIT : EXPLORE_RECRUITMENTS_LIMIT,
    cursor,
    signal,
    additionalWhere: explorePostsWhere(request, scope.viewerId ?? undefined, now),
  });
  signal.throwIfAborted();
  const page = toHomePostsPage(result);
  return issues ? { ...page, nextCursor: null } : page;
}
