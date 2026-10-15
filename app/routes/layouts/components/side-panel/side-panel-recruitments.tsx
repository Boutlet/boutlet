import { useId } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { BoutIcon, MissionIcon } from '~/components/icons';
import { getTimeAgo } from '~/lib/date';
import { useUiTranslation } from '~/lib/i18n';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { getPostBoutBountyAmount } from '~/lib/posts/post-bout-presentation';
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
      <h2 id={headingId} className="mb-4 text-sm font-semibold">
        {ui('shell.sidebarJoinNow')}
      </h2>
      <ul className="divide-y divide-border-subtle">
        {posts.map((post) => (
          <li key={post.id} className="min-w-0 py-5 first:pt-0 last:pb-0">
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
  const context = post.boutContext;
  const preview = getPostArticlePreview(post, language);
  const title = preview.title || preview.description || ui('posts.readTheStory_1843e');
  const isBout = context?.role === 'BOUT';
  const RoleIcon = isBout ? BoutIcon : MissionIcon;
  const roleLabel = ui(isBout ? 'posts.boutRoleTopic' : 'posts.boutRoleMission');
  const amount = getPostBoutBountyAmount(context);
  const amountLabel = amount
    ? ui(context?.round ? 'posts.boutBountyBudget' : 'posts.boutBountyPlannedBudget', {
        amount,
      })
    : undefined;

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
      <span className="mb-2 flex items-center gap-1.5 text-xs leading-4 font-normal text-muted-foreground">
        <RoleIcon aria-hidden="true" className="size-3.5 shrink-0" />
        {roleLabel}
      </span>
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm leading-5 font-medium wrap-anywhere transition-colors group-hover:text-brand-text">
          {title}
        </p>
        {(amount || post.publishedAt) && (
          <p className="mt-1.5 flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xs leading-4 text-muted-foreground">
            {amount && (
              <span
                title={amountLabel}
                aria-label={amountLabel}
                className="min-w-0 font-medium wrap-anywhere"
              >
                {ui('posts.boutBountyAmount', { amount })}
              </span>
            )}
            {amount && post.publishedAt && <span aria-hidden="true">·</span>}
            {post.publishedAt && (
              <time
                dateTime={post.publishedAt}
                suppressHydrationWarning
                className="shrink-0 whitespace-nowrap"
              >
                {getTimeAgo(post.publishedAt, language)}
              </time>
            )}
          </p>
        )}
      </div>
    </Link>
  );
}
