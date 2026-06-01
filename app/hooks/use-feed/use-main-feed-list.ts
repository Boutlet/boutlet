import { useEffect } from 'react';

import { useFeedStore } from '~/stores/use-feed-store';

export default function useMainFeedList(feedKey: string) {
  const setMainListFeedKey = useFeedStore((s) => s.setMainListFeedKey);

  useEffect(() => {
    setMainListFeedKey(feedKey);
    return () => setMainListFeedKey(null);
  }, [feedKey, setMainListFeedKey]);
}
