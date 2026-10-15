import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

import { PostSidePanelList } from '~/components/domain/post/post-side-panel-list';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import {
  SIDE_PANEL_ISSUES_FILTER,
  SIDE_PANEL_ISSUES_LIMIT,
} from '~/lib/posts/post-side-panel';

export function SidePanelIssues({ excludeIds = [] }: { excludeIds?: string[] }) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const desktop = useDesktopQuery();
  const client = useQueryClient();
  const scope: HomePostsScope = {
    viewerId: root?.user?.id ?? null,
    language: root?.lang ?? 'en',
  };
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, SIDE_PANEL_ISSUES_FILTER),
    enabled: desktop && !!root,
    refetchOnMount: true,
  });
  const page = query.data?.pages[0];
  const posts =
    page?.items
      .filter((post) => !excludeIds.includes(post.id))
      .slice(0, SIDE_PANEL_ISSUES_LIMIT) ?? [];
  if (!page || query.error instanceof ListScopeChangedError || !posts.length) return null;

  return (
    <div>
      <PostSidePanelList
        title={ui('shell.trendingTopics_7c784')}
        posts={posts}
        scope={scope}
        resources={page.resources}
      />
    </div>
  );
}
