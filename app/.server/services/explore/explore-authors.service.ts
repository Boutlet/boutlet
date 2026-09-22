import { prisma } from '~/.server/db/prisma/prisma';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

import { toHomePostsPage } from '../posts/home-posts.dto';
import { searchPostsList } from '../posts/posts-list.service';
import { selectExploreAuthors } from './select-explore-authors';

export async function loadExploreAuthors({
  scope,
  signal,
}: {
  scope: HomePostsScope;
  signal: AbortSignal;
}): Promise<HomePostsPage> {
  return selectExploreAuthors(
    { scope, signal, asOf: new Date() },
    {
      reader: prisma.post,
      findAuthor: (where) => prisma.post.findFirst({ where, select: { authorId: true } }),
      loadLatest: async (additionalWhere) =>
        toHomePostsPage(
          await searchPostsList({
            userId: scope.viewerId ?? undefined,
            orderBy: 'desc',
            limit: 1,
            additionalWhere,
            signal,
          }),
        ),
    },
  );
}
