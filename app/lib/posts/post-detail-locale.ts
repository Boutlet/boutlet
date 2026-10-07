import {
  getPostLocalization,
  resolvePostLocaleRoute,
} from '~/common/utils/post-localization';

import type { HomePostsPage } from './home-posts.types';

/** Validate a post URL independently of the cache's global UI language. */
export function validateCachedPostDetailLocale({
  page,
  postId,
  requestedLocale,
}: {
  page: HomePostsPage;
  postId: string;
  requestedLocale?: string;
  /** Legacy caller input; the URL alone selects the content language. */
  preferredLocale?: string;
}): { contentLanguage: string | null } | null {
  const post = page.items[0];
  if (!post || post.id !== postId) return null;
  const policy = resolvePostLocaleRoute({
    postId,
    requestedLocale,
    localization: getPostLocalization(post, {
      paywallsByKey: {
        ...page.resources.lockedPaywallsByPostId[postId],
        ...page.resources.paywallsByPostId[postId],
      },
      now: page.fetchedAt,
    }),
  });
  // Availability can change while cached. Let the server issue redirects/404s.
  if (policy.redirect || policy.notFound) return null;
  return { contentLanguage: policy.contentLocale };
}
