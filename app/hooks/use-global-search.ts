import { useEffect, useState } from 'react';

import { formatQuery } from '~/lib/utils';
import type { loader } from '~/routes/apis/global-search';
import type { ClientCollection } from '~/routes/pages/collectibles/types/collections';
import type { ClientCollectible } from '~/routes/pages/collectibles/types/discover';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

import { useDebounce } from './use-debounce';
import useEasyFetcher from './use-easy-fetcher';

// export type ClientAssetWithTicker = Awaited<
//   Exclude<Awaited<ReturnType<typeof loader>>, Response>['assetWithTickers']
// >['items'][number];

export default function useGlobalSearch() {
  const [text, setText] = useState('');
  const debounced = useDebounce(text, 1000);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setText(e.target.value);
  const handleClear = () => setText('');

  const [isMarketsLoading, setIsMarketsLoading] = useState(false);
  const [isCollectiblesLoading, setIsCollectiblesLoading] = useState(false);
  const [assetStats, setAssetStats] = useState<ClientAssetStat[]>([]);
  const [collections, setCollections] = useState<ClientCollection[]>([]);
  const [collectibles, setCollectibles] = useState<ClientCollectible[]>([]);

  const { fetcher, isLoading: isFetching } = useEasyFetcher<typeof loader>((data) => {
    if (data.assetStats instanceof Promise) {
      data.assetStats.then((res) => {
        setIsMarketsLoading(false);
        if (res.items) setAssetStats(res.items);
        else setAssetStats([]);
      });
    }
    if (data.collections instanceof Promise) {
      data.collections.then((res) => {
        setIsCollectiblesLoading(false);
        if (res.items) setCollections(res.items);
        else setCollections([]);
      });
    }
    if (data.collectibles instanceof Promise) {
      data.collectibles.then((res) => {
        setIsCollectiblesLoading(false);
        if (res.items) setCollectibles(res.items);
        else setCollectibles([]);
      });
    }
  });

  useEffect(() => {
    if (debounced) {
      setIsMarketsLoading(true);
      setIsCollectiblesLoading(true);
      fetcher.load(`/api/global-search?${formatQuery({ keyword: debounced })}`);
    } else {
      setAssetStats([]);
      setCollections([]);
      setCollectibles([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return {
    text,
    debounced,
    handleChange,
    handleClear,
    isMarketsLoading,
    isCollectiblesLoading,
    isFetching,
    assetStats,
    collections,
    collectibles,
  };
}
