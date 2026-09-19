import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { Button } from '~/components/ui/primitives/button';
import { getTimeAgo } from '~/lib/date';
import { formatCount } from '~/lib/numbers/format-count';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import type { PostListFilters } from '~/lib/posts/post-list';

function ExploreIssue({
  post,
  index,
  language,
}: {
  post: SafePost;
  index: number;
  language: string;
}) {
  const preview = getPostArticlePreview(post, language);
  return (
    <li>
      <Link
        to={`/posts/${post.id}`}
        className="group flex items-start gap-3 rounded-lg py-5 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4 sm:py-6"
      >
        <span
          aria-hidden="true"
          className="pt-0.5 text-sm text-muted-foreground tabular-nums"
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <div className="min-w-0 flex-1 space-y-2.5">
          <h3 className="line-clamp-2 text-base leading-snug font-semibold wrap-anywhere transition-colors group-hover:text-brand-text sm:text-lg">
            {preview.title || preview.description || '이야기 읽기'}
          </h3>
          {preview.title && preview.description && (
            <p className="line-clamp-2 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
              {preview.description}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-relaxed text-muted-foreground">
            {post.channel && <span className="text-brand-text">{post.channel.name}</span>}
            <span>반응 {formatCount(post.reactionCount, language)}</span>
            <span>열람 {formatCount(post.readCount, language)}</span>
            <span>댓글 {formatCount(post.commentCount, language)}</span>
            {post.publishedAt && (
              <time dateTime={post.publishedAt} suppressHydrationWarning>
                {getTimeAgo(post.publishedAt, language)}
              </time>
            )}
          </div>
        </div>
        <ArrowUpRight
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-brand-text"
          strokeWidth={1.75}
        />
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
  const items = scopeChanged ? [] : (query.data.pages[0]?.items.slice(0, 3) ?? []);

  return (
    <>
      {items.length > 0 ? (
        <ol className="divide-y divide-border-subtle border-y border-border-subtle">
          {items.map((post, index) => (
            <ExploreIssue
              key={post.id}
              post={post}
              index={index}
              language={scope.language}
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
          <p>이야기를 불러오지 못했어요. 다시 시도해 주세요.</p>
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            onClick={scopeChanged ? reload : () => void refetch()}
            loading={query.isFetching}
          >
            다시 시도
          </Button>
        </div>
      )}
    </>
  );
}
