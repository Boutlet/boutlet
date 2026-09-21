import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { Suspense, useId } from 'react';
import { Await, Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { PostSidePanelItem } from '~/components/domain/post/post-side-panel-item';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useUiTranslation } from '~/lib/i18n';
import type { InfiniteListData } from '~/lib/lists/types';
import type {
  HomePostsPage,
  HomePostsResources,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { PageSidePanel } from '~/routes/layouts/components/side-panel/side-panel-context';

export function ExploreSidePanel({
  scope,
  authors,
}: {
  scope: HomePostsScope;
  authors: Promise<HomePostsPage>;
}) {
  const desktop = useDesktopQuery();
  return (
    <PageSidePanel>
      {desktop && (
        <div className="pt-12">
          <Suspense fallback={<AuthorsSkeleton />}>
            <Await<Promise<HomePostsPage>> resolve={authors} errorElement={null}>
              {(page: HomePostsPage) => <ExploreAuthors scope={scope} page={page} />}
            </Await>
          </Suspense>
        </div>
      )}
    </PageSidePanel>
  );
}

function ExploreAuthors({ scope, page }: { scope: HomePostsScope; page: HomePostsPage }) {
  const ui = useUiTranslation();
  const headingId = useId();
  const client = useQueryClient();
  // The route owns fetching. Observe the shared list cache so blocking, deletion,
  // and signed-image refreshes also update these compact recommendation rows.
  const { data } = useQuery<InfiniteListData<SafePost, HomePostsResources>>({
    queryKey: [
      'lists',
      'posts',
      scope,
      { source: 'explore-authors', excludeBlockedUsers: true, fetchedAt: page.fetchedAt },
    ],
    queryFn: skipToken,
    initialData: { pages: [page], pageParams: [null] },
    staleTime: Infinity,
    gcTime: 120_000,
  });
  const current = data?.pages[0];
  const posts = current?.items.filter((post) => post.author?.handle).slice(0, 3) ?? [];
  if (!current || !posts.length) return null;

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-sm font-semibold">
        {ui('explore.authorsToWatch_603f8')}
      </h2>
      <ul className="mt-3 divide-y divide-border-subtle">
        {posts.map((post) => {
          const author = post.author;
          const avatar = author.currentAvatar?.renderCache;
          const name = author.displayName.trim() || author.handle;
          return (
            <li key={author.id} className="py-4 first:pt-0 last:pb-0">
              <Link
                to={userProfilePath(author.handle)}
                className="flex w-fit max-w-full items-center gap-2.5 rounded-lg text-sm font-medium transition-colors outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar
                  size="sm"
                  className="size-8 shrink-0"
                  alt=""
                  aria-hidden="true"
                  src={avatar?.derivatives?.md?.url ?? avatar?.original?.url ?? undefined}
                  fallback={
                    avatar?.original?.blurhash ? (
                      <AvatarBlurhash hash={avatar.original.blurhash} />
                    ) : (
                      name.slice(0, 1)
                    )
                  }
                />
                <span className="min-w-0">
                  <span className="block truncate">{name}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    @{author.handle}
                  </span>
                </span>
              </Link>
              <PostSidePanelItem
                post={post}
                resources={current.resources}
                language={scope.language}
                metadataLabel={ui('explore.latestPost_0aab5')}
                refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AuthorsSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-5">
      <Skeleton motion="none" className="h-5 w-32" />
      {[0, 1, 2].map((index) => (
        <div key={index} className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Skeleton motion="none" radius="full" className="size-8" />
            <div className="space-y-1">
              <Skeleton motion="none" className="h-4 w-20" />
              <Skeleton motion="none" className="h-3 w-16" />
            </div>
          </div>
          <Skeleton motion="none" className="h-10 w-full" />
        </div>
      ))}
    </div>
  );
}
