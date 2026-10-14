import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocation } from 'react-router';

import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';
import {
  activatePostListRefresh,
  type PostListInitialPage,
} from '~/lib/posts/post-list-refresh';

/** Sort/filter mounts and history re-entry share the same head-freshness policy. */
export function usePostListRefresh(
  scope: HomePostsScope,
  filters: PostListFilters,
  initialPage?: PostListInitialPage,
  enabled = true,
) {
  const client = useQueryClient();
  const { key } = useLocation();
  useEffect(() => {
    if (!enabled) return;
    return activatePostListRefresh(client, scope, filters, {
      initialPage,
      activationId: key,
    });
  }, [client, scope, filters, initialPage, enabled, key]);
}
