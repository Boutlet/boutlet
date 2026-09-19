import { useEffect, useMemo, useSyncExternalStore } from 'react';

import {
  createExploreRecentSearchesStore,
  exploreRecentSearchesKey,
} from './explore-recent-searches';

export function useExploreRecentSearches(viewerId?: string | null) {
  const key = exploreRecentSearchesKey(viewerId);
  const store = useMemo(() => createExploreRecentSearchesStore(key), [key]);
  const queries = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) store.refresh();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, store]);
  return { queries, add: store.add, remove: store.remove, clear: store.clear };
}
