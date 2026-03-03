/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useEffect, useMemo, useState } from 'react';

import { AssetType, OrderBy } from '~/common/constants';
import type { ClientAssetStat } from '~/common/types/client-data.types';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { formatQuery } from '~/lib/utils';
import type { loader } from '~/routes/apis/markets/asset-stat-list';

import GlobalCryptoItem from '../global/global-crypto-item';
import GlobalCryptoSkeleton from '../global/global-crypto-skeleton';
import GlobalStableItem from '../global/global-stable-item';

interface Props {
  symbol: string;
}

export default function TickerWidget({ symbol }: Props) {
  const [crypto, setCrypto] = useState<ClientAssetStat>(null);
  const { fetcher } = useEasyFetcher<typeof loader>((data) => {
    if ('error' in data) return console.error(data.error.message);
    if (data.items.length > 0) {
      setCrypto(data.items[0]);
    }
  });
  useEffect(() => {
    if (symbol) {
      fetcher.load(
        `/api/markets/asset-stats?${formatQuery({ symbols: [symbol], orderBy: OrderBy.VOLUME })}`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);
  const isStablecoin = useMemo(() => {
    return crypto?.asset?.types?.includes(AssetType.STABLE) ? true : false;
  }, [crypto]);

  return (
    <div className="max-w-[250px]" onClick={(e) => e.stopPropagation()}>
      {crypto ? (
        isStablecoin ? (
          <GlobalStableItem
            asset={crypto?.asset}
            assetStat={crypto}
            orderBy={OrderBy.VOLUME}
          />
        ) : (
          <GlobalCryptoItem
            asset={crypto?.asset}
            assetStat={crypto}
            orderBy={OrderBy.VOLUME}
          />
        )
      ) : (
        <GlobalCryptoSkeleton />
      )}
    </div>
  );
}
