import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { type RefObject, useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { SidePanelPostSection } from '~/components/domain/post/side-panel-sections';
import { SidePanelSectionSkeleton } from '~/components/domain/post/side-panel-skeleton';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useUiTranslation } from '~/lib/i18n';
import { discoveryPostListFilter } from '~/lib/posts/discovery-posts';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import { connectedPostsPath, type ConnectedPostType } from '~/lib/posts/post-connections';
import { selectOtherPosts } from '~/lib/posts/post-side-panel';
import { PageSidePanel } from '~/routes/layouts/components/side-panel/side-panel-context';

import {
  getSidePanelAuthorId,
  getSidePanelParent,
  selectSidePanelConnections,
} from './post-side-panel-context';
import { PostSidePanelRecruitment } from './post-side-panel-recruitment';
import { PostTableOfContents } from './post-table-of-contents';

type RecommendationProps = {
  post: SafePost;
  scope: HomePostsScope;
  enabled: boolean;
  excludeIds: string[];
  title?: string;
};

export function PostSidePanel({
  post,
  scope,
  resources,
  contentRef,
  contentLanguage,
}: {
  post: SafePost;
  scope: HomePostsScope;
  resources: HomePostsResources;
  contentRef: RefObject<HTMLDivElement | null>;
  contentLanguage?: string | null;
}) {
  const ui = useUiTranslation();
  const desktop = useDesktopQuery();
  const [snapshotAt] = useState(Date.now);
  const role = post.boutContext?.role;
  const parent = getSidePanelParent(post);
  const signals = useConnectedPosts(
    post,
    scope,
    post.id,
    'signal',
    role === 'BOUT' ? 3 : 2,
    desktop && (role === 'BOUT' || role === 'MISSION'),
  );
  const missions = useConnectedPosts(
    post,
    scope,
    post.id,
    'mission',
    2,
    desktop && role === 'BOUT',
  );
  const siblings = useConnectedPosts(
    post,
    scope,
    parent?.id ?? post.id,
    'signal',
    2,
    desktop && role === 'SIGNAL' && !!parent,
    post.authorId,
  );
  const quotes = useConnectedPosts(
    post,
    scope,
    post.id,
    'quote',
    2,
    desktop && (!role || role === 'SIGNAL'),
  );
  const excluded = [signals, missions, siblings, quotes].flatMap((group) =>
    group.posts.map((item) => item.id),
  );
  const showRelated =
    role !== 'SIGNAL' &&
    (role !== 'BOUT' || (missions.resolved && missions.posts.length === 0));
  const relatedTitle =
    role === 'MISSION' ? ui('posts.sidePanelReferencePosts') : undefined;
  return (
    <PageSidePanel>
      <div className="space-y-8 compact-sidebar:space-y-5">
        <PostTableOfContents
          post={post}
          language={
            contentLanguage === undefined ? scope.language : (contentLanguage ?? '')
          }
          paywallsByKey={resources.paywallsByPostId[post.id]}
          contentRef={contentRef}
        />
        {role && <PostSidePanelRecruitment post={post} snapshotAt={snapshotAt} />}
        <ConnectedSection
          title={ui(
            role === 'MISSION'
              ? 'posts.sidePanelMissionSignals'
              : 'posts.sidePanelNewSignals',
          )}
          group={signals}
          scope={scope}
          sourceId={post.id}
          type="signal"
        />
        <ConnectedSection
          title={ui('posts.sidePanelTopicMissions')}
          group={missions}
          scope={scope}
          sourceId={post.id}
          type="mission"
        />
        {parent && (
          <ConnectedSection
            title={ui('posts.sidePanelOtherSignals')}
            group={siblings}
            scope={scope}
            sourceId={parent.id}
            type="signal"
          />
        )}
        <ConnectedSection
          title={ui('posts.sidePanelContinuedStories')}
          group={quotes}
          scope={scope}
          sourceId={post.id}
          type="quote"
        />
        {showRelated &&
          (post.channelId ? (
            <ChannelRecommendations
              post={post}
              scope={scope}
              channelId={post.channelId}
              enabled={desktop}
              excludeIds={excluded}
              title={relatedTitle}
            />
          ) : (
            <AuthorRecommendations
              post={post}
              scope={scope}
              enabled={desktop}
              excludeIds={excluded}
              title={relatedTitle}
            />
          ))}
      </div>
    </PageSidePanel>
  );
}

