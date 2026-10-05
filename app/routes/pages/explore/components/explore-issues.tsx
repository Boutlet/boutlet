import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Blurhash } from 'react-blurhash';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from '~/components/domain/post/post-item/utils/post-article-preview';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { Button } from '~/components/ui/primitives/button';
import { EXPLORE_ISSUES_LIMIT } from '~/lib/explore/explore-filters';
import { useUiTranslation } from '~/lib/i18n';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListOptions, refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import type { PostListFilters } from '~/lib/posts/post-list';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';
import { ExploreIssueMeta } from '~/routes/pages/explore/components/explore-issue-meta';

function ExploreIssue({
  post,
  index,
  language,
  resources,
  refreshFiles,
}: {
  post: SafePost;
  index: number;
  language: string;
  resources?: HomePostsPage['resources'];
  refreshFiles: () => Promise<void>;
}) {
  const ui = useUiTranslation();
  const thumbnail = getPostArticleThumbnail(post, resources?.filesById);
  const preview = getPostArticlePreview(post, language);
  return (
    <li>
      <Link
        to={getLocalizedPostPath(post, language, {
          paywallsByKey: {
            ...resources?.lockedPaywallsByPostId[post.id],
            ...resources?.paywallsByPostId[post.id],
          },
        })}
        className="group flex items-start gap-3 rounded-lg py-5 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4 sm:py-6"
      >
        <span
          aria-hidden="true"
          className="pt-0.5 text-sm text-muted-foreground tabular-nums"
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="min-w-0 flex-1 space-y-2.5">
              <h3 className="line-clamp-2 text-base leading-snug font-semibold wrap-anywhere transition-colors group-hover:text-brand-text sm:text-lg">
                {preview.title || preview.description || ui('explore.readTheStory_1843e')}
              </h3>
              {preview.title && preview.description && (
                <p className="line-clamp-2 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
                  {preview.description}
                </p>
              )}
            </div>
            {thumbnail && (
              <LazyImage
                src={thumbnail.url}
                alt=""
                width={112}
                height={80}
                className="h-14 w-20 shrink-0 rounded-lg bg-muted sm:h-20 sm:w-28"
                imageClassName="object-cover"
                placeholder={
                  thumbnail.blurhash ? (
                    <Blurhash hash={thumbnail.blurhash} width="100%" height="100%" />
                  ) : undefined
                }
                errorFallback={<div className="h-full w-full bg-muted" />}
                refreshUrl={refreshFiles}
              />
            )}
          </div>
          <ExploreIssueMeta post={post} language={language} />
        </div>
      </Link>
    </li>
  );
}

type ExploreIssuesProps = {
  scope: HomePostsScope;
  filters: PostListFilters;
  page: HomePostsPage;
  reload: () => void;
  emptyMessage: string;
};

/** Share mutations with the feed so removed or blocked posts cannot remain as issues. */
export function ExploreIssues({
  scope,
  filters,
  page,
  reload,
  emptyMessage,
}: ExploreIssuesProps) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, filters),
    initialData: { pages: [page], pageParams: [null] },
    initialDataUpdatedAt: page.fetchedAt,
  });
  const refreshedSource = useRef<number | null>(null);
  const { dataUpdatedAt, refetch } = query;

  useEffect(() => {
    if (refreshedSource.current === page.fetchedAt) return;
    refreshedSource.current = page.fetchedAt;
    // Revalidate existing caches without overwriting pending optimistic mutations.
    if (dataUpdatedAt < page.fetchedAt) void refetch({ cancelRefetch: false });
  }, [page.fetchedAt, dataUpdatedAt, refetch]);

  const scopeChanged = query.error instanceof ListScopeChangedError;
  const items = scopeChanged
    ? []
    : (query.data.pages[0]?.items.slice(0, EXPLORE_ISSUES_LIMIT) ?? []);

  return (
    <>
      {items.length > 0 ? (
        <ol className="divide-y divide-border-subtle border-t border-border-subtle">
          {items.map((post, index) => (
            <ExploreIssue
              key={post.id}
              post={post}
              index={index}
              language={scope.language}
              resources={query.data.pages[0]?.resources}
              refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
            />
          ))}
        </ol>
      ) : !query.isError ? (
        <p className="border-y border-border-subtle px-4 py-14 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      ) : null}
      {query.isError && (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground"
        >
          <p>{ui('explore.weCouldnTLoadTheseStoriesPleaseTryAgain_7f4b7')}</p>
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            onClick={scopeChanged ? reload : () => void refetch()}
            loading={query.isFetching}
          >
            {ui('explore.tryAgain_0c767')}
          </Button>
        </div>
      )}
    </>
  );
}
