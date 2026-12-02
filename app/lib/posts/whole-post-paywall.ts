import type { SafePost } from '~/common/types/data.types';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';

export function getLockedWholePostPaywall(
  postId: string,
  paywallsByKey?: Record<string, LockedPaywall>,
) {
  return Object.values(paywallsByKey ?? {}).find(
    (paywall) => paywall.scope === 'POST' && paywall.postId === postId,
  );
}

/** Only the server's viewer-scoped bundle can authorize rendering a legacy whole-post body. */
export function isWholePostPaywallLocked(
  post: Pick<SafePost, 'id' | 'accessMode'>,
  paywallsByKey?: Record<string, DraftBundlePaywall>,
) {
  return (
    post.accessMode === 'PREMIUM' &&
    !Object.values(paywallsByKey ?? {}).some(
      (paywall) => paywall.scope === 'POST' && paywall.postId === post.id,
    )
  );
}
