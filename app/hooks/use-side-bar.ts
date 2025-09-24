/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useRef } from 'react';
import { useRouteLoaderData } from 'react-router';

import type { ClientSocial } from '~/common/types';
import { bts } from '~/lib/utils';
import type { loader } from '~/root';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

export default function useSideBar() {
  const { sideBar } = useRouteLoaderData<typeof loader>('root');
  const store = useSideBarStore();
  const initialized = useRef(false); // useEffect 반복 실행 방지

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    store.handleTabChange(sideBar.tab, false);
    store.handleWidthChange(sideBar.width, false);
    store.handlePositionChange(sideBar.position, false);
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

  // 피드 상세
  const { social: socialPromise } = useDefaultLoaderData();
  const socialInitialized = useRef(false); // useEffect 반복 실행 방지
  useEffect(() => {
    if (socialPromise instanceof Promise) {
      socialInitialized.current = false;
      socialPromise
        .then((data) => {
          if (!socialInitialized.current) {
            store.handleSocialChange(data as ClientSocial);
            socialInitialized.current = true;
          }
        })
        .catch((error) => console.error(error));
    }
  }, [socialPromise]);

  // 피드 상세 변경된 경우 피드 열기
  useEffect(() => {
    if (
      store.social &&
      store.prevSocialId !== bts(store.social._id) &&
      tab !== SideBarTab.FEED
    ) {
      store.handleTabChange(SideBarTab.FEED, false);
    } else if (!tab) {
      store.handleTabChange(SideBarTab.FEED, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.social]);

  return {
    ...store,
    tab,
    width,
    position,
  };
}