function useConnectedPosts(
  post: SafePost,
  scope: HomePostsScope,
  sourceId: string,
  type: Exclude<ConnectedPostType, 'all'>,
  limit: number,
  enabled: boolean,
  excludeAuthorId?: string | null,
) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(
      client,
      scope,
      discoveryPostListFilter({
        surface: 'sidebar',
        sort: 'latest',
        summary: true,
        connectedToPostId: sourceId,
        connectedPostType: type,
      }),
    ),
    enabled,
    refetchOnMount: true,
  });
  // Unavailable parents, scope changes and access errors must not expose stale cached excerpts.
  const page = enabled && !query.isError ? query.data?.pages[0] : undefined;
  return {
    posts: page
      ? selectSidePanelConnections(page.items, post.id, type, limit, excludeAuthorId)
      : [],
    page,
    loading: enabled && query.isPending,
    limit,
    resolved: enabled && query.isSuccess,
  };
}

function ConnectedSection({
  title,
  group,
  scope,
  sourceId,
  type,
}: {
  title: string;
  group: ReturnType<typeof useConnectedPosts>;
  scope: HomePostsScope;
  sourceId: string;
  type: Exclude<ConnectedPostType, 'all'>;
}) {
  const ui = useUiTranslation();
  if (group.loading)
    return <SidePanelSectionSkeleton kind="posts" count={group.limit} title={title} />;
  if (!group.page || !group.posts.length) return null;
  return (
    <SidePanelPostSection
      title={title}
      page={{ ...group.page, items: group.posts }}
      scope={scope}
      showBadges
      href={`${connectedPostsPath(sourceId)}?type=${type}`}
      linkLabel={ui('posts.sidePanelViewConnections')}
    />
  );
}

function ChannelRecommendations({
  post,
  scope,
  channelId,
  enabled,
  excludeIds,
  title,
}: RecommendationProps & { channelId: string }) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, {
      ...discoveryPostListFilter({
        surface: 'sidebar',
        channelId,
        sort: 'recommended',
        summary: true,
      }),
      limit: 8,
    }),
    enabled,
    refetchOnMount: true,
  });
  const page = enabled && !query.isError ? query.data?.pages[0] : undefined;
  if (enabled && query.isPending)
    return (
      <SidePanelSectionSkeleton
        kind="posts"
        count={2}
        title={title ?? ui('posts.readNext_ed582')}
      />
    );
  if (!page) return null;
  const posts = selectOtherPosts(
    page.items.filter((item) => !excludeIds.includes(item.id)),
    post.id,
    2,
  );
  if (posts.length > 0)
    return (
      <SidePanelPostSection
        title={title ?? ui('posts.readNext_ed582')}
        page={{ ...page, items: posts }}
        scope={scope}
      />
    );
  // Only fall back after an empty successful result, not a failed channel request.
  return query.isSuccess ? (
    <AuthorRecommendations
      post={post}
      scope={scope}
      enabled={enabled}
      excludeIds={excludeIds}
      title={title}
    />
  ) : null;
}

function AuthorRecommendations(props: RecommendationProps) {
  const authorId = getSidePanelAuthorId(props.post);
  if (!authorId) return null;
  return <AuthorPosts {...props} authorId={authorId} />;
}

function AuthorPosts({
  post,
  scope,
  authorId,
  enabled,
  excludeIds,
  title,
}: RecommendationProps & { authorId: string }) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, {
      ...discoveryPostListFilter({
        surface: 'sidebar',
        authorId,
        sort: 'latest',
        summary: true,
      }),
      limit: 8,
    }),
    enabled,
    refetchOnMount: true,
  });
  const page = enabled && !query.isError ? query.data?.pages[0] : undefined;
  if (enabled && query.isPending)
    return (
      <SidePanelSectionSkeleton
        kind="posts"
        count={2}
        title={title ?? ui('posts.moreFromThisAuthor_b51e5')}
      />
    );
  if (!page) return null;
  const posts = selectOtherPosts(
    page.items.filter((item) => !excludeIds.includes(item.id)),
    post.id,
    2,
  );
  if (posts.length === 0) return null;
  return (
    <SidePanelPostSection
      title={title ?? ui('posts.moreFromThisAuthor_b51e5')}
      page={{ ...page, items: posts }}
      scope={scope}
    />
  );
}
