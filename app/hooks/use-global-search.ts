import { useEffect, useState } from 'react';

import { formatQuery } from '~/lib/utils';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';
import type { loader } from '~/routes/apis/global-search';

import { useDebounce } from './use-debounce';
import useEasyFetcher from './use-easy-fetcher';

export default function useGlobalSearch() {
  const [text, setText] = useState('');
  const debounced = useDebounce(text, 1000);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setText(e.target.value);
  const handleClear = () => setText('');

  const [isMarketsLoading, setIsMarketsLoading] = useState(false);
  const [isCollectiblesLoading, setIsCollectiblesLoading] = useState(false);
  const [cryptoAssets, setCryptoAssets] = useState<CryptoAsset[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectibles, setCollectibles] = useState<Collectible[]>([]);

  const { fetcher, isLoading: isFetching } = useEasyFetcher<typeof loader>((data) => {
    if ('error' in data) return console.error(data.error.message);
    if (data.cryptoAssets instanceof Promise) {
      data.cryptoAssets.then((res) => {
        setIsMarketsLoading(false);
        if (res.items) setCryptoAssets(res.items);
        else setCryptoAssets([]);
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
      setCryptoAssets([]);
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
    cryptoAssets,
    collections,
    collectibles,
  };
}
