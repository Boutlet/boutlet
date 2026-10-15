import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';

import { PostBoutBadges } from '~/components/domain/post/post-item/components/post-bout-badges';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { getTimeAgo } from '~/lib/date';
import type { useExplorePosts } from '~/lib/explore/use-explore-posts';
import { useUiTranslation } from '~/lib/i18n';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';

export function ExploreRecruitmentsSkeleton() {
  const ui = useUiTranslation();
  return (
    <div
      role="status"
      aria-label={ui('explore.loadingParticipation')}
      className="space-y-3"
    >
      {Array.from({ length: 2 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-4 rounded-2xl border border-border-subtle bg-surface-raised p-5"
        >
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-5 w-5/6" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function ExploreRecruitmentsError({
  reload,
  loading,
}: {
  reload: () => void;
  loading: boolean;
}) {
  const ui = useUiTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-2xl border border-border-subtle px-5 py-8 text-center text-sm text-muted-foreground"
    >
      <p>{ui('explore.participationLoadError')}</p>
      <Button
        appearance="outline"
        tone="neutral"
        size="sm"
        onClick={reload}
        loading={loading}
      >
        {ui('explore.tryAgain_0c767')}
      </Button>
    </div>
  );
}

type ExploreRecruitmentsQuery = ReturnType<typeof useExplorePosts>;

/** The empty message and rendered rows must use the same live cache snapshot. */
export function getExploreRecruitmentEntries(query: ExploreRecruitmentsQuery) {
  if (query.error instanceof ListScopeChangedError) return [];
  const seen = new Set<string>();
  return (query.data?.pages ?? []).flatMap((entry) =>
    entry.items.flatMap((post) => {
      if (seen.has(post.id)) return [];
      seen.add(post.id);
      return [{ post, page: entry }];
    }),
  );
}

export function ExploreRecruitments({
  scope,
  section,
  query,
  reload,
}: {
  scope: HomePostsScope;
  section: 'bout' | 'mission';
  query: ExploreRecruitmentsQuery;
  reload: () => void;
}) {
  const ui = useUiTranslation();
  const id = useId();
  const scopeChanged = query.error instanceof ListScopeChangedError;
  const entries = getExploreRecruitmentEntries(query);
  if (!entries.length && !query.isError && !query.isPending) return null;
  return (
    <section
      aria-labelledby={id}
      className="min-w-0 space-y-4"
      aria-busy={query.isPending || query.isFetchingNextPage}
    >
      <h2 id={id} className="text-lg font-semibold tracking-tight">
        {ui(section === 'bout' ? 'explore.discoverBouts' : 'explore.discoverMissions')}
      </h2>
      {query.isPending ? (
        <ExploreRecruitmentsSkeleton />
      ) : (
        <ul className="space-y-3">
          {entries.map(({ post, page: entry }) => {
            const preview = getPostArticlePreview(post, scope.language);
            const signalCount = post.boutContext?.signalCount;
            return (
              <li key={post.id}>
                <Link
                  to={getLocalizedPostPath(post, scope.language, {
                    paywallsByKey: {
                      ...entry.resources?.lockedPaywallsByPostId[post.id],
                      ...entry.resources?.paywallsByPostId[post.id],
                    },
                  })}
                  className="group block space-y-3 rounded-2xl border border-border-subtle bg-surface-raised p-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <PostBoutBadges
                    context={post.boutContext}
                    snapshotAt={entry.fetchedAt}
                  />
                  <h3 className="line-clamp-2 text-base leading-snug font-semibold wrap-anywhere transition-colors group-hover:text-brand-text">
                    {preview.title ||
                      preview.description ||
                      ui('explore.readTheStory_1843e')}
                  </h3>
                  {preview.title && preview.description && (
                    <p className="line-clamp-2 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
                      {preview.description}
                    </p>
                  )}
                  {(typeof signalCount === 'number' || post.publishedAt) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {typeof signalCount === 'number' && (
                        <span>
                          {ui('explore.participationCount', {
                            count: signalCount.toLocaleString(scope.language),
                          })}
                        </span>
                      )}
                      {post.publishedAt && (
                        <time dateTime={post.publishedAt} suppressHydrationWarning>
                          {getTimeAgo(post.publishedAt, scope.language)}
                        </time>
                      )}
                    </div>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {query.isError && (
        <ExploreRecruitmentsError
          reload={
            scopeChanged
              ? reload
              : () => {
                  void (query.isFetchNextPageError
                    ? query.fetchNextPage()
                    : query.refetch());
                }
          }
          loading={query.isFetching}
        />
      )}
      {!query.isError && query.hasNextPage && (
        <Button
          appearance="outline"
          tone="neutral"
          size="sm"
          className="w-full"
          loading={query.isFetchingNextPage}
          onClick={() => {
            void query.fetchNextPage();
          }}
        >
          {ui('explore.moreParticipation')}
          <ChevronDown aria-hidden="true" className="size-4" />
        </Button>
      )}
    </section>
  );
}
