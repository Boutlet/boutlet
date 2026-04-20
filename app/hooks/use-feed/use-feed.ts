/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type {
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useCryptoNewsStore } from '~/stores/use-crypto-news-store';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

export default function useFeed() {
  const store = useFeedStore();
  const sideBarStore = useSideBarStore();
  const cryptoNewsStore = useCryptoNewsStore();

  const {
    posts: initialPosts,
    postDetails,
    newsList: initialNews,
    newsDetails,
  } = useDefaultLoaderData();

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

  // * 크립토 뉴스 리스트 초기값 설정
  const newsInitialized = useRef(false);
  useEffect(() => {
    if (initialNews && initialNews instanceof Promise) {
      initialNews
        .then((data) => {
          if (newsInitialized.current || !data.items) return;
          cryptoNewsStore.setNewsList(data.items);
          cryptoNewsStore.setNewsListCursor(data.cursor ?? null);
        })
        .catch((error) => console.error(error))
        .finally(() => {
          newsInitialized.current = true;
        });
    }
  }, [initialNews]);

  // * 크립토 뉴스 상세 초기값 설정
  useEffect(() => {
    if (newsDetails && cryptoNewsStore.newsDetails?.id !== newsDetails.social.id) {
      cryptoNewsStore.setNewsDetails(newsDetails.social);
    }
  }, [newsDetails]);

  // 포스트 상세 변경된 경우 피드 열기
  useEffect(() => {
    if (store.post && sideBarStore.tab !== SideBarTab.FEED) {
      sideBarStore.handleTabChange(SideBarTab.FEED, false);
    }
  }, [store.post]);

  return store;
}
