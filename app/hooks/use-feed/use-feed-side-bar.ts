/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from 'react';

import type { SafePost } from '~/common/types/data.types';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type {
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useCryptoNewsStore } from '~/stores/use-crypto-news-store';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

export default function useFeedSideBar() {
  const store = useFeedStore();
  const cryptoNewsStore = useCryptoNewsStore();

  const {
    posts: initialPosts,
    selectedChannelPosts: initialChannelPosts,
    selectedChannelPinnedPosts: initialChannelPinnedPosts,
    postDetails,
    newsList: initialNews,
    newsDetails,
  } = useDefaultLoaderData();
  const { selectedFeedChannel } = useRootLoaderData();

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

  // * 선택된 채널 포스트 초기값 설정
  const channelPostsInitialized = useRef(false);
  useEffect(() => {
    if (
      !selectedFeedChannel ||
      !initialChannelPosts ||
      !(initialChannelPosts instanceof Promise)
    ) {
      return;
    }
    initialChannelPosts
      .then((data) => {
        if (channelPostsInitialized.current || !data.items) return;
        const fetchedPosts = data.items as any as SafePost[];
        const existingPosts =
          useFeedStore.getState().channelFeeds[selectedFeedChannel]?.posts ?? [];
        const fetchedIds = new Set(fetchedPosts.map((post) => post.id));
        const optimisticOnlyPosts = existingPosts.filter(
          (post) => !fetchedIds.has(post.id),
        );
        store.setChannelFeed(selectedFeedChannel, {
          posts: [...optimisticOnlyPosts, ...fetchedPosts],
          cursor: data.cursor ?? null,
          newPostsCount: null,
          loaded: true,
        });
        store.addFilesById(data.filesById || {});
        store.addCodeHtmlsByPostId(data.codeHtmlsByPostId || {});
        store.addPaywallsByPostId(data.paywallsByPostId || {});
        store.addLockedPaywallsByPostId(data.lockedPaywallsByPostId || {});
      })
      .catch((error) => console.error(error))
      .finally(() => {
        channelPostsInitialized.current = true;
      });
  }, [initialChannelPosts]);

  // * 선택된 채널 고정 포스트 초기값 설정
  const channelPinnedPostsInitialized = useRef(false);
  useEffect(() => {
    if (
      !selectedFeedChannel ||
      !initialChannelPinnedPosts ||
      !(initialChannelPinnedPosts instanceof Promise)
    ) {
      return;
    }
    initialChannelPinnedPosts
      .then((data) => {
        if (channelPinnedPostsInitialized.current || !data) return;
        store.setChannelFeed(selectedFeedChannel, {
          pinnedPosts: (data.items ?? []) as SafePost[],
          pinnedLoaded: true,
        });
        store.addFilesById(data.filesById || {});
        store.addCodeHtmlsByPostId(data.codeHtmlsByPostId || {});
        store.addPaywallsByPostId(data.paywallsByPostId || {});
        store.addLockedPaywallsByPostId(data.lockedPaywallsByPostId || {});
      })
      .catch((error) => console.error(error))
      .finally(() => {
        channelPinnedPostsInitialized.current = true;
      });
  }, [initialChannelPinnedPosts, selectedFeedChannel]);

  // * 포스트 상세 초기값 설정
  const prevPostId = useRef<string | null>(null);
  useEffect(() => {
    if (postDetails && prevPostId.current !== postDetails.post?.id) {
      prevPostId.current = postDetails.post?.id;
      store.setPost(postDetails.post as any as SafePost);
      store.addFilesById((postDetails.filesById as RenderFilesById) || {});
      store.setCodeHtmlsById(postDetails.codeHtmlsById || {});
      store.setPaywallsByKey((postDetails.paywallsByKey as RenderPaywallsByKey) || {});
      store.setLockedPaywallsByKey(
        (postDetails.lockedPaywallsByKey as RenderLockedPaywallsByKey) || {},
      );
      prevNewsId.current = null;
      cryptoNewsStore.setNewsDetails(null);
    }
    // if (!postDetails) {
    //   prevPostId.current = null;
    //   store.setPost(null);
    // }
  }, [postDetails]);

  // * 크립토 뉴스 리스트 초기값 설정
  const newsInitialized = useRef(false);
  useEffect(() => {
    if (initialNews && initialNews instanceof Promise) {
      initialNews
        .then((data) => {
          if (newsInitialized.current || !data.items) return;
          cryptoNewsStore.setNewsList(data.items as any);
          cryptoNewsStore.setNewsListCursor(data.cursor ?? null);
        })
        .catch((error) => console.error(error))
        .finally(() => {
          newsInitialized.current = true;
        });
    }
  }, [initialNews]);

  // * 크립토 뉴스 상세 초기값 설정
  const prevNewsId = useRef<string | null>(null);
  useEffect(() => {
    if (newsDetails && prevNewsId.current !== newsDetails.id) {
      prevNewsId.current = newsDetails.id;
      cryptoNewsStore.setNewsDetails(newsDetails);
      prevPostId.current = null;
      store.setPost(null);
    }
    if (!newsDetails) {
      prevNewsId.current = null;
      cryptoNewsStore.setNewsDetails(null);
    }
  }, [newsDetails]);

  // 포스트/뉴스 상세 변경된 경우 피드 열기
  const sideBarStore = useSideBarStore();
  useEffect(() => {
    if (store.post && sideBarStore.tab !== SideBarTab.FEED) {
      sideBarStore.handleTabChange(SideBarTab.FEED, false);
    } else if (newsDetails && sideBarStore.tab !== SideBarTab.FEED) {
      sideBarStore.handleTabChange(SideBarTab.FEED, false);
    }
  }, [store.post, newsDetails]);

  // 초기화시 ref도 초기화
  const hydrationKey = useFeedStore((s) => s.hydrationKey);
  useEffect(() => {
    channelPostsInitialized.current = false;
    channelPinnedPostsInitialized.current = false;
    newsInitialized.current = false;
    prevPostId.current = null;
    prevNewsId.current = null;
  }, [hydrationKey]);

  return store;
}
