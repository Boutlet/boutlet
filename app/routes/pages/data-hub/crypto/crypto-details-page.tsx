import { useEffect, useState } from 'react';
import {
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { cryptoDetailsPageLoader } from '~/.server/controllers/data-hub/crypto.controller';
import { MIN } from '~/common/constants';
import { useExchangeRate } from '~/hooks/use-exchange-rate';
import useCryptoTickers from '~/hooks/use-tickers/use-crypto-tickers';
import { mergeMeta } from '~/lib/meta';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import CryptoDetails from './components/details/crypto-details';
import TickerSettingsSheet from './components/settings/ticker-settings-sheet';

export const loader = cryptoDetailsPageLoader;

export const shouldRevalidate = ({
  currentParams,
  nextParams,
}: ShouldRevalidateFunctionArgs) => {
  return currentParams.symbol !== nextParams.symbol;
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  if (!loaderData?.t) return [];
  const symbol = loaderData.crypto?.symbol;
  const title = symbol
    ? `${symbol} | ${loaderData.t.meta.title.replace('Crypto | ', '').replace('디지털자산 | ', '').replace('暗号資産 | ', '')}`
    : loaderData.t.meta.title;
  return mergeMeta({
    t: { ...loaderData.t, meta: { ...loaderData.t.meta, title } },
    matches,
  });
};

export default function CryptoDetailsPage() {
  const { crypto, tickers: promiseTickers } = useLoaderData<typeof loader>();
  const [initialTickers, setInitialTickers] = useState<WarehouseTicker[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setInitialTickers([]);
    Promise.resolve(promiseTickers as any)
      .then((data) => {
        if (cancelled || !data?.items) return;
        setInitialTickers(data.items as WarehouseTicker[]);
      })
      .catch((error) => console.error(error));
    return () => {
      cancelled = true;
    };
  }, [promiseTickers, crypto.symbol]);

  const { exchanges, changeExchanges, bookmarks, toggleBookmark } =
    useCryptoTickers(initialTickers);

  const { crank } = useExchangeRate();
  useEffect(() => {
    const timeId = setInterval(() => {
      crank();
    }, 1 * MIN);
    return () => clearInterval(timeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const root = document.getElementById('root');
    root?.scrollTo({ top: 0, behavior: 'instant' });
  }, [crypto.symbol]);

  return (
    <TickerSettingsSheet
      open={settingsOpen}
      setOpen={setSettingsOpen}
      exchanges={exchanges}
      changeExchanges={changeExchanges}
    >
      <CryptoDetails
        crypto={crypto}
        exchanges={exchanges}
        isBookmarked={bookmarks.includes(crypto.symbol)}
        toggleBookmark={toggleBookmark}
      />
    </TickerSettingsSheet>
  );
}
