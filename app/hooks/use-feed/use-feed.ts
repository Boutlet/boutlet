/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from 'react';

import { bts } from '~/lib/utils';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import type { ClientSocial } from './types/feed';

export default function useFeed() {
  const store = useFeedStore();
  const sideBarStore = useSideBarStore();

  // 피드 상세
  const { social, news: initialNews } = useDefaultLoaderData();
  const socialInitialized = useRef(false); // useEffect 반복 실행 방지
  useEffect(() => {
    if (social instanceof Promise) {
      socialInitialized.current = false;
      social
        .then((data) => {
          if (!socialInitialized.current) {
            store.handleSocialChange(data as ClientSocial);
            socialInitialized.current = true;
          }
        })
        .catch((error) => console.error(error));
    } else {
      store.handleSocialChange(social as ClientSocial);
      socialInitialized.current = true;
    }
  }, [social]);

  // 피드 상세 변경된 경우 피드 열기
  useEffect(() => {
    if (
      store.social &&
      store.prevSocialId !== bts(store.social._id) &&
      sideBarStore.tab !== SideBarTab.FEED
    ) {
      sideBarStore.handleTabChange(SideBarTab.FEED, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.social]);

  // 뉴스
  const newsInitialized = useRef(false); // useEffect 반복 실행 방지
  useEffect(() => {
    if (initialNews instanceof Promise) {
      initialNews
        .then((data) => {
          if (!newsInitialized.current && data.items) {
            store.setNews(data.items as ClientSocial[]);
            store.setNewsCursor(data.cursor || null);
            newsInitialized.current = true;
          }
        })
        .catch((error) => console.error(error));
    }
  }, [initialNews]);

  useEffect(() => {
    // console.log('store.newsCursor', store.newsCursor);
  }, [store.newsCursor]);

  return store;
}
