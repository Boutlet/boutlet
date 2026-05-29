/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from 'react';

import type { JoinedChannelPreview } from '~/common/types/data.types';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

export default function useSideMenu() {
  const { joinedChannels: initialJoinedChannels } = useDefaultLoaderData();
  const store = useSideMenuStore();
  const initialized = useRef(false); // useEffect 반복 실행 방지

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    if (initialJoinedChannels) {
      store.setJoinedChannels(initialJoinedChannels as JoinedChannelPreview[]);
    }
  }, []);

  return store;
}
