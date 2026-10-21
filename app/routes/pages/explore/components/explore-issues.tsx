import { hashKey, useQueryClient } from '@tanstack/react-query';
import { Blurhash } from 'react-blurhash';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from '~/components/domain/post/post-item/utils/post-article-preview';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import type { ExploreCategory } from '~/lib/explore/explore.types';
import { explorePostsKey } from '~/lib/explore/explore-posts-cache';
import { useExplorePosts } from '~/lib/explore/use-explore-posts';
import { useUiTranslation } from '~/lib/i18n';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';
import { ExploreIssueMeta } from '~/routes/pages/explore/components/explore-issue-meta';

import { ExploreListContinuation } from './explore-list-continuation';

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
  category: ExploreCategory;
  page: HomePostsPage;
  reload: () => void;
  emptyMessage: string;
  active?: boolean;
};

/** Share mutations with the feed so removed or blocked posts cannot remain as issues. */
export function ExploreIssues({
  scope,
  category,
  page,
  reload,
  emptyMessage,
  active = true,
}: ExploreIssuesProps) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const query = useExplorePosts(scope, { section: 'issues', category }, page);
  const scopeChanged = query.error instanceof ListScopeChangedError;
  const seen = new Set<string>();
  const entries = scopeChanged
    ? []
    : (query.data?.pages ?? []).flatMap((entry) =>
        entry.items.flatMap((post) => {
          if (seen.has(post.id)) return [];
          seen.add(post.id);
          return [{ post, resources: entry.resources }];
        }),
      );

  return (
    <>
      {entries.length > 0 ? (
        <ol className="divide-y divide-border-subtle border-t border-border-subtle">
          {entries.map(({ post, resources }, index) => (
            <ExploreIssue
              key={post.id}
              post={post}
              index={index}
              language={scope.language}
              resources={resources}
              refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
            />
          ))}
        </ol>
      ) : !query.isError && !query.isPending ? (
        <p className="border-y border-border-subtle px-4 py-14 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      ) : null}
      <ExploreListContinuation
        query={query}
        scopeKey={hashKey(explorePostsKey(scope, { section: 'issues', category }))}
        itemCount={entries.length}
        active={active}
        reload={reload}
        errorMessage={ui('explore.weCouldnTLoadTheseStoriesPleaseTryAgain_7f4b7')}
        loadingLabel={ui('explore.loadingMore')}
        completeMessage={ui('explore.allIssuesLoaded')}
      />
    </>
  );
}
