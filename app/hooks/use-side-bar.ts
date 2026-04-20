/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useRef } from 'react';
import { useRouteLoaderData } from 'react-router';

import type { ChannelPreview } from '~/common/types/data.types';
import type { loader } from '~/root';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import { useDesktopQuery } from './use-media-query';

export default function useSideBar() {
  const { sideBar, feedChannels, selectedFeedChannel } =
    useRouteLoaderData<typeof loader>('root');
  const store = useSideBarStore();
  const { setFeedChannels, setFeedTab } = useFeedStore();
  const initialized = useRef(false); // useEffect 반복 실행 방지
  const isDesktop = useDesktopQuery();

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    // 초기값 설정 (데스크탑 아닌 경우 초기 탭 종료)
    store.handleTabChange(isDesktop ? sideBar.tab : null, false);
    store.handleWidthChange(sideBar.width, false);
    store.handlePositionChange(sideBar.position, false);
    if (feedChannels && feedChannels.length > 0) {
      setFeedChannels(feedChannels as any as ChannelPreview[], false);
    }
    if (selectedFeedChannel) {
      setFeedTab(selectedFeedChannel, false);
    }
  }, []);

  const tab = useMemo(() => {
    return store.position !== null ? store.tab : sideBar.tab;
  }, [store.position, store.tab]);

  const width = useMemo(() => {
    return store.position !== null ? store.width : sideBar.width;
  }, [store.position, store.width]);

  const position = useMemo(() => {
    return store.position !== null ? store.position : sideBar.position;
  }, [store.position, sideBar.position]);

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
