/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useRef } from 'react';
import { useRouteLoaderData } from 'react-router';

import type { loader } from '~/root';
import { useSideBarStore } from '~/stores/use-side-bar-store';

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

  return {
    ...store,
    tab,
    width,
    position,
  };
}
