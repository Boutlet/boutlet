import type { SafePost } from '~/common/types/data.types';

import { quoteComposePath } from './compose/quote-compose';
import { getSignalComposeTarget, signalComposePath } from './compose/signal-compose';

/** Participation has a Bout context; ordinary quotes never inherit reward eligibility. */
export function getPostContinuation(
  post: Pick<SafePost, 'boutContext'> & Partial<Pick<SafePost, 'id'>>,
): { kind: 'signal' | 'quote'; postId: string; path: string } | null {
  const context = post.boutContext;
  if (context?.role === 'BOUT' || context?.role === 'MISSION') {
    const target = getSignalComposeTarget(post);
    const postId =
      post.id ??
      (context.role === 'MISSION' ? context.mission?.post?.id : context.topic.post?.id);
    return target && postId
      ? { kind: 'signal', postId, path: signalComposePath(target) }
      : null;
  }
  return post.id
    ? { kind: 'quote', postId: post.id, path: quoteComposePath(post.id) }
    : null;
}
