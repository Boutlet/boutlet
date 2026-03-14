/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef } from 'react';

import type { SafePostWithDocument } from '~/common/types/data.types';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useFeedStore } from '~/stores/use-feed-store';
// import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';
// import { useStreamStore } from '~/stores/use-stream-store';

// import useRootLoaderData from '../use-root-loader-data';

export default function useFeed() {
  const store = useFeedStore();
  // const sideBarStore = useSideBarStore();
  // const [language] = useLanguage();
  // const { user } = useRootLoaderData();

  const { posts: initialPosts } = useDefaultLoaderData();

  const draftInitialized = useRef(false);
  useEffect(() => {
    if (initialPosts && initialPosts instanceof Promise) {
      initialPosts
        .then((data) => {
          if (draftInitialized.current || !data.items) return;
          store.setPosts(data.items as any as SafePostWithDocument[]);
          store.setPostsCursor(data.cursor ?? null);
          store.setFilesById(data.filesById ?? {});
        })
        .catch((error) => console.error(error))
        .finally(() => {
          draftInitialized.current = true;
        });
    }
  }, [initialPosts]);

  return store;
}
