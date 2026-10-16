import { CURATED_CHANNELS } from '~/lib/channels/curated-channels';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

import { searchDiscoveryPosts } from '../discovery/discovery-posts.service';
import { toHomePostsPage } from '../posts/home-posts.dto';

/** Cache ranking candidates globally; hydrate only currently visible authors and posts. */
export async function loadExploreAuthors({
  scope,
  signal,
}: {
  scope: HomePostsScope;
  signal: AbortSignal;
}): Promise<HomePostsPage> {
  const common = {
    surface: 'sidebar' as const,
    userId: scope.viewerId ?? undefined,
    channelSlugs: CURATED_CHANNELS.map(({ slug }) => slug),
    summary: true,
    requireVisibleAuthor: true,
    signal,
  };
  const ranked = toHomePostsPage(
    await searchDiscoveryPosts({
      ...common,
      sort: 'recommended',
      distinctAuthors: true,
      requireReaction: true,
      excludeAuthorIds: scope.viewerId ? [scope.viewerId] : undefined,
      limit: 3,
    }),
  );
  const authorIds = [
    ...new Set(ranked.items.flatMap((post) => (post.authorId ? [post.authorId] : []))),
  ];
  const pages = await Promise.all(
    authorIds.map(async (authorId) => {
      signal.throwIfAborted();
      return toHomePostsPage(
        await searchDiscoveryPosts({
          ...common,
          channelSlugs: undefined,
          authorId,
          sort: 'latest',
          limit: 1,
        }),
      );
    }),
  );
  signal.throwIfAborted();
  const resources: HomePostsPage['resources'] = {
    filesById: {},
    linkPreviewsById: {},
    codeHtmlsByPostId: {},
    paywallsByPostId: {},
    lockedPaywallsByPostId: {},
  };
  for (const page of pages) {
    for (const key of Object.keys(resources) as Array<keyof typeof resources>)
      Object.assign(resources[key], page.resources[key]);
  }
  return {
    items: pages.flatMap((page) => page.items),
    resources,
    nextCursor: null,
    fetchedAt: Date.now(),
  };
}
