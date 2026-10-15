import { PostSidePanelList } from '~/components/domain/post/post-side-panel-list';
import { useUiTranslation } from '~/lib/i18n';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { SIDE_PANEL_ISSUES_LIMIT } from '~/lib/posts/post-side-panel';

export function SidePanelIssues({
  page,
  scope,
}: {
  page: HomePostsPage | null;
  scope: HomePostsScope;
}) {
  const ui = useUiTranslation();
  if (!page?.items.length) return null;

  return (
    <PostSidePanelList
      title={ui('shell.trendingTopics_7c784')}
      posts={page.items.slice(0, SIDE_PANEL_ISSUES_LIMIT)}
      scope={scope}
      resources={page.resources}
    />
  );
}
