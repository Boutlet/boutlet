import { useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { Link } from 'react-router';

import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';

import { PostBoutBadges } from './post-item/components/post-bout-badges';
import { PostSidePanelItem } from './post-side-panel-item';

/** Small, shared sidebar lists; an absent list never leaves an empty heading. */
export function SidePanelPostSection({
  title,
  page,
  scope,
  limit = 3,
  showBadges = false,
  showDividers = false,
  href,
  linkLabel,
}: {
  title: string;
  page: HomePostsPage | null | undefined;
  scope: HomePostsScope;
  limit?: number;
  showBadges?: boolean;
  showDividers?: boolean;
  href?: string;
  linkLabel?: string;
}) {
  const id = useId();
  const client = useQueryClient();
  const posts = page?.items.slice(0, limit) ?? [];
  if (!page || !posts.length) return null;
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2 id={id} className="mb-2 text-sm font-semibold">
        {title}
      </h2>
      <ul className={showDividers ? 'divide-y divide-border-subtle' : 'space-y-3'}>
        {posts.map((post) => (
          <li
            key={post.id}
            className={showDividers ? 'min-w-0 py-5 first:pt-0 last:pb-0' : 'min-w-0'}
          >
            {showBadges && (
              <PostBoutBadges context={post.boutContext} snapshotAt={page.fetchedAt} />
            )}
            <PostSidePanelItem
              post={post}
              resources={page.resources}
              language={scope.language}
              showAuthor={getPostAuthorPresentation(post) === 'PROFILE'}
              refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
            />
          </li>
        ))}
      </ul>
      {href && linkLabel && (
        <Link
          to={href}
          className="mt-3 inline-flex rounded-sm text-xs font-medium text-brand-text outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {linkLabel}
        </Link>
      )}
    </section>
  );
}
