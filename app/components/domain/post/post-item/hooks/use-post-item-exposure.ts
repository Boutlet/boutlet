import { useLayoutEffect, useRef } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';

/** Share impression registration across feed card layouts. */
export function usePostItemExposure(
  post: Pick<SafePost, 'id' | 'viewCount'>,
  viewStore?: PostViewStore,
  registerExposure?: RegisterPostExposure,
) {
  const articleRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const article = articleRef.current;
    if (!article || !viewStore || !registerExposure) return;
    return registerExposure(article, () => {
      viewStore.expose(post.id, post.viewCount);
    });
  }, [post.id, post.viewCount, viewStore, registerExposure]);
  return articleRef;
}
