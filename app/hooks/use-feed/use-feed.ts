/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type {
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import useFeedLoaderData from '~/routes/layouts/hooks/use-feed-loader-data';
import { useFeedStore } from '~/stores/use-feed-store';

export default function useFeed() {
  const store = useFeedStore();

  const {
    posts: initialPosts,
    postDetails,
    channelSlug,
    channelPosts: initialChannelPosts,
  } = useFeedLoaderData();

  // * 포스트 리스트 초기값 설정
  const postsInitialized = useRef(false);
  useEffect(() => {
    if (initialPosts && initialPosts instanceof Promise) {
      initialPosts
        .then((data) => {
          // TODO: 기존 포스트 존재하고 최신과 차이가 있는 경우 플래그 추가하여 페이지에서 동기화
          if (postsInitialized.current || !data.items) return;
          store.setPosts(data.items as any as SafePost[]);
          store.setPostsCursor(data.cursor ?? null);
          store.addFilesById(data.filesById || {});
          store.addCodeHtmlsByPostId(data.codeHtmlsByPostId || {});
          store.addPaywallsByPostId(data.paywallsByPostId || {});
          store.addLockedPaywallsByPostId(data.lockedPaywallsByPostId || {});
        })
        .catch((error) => console.error(error))
        .finally(() => {
          postsInitialized.current = true;
        });
    }
  }, [initialPosts]);

  // * 채널 포스트 초기값 설정
  useEffect(() => {
    if (
      !channelSlug ||
      !initialChannelPosts ||
      !(initialChannelPosts instanceof Promise)
    ) {
      return;
    }
    initialChannelPosts
      .then((data) => {
        const fetchedPosts = data.items as any as SafePost[];
        const existingPosts = useFeedStore.getState().channelFeeds[channelSlug]?.posts;
        // TODO: 기존 포스트 존재하고 최신과 차이가 있는 경우 플래그 추가하여 페이지에서 동기화
        if (existingPosts) return;
        store.setChannelFeed(channelSlug, {
          posts: fetchedPosts,
          cursor: data.cursor ?? null,
          newPostsCount: null,
          loaded: true,
        });
        store.addFilesById(data.filesById || {});
        store.addCodeHtmlsByPostId(data.codeHtmlsByPostId || {});
        store.addPaywallsByPostId(data.paywallsByPostId || {});
        store.addLockedPaywallsByPostId(data.lockedPaywallsByPostId || {});
      })
      .catch((error) => console.error(error));
  }, [initialChannelPosts]);

  // * 포스트 상세 초기값 설정
  const prevPostId = useRef<string | null>(null);
  useEffect(() => {
    if (postDetails?.post) {
      if (prevPostId.current === postDetails.post.id) return;
      const currentPost = useFeedStore.getState().post;
      if (currentPost != null && currentPost.id !== postDetails.post.id) return;
      prevPostId.current = postDetails.post.id;
      store.setPost(postDetails.post as any as SafePost);
      store.addFilesById((postDetails.filesById as RenderFilesById) || {});
      store.setCodeHtmlsById(postDetails.codeHtmlsById || {});
      store.setPaywallsByKey((postDetails.paywallsByKey as RenderPaywallsByKey) || {});
      store.setLockedPaywallsByKey(
        (postDetails.lockedPaywallsByKey as RenderLockedPaywallsByKey) || {},
      );
      return;
    }
    if (!postDetails) {
      prevPostId.current = null;
      store.setPost(null);
    }
  }, [postDetails?.post?.id]);

  // 초기화시 ref도 초기화
  const hydrationKey = useFeedStore((s) => s.hydrationKey);
  useEffect(() => {
    postsInitialized.current = false;
    prevPostId.current = null;
  }, [hydrationKey]);

  return store;
}
