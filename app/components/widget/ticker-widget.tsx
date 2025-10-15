import { useEffect, useState } from 'react';

import { OrderBy } from '~/common/constants';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { formatQuery } from '~/lib/utils';
import type { loader } from '~/routes/apis/markets/asset-stat-list';
import GlobalCryptoItem from '~/routes/layouts/components/header/components/global-search/components/global-crypto-item';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

interface Props {
  symbol: string;
}

export default function TickerWidget({ symbol }: Props) {
  const [crypto, setCrypto] = useState<ClientAssetStat>(null);
  const { fetcher } = useEasyFetcher<typeof loader>((data) => {
    if (data.message) return console.error(data.message);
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

  return (
    <div className="max-w-[250px]">
      {crypto ? (
        <GlobalCryptoItem
          asset={crypto?.asset}
          assetStat={crypto}
          orderBy={OrderBy.VOLUME}
          onClick={(e) => e.stopPropagation()}
        />
      ) : null}
    </div>
  );
}
