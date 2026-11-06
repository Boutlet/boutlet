import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useId, useLayoutEffect } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import { ParticipationChoiceBadge } from '~/components/domain/post/participation-choice';
import { PostItemAuthorAvatar } from '~/components/domain/post/post-item/components/post-item-header';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { CommentIcon, ReactionIcon, SignalIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { getTimeAgo } from '~/lib/date';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { formatCount, normalizeCount } from '~/lib/numbers/format-count';
import {
  getSignalComposeTarget,
  signalComposePath,
} from '~/lib/posts/compose/signal-compose';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type {
  HomePostsPage,
  HomePostsResources,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';
import { PostConnectionsUnavailableError } from '~/lib/posts/post-connections';
import { postListKey } from '~/lib/posts/post-list';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';
import {
  isParticipationSource,
  POST_PARTICIPATIONS_LIMIT,
  postParticipationsFilter,
  postParticipationsPath,
} from '~/lib/posts/post-participations';

type PostParticipationsProps = {
  post: SafePost;
  scope: HomePostsScope;
  page?: Promise<HomePostsPage>;
  generation?: number;
  onReadyChange?: (ready: boolean) => void;
};

/** Inline preview of the same direct Signal connections shown by the full list. */
export function PostParticipations({
  post,
  scope,
  page,
  generation,
  onReadyChange,
}: PostParticipationsProps) {
  if (!isParticipationSource(post)) return null;
  const content = (
    <ParticipationList post={post} scope={scope} onReadyChange={onReadyChange} />
  );
  return (
    <StreamedInfiniteListBoundary
      queryKey={postListKey(scope, postParticipationsFilter(post.id))}
      page={page}
      generation={generation}
      fallback={<ParticipationSkeleton post={post} />}
      errorElement={content}
      staleElement={null}
    >
      {content}
    </StreamedInfiniteListBoundary>
  );
}

function ParticipationList({
  post,
  scope,
  onReadyChange,
}: Pick<PostParticipationsProps, 'post' | 'scope' | 'onReadyChange'>) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, postParticipationsFilter(post.id)),
    refetchOnMount: true,
  });
  useLayoutEffect(() => {
    onReadyChange?.(!query.isPending);
  }, [onReadyChange, query.isPending]);
  // Access and scope changes must never leave previously visible excerpts behind.
  if (query.isError) {
    if (
      query.error instanceof ListScopeChangedError ||
      query.error instanceof PostConnectionsUnavailableError
    )
      return null;
    return (
      <ParticipationSection post={post}>
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-border-subtle p-5 text-center"
        >
          <p className="text-sm text-muted-foreground">
            {ui('posts.participationsError')}
          </p>
          <Button
            type="button"
            appearance="outline"
            tone="neutral"
            size="sm"
            onClick={() => void query.refetch()}
          >
            {ui('posts.tryAgain_0c767')}
          </Button>
        </div>
      </ParticipationSection>
    );
  }
  if (query.isPending) return <ParticipationSkeleton post={post} />;
  const page = query.data?.pages[0];
  const seen = new Set<string>();
  const posts = (page?.items ?? [])
    .filter((item) => {
      if (item.id === post.id || item.boutContext?.role !== 'SIGNAL' || seen.has(item.id))
        return false;
      seen.add(item.id);
      return true;
    })
    .slice(0, POST_PARTICIPATIONS_LIMIT);
  const reportedCount = post.boutContext?.connectedSignalCount;
  const count = !posts.length
    ? 0
    : reportedCount == null
      ? undefined
      : Math.max(posts.length, normalizeCount(reportedCount));
  const showViewAll = (page?.totalCount ?? 0) >= POST_PARTICIPATIONS_LIMIT + 1;
  const composeTarget = getSignalComposeTarget(post);
  return (
    <ParticipationSection post={post} count={count}>
      {posts.length && page ? (
        <ul className="space-y-3">
          {posts.map((item) => (
            <li key={item.id} data-list-item-id={`participation:${item.id}`}>
              <ParticipationCard
                post={item}
                resources={page.resources}
                language={scope.language}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-3 rounded-xl border border-border-subtle bg-surface p-6 text-center">
          <p className="text-sm text-muted-foreground">
            {ui('posts.participationsEmpty')}
          </p>
          {composeTarget && (
            <Button
              render={<Link to={signalComposePath(composeTarget)} />}
              nativeButton={false}
              appearance="outline"
              tone="neutral"
              size="sm"
            >
              <SignalIcon />
              {ui('editor.writeContribution')}
            </Button>
          )}
        </div>
      )}
      {showViewAll && (
        <Button
          render={<Link to={postParticipationsPath(post.id)} />}
          nativeButton={false}
          appearance="outline"
          tone="neutral"
          className="mt-4 w-full"
        >
          {ui('posts.participationsViewAll')}
        </Button>
      )}
    </ParticipationSection>
  );
}

function ParticipationSection({
  post,
  count,
  children,
}: {
  post: SafePost;
  count?: number;
  children: ReactNode;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      data-slot="post-participations"
      className="mt-8 min-w-0 border-t border-border-subtle px-1 pt-6 t:px-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={headingId} className="flex items-center gap-2 text-lg font-semibold">
          {ui('posts.boutRoleSignal')}
          {count !== undefined && (
            <span className="text-base font-normal text-muted-foreground tabular-nums">
              {count.toLocaleString(language)}
            </span>
          )}
        </h2>
        <Link
          to={postParticipationsPath(post.id)}
          className="shrink-0 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {ui('posts.participationsViewAll')}
        </Link>
      </div>
      {children}
    </section>
  );
}

function ParticipationCard({
  post,
  resources,
  language,
}: {
  post: SafePost;
  resources: HomePostsResources;
  language: string;
}) {
  const ui = useUiTranslation();
  // The list scope follows the user's language, independent of the source content URL.
  const preview = getPostArticlePreview(post, language);
  const showAuthor = getPostAuthorPresentation(post) === 'PROFILE';
  const author =
    post.author?.displayName?.trim() ||
    (post.author?.handle ? `@${post.author.handle}` : ui('posts.user_5c50d'));
  const comments = normalizeCount(post.commentCount);
  const reactions = normalizeCount(post.reactionSummary?.total ?? post.reactionCount);
  return (
    <Link
      to={getLocalizedPostPath(post, language, {
        paywallsByKey: {
          ...resources.lockedPaywallsByPostId[post.id],
          ...resources.paywallsByPostId[post.id],
        },
      })}
      data-slot="participation-card"
      className="group block min-w-0 space-y-3 rounded-xl border border-border-subtle bg-surface p-4 transition-colors outline-none hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div
        className="flex min-w-0 items-center gap-2.5"
        data-author-presentation={showAuthor ? 'PROFILE' : 'NONE'}
      >
        {showAuthor && <PostItemAuthorAvatar author={post.author} />}
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
          {showAuthor && <span className="truncate text-sm font-medium">{author}</span>}
          {post.publishedAt && (
            <time
              dateTime={post.publishedAt}
              suppressHydrationWarning
              className="text-muted-foreground"
            >
              {getTimeAgo(post.publishedAt, language)}
            </time>
          )}
        </div>
      </div>
      <ParticipationChoiceBadge choice={post.boutContext?.choice} language={language} />
      <div className="space-y-1">
        <p className="line-clamp-2 text-sm leading-6 font-medium wrap-anywhere">
          {preview.title || preview.description || ui('posts.readTheStory_1843e')}
        </p>
        {preview.title && preview.description && (
          <p className="line-clamp-2 text-sm leading-6 wrap-anywhere text-muted-foreground">
            {preview.description}
          </p>
        )}
      </div>
      <div className="flex items-center gap-4 text-xs text-muted-foreground tabular-nums">
        <span
          className="inline-flex items-center gap-1.5"
          aria-label={ui('posts.commentsValue_bbfac', {
            p0: comments.toLocaleString(language),
          })}
        >
          <CommentIcon aria-hidden="true" className="size-4" />
          <span aria-hidden="true">{formatCount(comments, language)}</span>
        </span>
        <span
          className="inline-flex items-center gap-1.5"
          aria-label={ui('posts.reactionsValue_88bb7', {
            p0: reactions.toLocaleString(language),
          })}
        >
          <ReactionIcon aria-hidden="true" className="size-4" />
          <span aria-hidden="true">{formatCount(reactions, language)}</span>
        </span>
      </div>
    </Link>
  );
}

function ParticipationSkeleton({ post }: { post: SafePost }) {
  const ui = useUiTranslation();
  return (
    <ParticipationSection post={post}>
      <div
        role="status"
        aria-label={ui('posts.participationsLoading')}
        aria-busy="true"
        className="space-y-3"
      >
        {Array.from({ length: POST_PARTICIPATIONS_LIMIT }, (_, index) => (
          <div
            key={index}
            data-slot="participation-skeleton"
            className="space-y-3 rounded-xl border border-border-subtle p-4"
          >
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
    </ParticipationSection>
  );
}
