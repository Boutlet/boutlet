import type { SafePost } from '~/common/types/data.types';

import { connectedPostsPath, postConnectionsFilter } from './post-connections';
import type { PostListFilters } from './post-list';

export const POST_PARTICIPATIONS_LIMIT = 3;

export function isParticipationSource(
  post: Pick<SafePost, 'boutContext'> | null | undefined,
) {
  return post?.boutContext?.role === 'BOUT' || post?.boutContext?.role === 'MISSION';
}

/** Same direct relationships/access as the full list, with a separate recommended cache. */
export function postParticipationsFilter(postId: string): PostListFilters {
  return {
    ...postConnectionsFilter(postId, 'signal', 'latest'),
    participationPreview: true,
    limit: POST_PARTICIPATIONS_LIMIT,
  };
}

export function postParticipationsPath(postId: string) {
  return `${connectedPostsPath(postId)}?type=signal`;
}
