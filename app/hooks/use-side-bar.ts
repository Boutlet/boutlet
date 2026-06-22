/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useRef } from 'react';

import type { ChannelData, JoinedChannelPreview } from '~/common/types/data.types';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import useFeedLoaderData from '~/routes/layouts/hooks/use-feed-loader-data';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import { useDesktopQuery } from './use-media-query';
import useRootLoaderData from './use-root-loader-data';

export default function useSideBar(initialTab?: SideBarTab | null) {
  const { sideBar, feedChannels, selectedFeedChannel } = useRootLoaderData();
  const { joinedChannels: initialJoinedChannels } = useDefaultLoaderData();
  const { joinedChannels: initialFeedJoinedChannels } = useFeedLoaderData();
  const store = useSideBarStore();
  const { setFeedChannels, setFeedTab } = useFeedStore();
  const initialized = useRef(false); // useEffect 반복 실행 방지
  const isDesktop = useDesktopQuery();

  const isStoreHydrated = store.position !== null && store.width !== null;

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    // 초기값 설정 (데스크탑: 쿠키 탭, 모바일: initialTab이 있을 때만 열기)
    store.handleTabChange(isDesktop ? sideBar.tab : (initialTab ?? null), false);
    store.handleWidthChange(sideBar.width, false);
    store.handlePositionChange(sideBar.position, false);
    if (feedChannels && feedChannels.length > 0) {
      setFeedChannels(feedChannels as any as ChannelData[], false);
    }
    if (selectedFeedChannel) {
      setFeedTab(selectedFeedChannel, false);
    }
    if (initialJoinedChannels) {
      store.setJoinedChannels(initialJoinedChannels as JoinedChannelPreview[]);
    }
    if (initialFeedJoinedChannels) {
      store.setJoinedChannels(initialJoinedChannels as JoinedChannelPreview[]);
    }
  }, []);

  const tab = useMemo(() => {
    if (isStoreHydrated) return store.tab;
    return isDesktop ? sideBar.tab : (initialTab ?? null);
  }, [isStoreHydrated, store.tab, sideBar.tab, initialTab, isDesktop]);

  const width = useMemo(() => {
    if (isStoreHydrated) return store.width ?? sideBar.width;
    return sideBar.width;
  }, [isStoreHydrated, store.width, sideBar.width]);

  const position = useMemo(() => {
    if (isStoreHydrated) return store.position ?? sideBar.position;
    return sideBar.position;
  }, [isStoreHydrated, store.position, sideBar.position]);

  // 사이드바 탭 변경 시 피드 리스트일 때 스크롤 위치 저장
  // const feedStore = useFeedStore();
  const prevTab = useRef(store.tab);
  const toggleTabChange = (tab: SideBarTab, fetch?: boolean) => {
    // if (
    //   feedStore.scrollRef.current &&
    //   prevTab.current === SideBarTab.FEED &&
    //   !feedStore.post
    // ) {
    //   feedStore.setListScroll(feedStore.feedTab, feedStore.scrollRef.current.scrollTop);
    // }
    store.toggleTabChange(tab, fetch);
    prevTab.current = tab === prevTab.current ? null : tab;
  };
  const handleTabChange = (newTab: SideBarTab, fetch?: boolean) => {
    // if (
    //   feedStore.scrollRef.current &&
    //   prevTab.current === SideBarTab.FEED &&
    //   !feedStore.post
    // ) {
    //   feedStore.setListScroll(feedStore.feedTab, feedStore.scrollRef.current.scrollTop);
    // }
    store.handleTabChange(newTab, fetch);
    prevTab.current = newTab;
  };

  return {
    ...store,
    tab,
    width,
    position,
    toggleTabChange,
    handleTabChange,
  };
}
