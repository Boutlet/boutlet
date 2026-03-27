/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type {
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

export default function useFeed() {
  const store = useFeedStore();
  const sideBarStore = useSideBarStore();

  const { posts: initialPosts, postDetails } = useDefaultLoaderData();

  // * 포스트 리스트 초기값 설정
  const postsInitialized = useRef(false);
  useEffect(() => {
    if (initialPosts && initialPosts instanceof Promise) {
      initialPosts
        .then((data) => {
          if (postsInitialized.current || !data.items) return;
          store.setPosts(data.items as any as SafePost[]);
          store.setPostsCursor(data.cursor ?? null);
          store.addFilesById(data.filesById || {});
          store.setCodeHtmlsByPostId(data.codeHtmlsByPostId || {});
          store.setPaywallsByPostId(data.paywallsByPostId || {});
          store.setLockedPaywallsByPostId(data.lockedPaywallsByPostId || {});
        })
        .catch((error) => console.error(error))
        .finally(() => {
          postsInitialized.current = true;
        });
    }
  }, [initialPosts]);

  // * 포스트 상세 초기값 설정
  useEffect(() => {
    if (postDetails && store.post?.id !== postDetails.post?.id) {
      store.setPost(postDetails.post as any as SafePost);
      store.addFilesById((postDetails.filesById as RenderFilesById) || {});
      store.setCodeHtmlsById(postDetails.codeHtmlsById || {});
      store.setPaywallsByKey((postDetails.paywallsByKey as RenderPaywallsByKey) || {});
      store.setLockedPaywallsByKey(
        (postDetails.lockedPaywallsByKey as RenderLockedPaywallsByKey) || {},
      );
    }
  }, [postDetails]);

  // 포스트 상세 변경된 경우 피드 열기
  useEffect(() => {
    if (store.post && sideBarStore.tab !== SideBarTab.FEED) {
      sideBarStore.handleTabChange(SideBarTab.FEED, false);
    }
  }, [store.post]);

  return store;
}
