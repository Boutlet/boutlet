import { PostStatus } from '@prisma/client';

import { HttpException } from '~/.server/lib/exceptions';
import type { RequestContext } from '~/.server/lib/request-context';
import type {
  HomePostsFilesResponse,
  HomePostsPage,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';
import { HOME_POSTS_PAGE_SIZE } from '~/lib/posts/home-posts.types';

import { serializeListValue, toHomePostsPage } from './home-posts.dto';
import { findPostDetails } from './post-details.service';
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
    orderBy: 'desc',
    limit: HOME_POSTS_PAGE_SIZE,
    cursor,
  });
  // Prisma does not accept this AbortSignal. Discard late results rather than
  // pretending that aborting the HTTP request cancels the database statement.
  signal.throwIfAborted();
  return toHomePostsPage(result);
}

export async function refreshHomePostsFiles({
  scope,
  postIds,
  signal,
}: {
  scope: HomePostsScope;
  postIds: string[];
  signal: AbortSignal;
}): Promise<HomePostsFilesResponse['filesById']> {
  signal.throwIfAborted();
  // Recheck channel membership and paywall access using the existing detail service.
  // Never sign client-supplied file IDs; only return files from visible published posts.
  const filesById: HomePostsFilesResponse['filesById'] = {};
  // Small batches avoid issuing twenty detail query pipelines at once.
  for (let offset = 0; offset < postIds.length; offset += 4) {
    signal.throwIfAborted();
    const details = await Promise.all(
      postIds.slice(offset, offset + 4).map((postId) =>
        findPostDetails({
          postId,
          userId: scope.viewerId ?? undefined,
          theme: scope.theme,
        }).catch((error: unknown) => {
          // A newly restricted post must not prevent other cards' refresh.
          if (error instanceof HttpException && [403, 404].includes(error.status)) {
            return null;
          }
          throw error;
        }),
      ),
    );
    signal.throwIfAborted();
    for (const detail of details) {
      if (
        detail?.post?.status !== PostStatus.PUBLISHED ||
        !detail.post.publishedAt ||
        detail.post.deletedAt
      )
        continue;
      Object.assign(filesById, detail.filesById);
    }
  }
  return serializeListValue(filesById) as HomePostsFilesResponse['filesById'];
}
