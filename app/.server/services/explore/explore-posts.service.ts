import { searchDiscoveryPosts } from '~/.server/services/discovery/discovery-posts.service';
import type { ExplorePostsRequest } from '~/lib/explore/explore.types';
import {
  EXPLORE_ISSUES_LIMIT,
  EXPLORE_RECRUITMENTS_LIMIT,
} from '~/lib/explore/explore-filters';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

import { toHomePostsPage } from '../posts/home-posts.dto';

/** SSR, retries and pagination share exactly the same discovery query. */
export async function loadExplorePosts({
  scope,
  request,
  cursor,
  signal,
}: {
  scope: HomePostsScope;
  request: ExplorePostsRequest;
  cursor?: string | null;
  signal: AbortSignal;
  now?: Date;
}): Promise<HomePostsPage> {
  signal.throwIfAborted();
  const issues = request.section === 'issues';
  const result = await searchDiscoveryPosts({
    surface: 'explore',
    sort: 'recommended',
    type: issues ? 'stories' : 'recruitment',
    topic: request.category,
    openOnly: !issues,
    userId: scope.viewerId ?? undefined,
    limit: issues ? EXPLORE_ISSUES_LIMIT : EXPLORE_RECRUITMENTS_LIMIT,
    cursor,
    signal,
  });
  signal.throwIfAborted();
  return toHomePostsPage(result);
}
