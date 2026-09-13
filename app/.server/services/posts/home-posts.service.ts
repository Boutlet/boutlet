import type { RequestContext } from '~/.server/lib/request-context';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { HOME_POSTS_QUERY } from '~/lib/posts/home-posts.types';

import { toHomePostsPage } from './home-posts.dto';
import { searchPostsList } from './posts-list.service';

export async function getHomePostsScope(ctx: RequestContext): Promise<HomePostsScope> {
  const user = await ctx.getUser();
  return {
    viewerId: user?.id ?? null,
    language: ctx.getLanguage(),
    theme: ctx.getTheme() ?? 'dark',
  };
}

export async function loadHomePostsPage({
  scope,
  cursor = null,
  signal,
}: {
  scope: HomePostsScope;
  cursor?: string | null;
  signal: AbortSignal;
}): Promise<HomePostsPage> {
  signal.throwIfAborted();
  const result = await searchPostsList({
    userId: scope.viewerId ?? undefined,
    theme: scope.theme,
    ...HOME_POSTS_QUERY,
    cursor,
  });
  // Prisma does not accept this AbortSignal. Discard late results rather than
  // pretending that aborting the HTTP request cancels the database statement.
  signal.throwIfAborted();
  return toHomePostsPage(result);
}
