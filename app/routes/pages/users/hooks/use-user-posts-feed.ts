/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { useFeedStore, userFeedKey } from '~/stores/use-feed-store';

import useUserPostsLoaderData from './use-user-posts-loader-data';

export default function useUserPostsFeed() {
  const store = useFeedStore();
  const { handle, posts: initialPosts } = useUserPostsLoaderData();
  const feedKey = userFeedKey(handle);

  const postsInitialized = useRef(false);
  useEffect(() => {
    if (!initialPosts || !(initialPosts instanceof Promise)) return;
    initialPosts
      .then((data) => {
        const existingPosts = useFeedStore.getState().userFeeds[feedKey]?.posts;
        if (existingPosts) return;
        if (!data?.items) return;
        store.setUserFeed(feedKey, {
          posts: data.items as SafePost[],
          cursor: data.cursor ?? null,
          loaded: true,
        });
        store.addFilesById(data.filesById || {});
        store.addCodeHtmlsByPostId(data.codeHtmlsByPostId || {});
        store.addPaywallsByPostId(data.paywallsByPostId || {});
        store.addLockedPaywallsByPostId(data.lockedPaywallsByPostId || {});
      })
      .catch((error) => console.error(error))
      .finally(() => {
        postsInitialized.current = true;
      });
  }, [initialPosts, feedKey]);

  const hydrationKey = useFeedStore((s) => s.hydrationKey);
  useEffect(() => {
    postsInitialized.current = false;
  }, [hydrationKey]);
}
