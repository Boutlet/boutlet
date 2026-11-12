import { useId } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { PostBoutBadges } from '~/components/domain/post/post-item/components/post-bout-badges';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { getTimeAgo } from '~/lib/date';
import { useUiTranslation } from '~/lib/i18n';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';
import { SIDE_PANEL_RECRUITMENTS_LIMIT } from '~/lib/posts/post-side-panel';

/** Stacked recruitment rows for the default discovery sidebar. */
export function SidePanelRecruitments({
  page,
  scope,
}: {
  page: HomePostsPage | null;
  scope: HomePostsScope;
}) {
  const ui = useUiTranslation();
  const headingId = useId();
  const posts = page?.items
    .filter((post) => ['BOUT', 'MISSION'].includes(post.boutContext?.role ?? ''))
    .slice(0, SIDE_PANEL_RECRUITMENTS_LIMIT);
  if (!page || !posts?.length) return null;

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <h2 id={headingId} className="mb-4 text-sm font-semibold compact-sidebar:mb-3">
        {ui('shell.sidebarJoinNow')}
      </h2>
      <ul>
        {posts.map((post) => (
          <li
            key={post.id}
            className="min-w-0 py-2.5 first:pt-0 last:pb-0 compact-sidebar:py-1"
          >
            <RecruitmentItem post={post} page={page} language={scope.language} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function RecruitmentItem({
  post,
  page,
  language,
}: {
  post: SafePost;
  page: HomePostsPage;
  language: string;
}) {
  const ui = useUiTranslation();
  const preview = getPostArticlePreview(post, language);
  const title = preview.title || preview.description || ui('posts.readTheStory_1843e');

  return (
    <Link
      to={getLocalizedPostPath(post, language, {
        paywallsByKey: {
          ...page.resources.lockedPaywallsByPostId[post.id],
          ...page.resources.paywallsByPostId[post.id],
        },
      })}
      className="group block min-w-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="mb-2 compact-sidebar:mb-1.5">
        <PostBoutBadges context={post.boutContext} snapshotAt={page.fetchedAt} />
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm leading-5 font-medium wrap-anywhere transition-colors group-hover:text-brand-text">
          {title}
        </p>
        {post.publishedAt && (
          <p className="mt-1.5 text-xs leading-4 text-muted-foreground compact-sidebar:mt-1">
            <time dateTime={post.publishedAt} suppressHydrationWarning>
              {getTimeAgo(post.publishedAt, language)}
            </time>
          </p>
        )}
      </div>
    </Link>
  );
}
