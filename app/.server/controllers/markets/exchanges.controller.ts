import type { LoaderFunctionArgs } from 'react-router';

import { validateSearchParams } from '~/.server/lib/utils';
import {
  type CandleListLoader,
  candleListLoaderSchema,
  type TickerListLoader,
  tickerListLoaderSchema,
} from '~/.server/schemas/exchanges';
import { getCandles } from '~/.server/services/exchanges/candles.service';
import { findTickers } from '~/.server/services/exchanges/tickers.service';

export const tickerListLoader = async ({ request }: LoaderFunctionArgs) => {
  const { exchanges, markets, type, pairs, bases, quotes } =
    validateSearchParams<TickerListLoader>(request, tickerListLoaderSchema);
  return findTickers({
    exchanges,
    markets,
    type,
    pairs,
    bases,
    quotes,
    lastPriceMin: 0.0000001,
  });
};

export const candleListLoader = async ({ request }: LoaderFunctionArgs) => {
  const { exchange, base, quote, unit, limit } = validateSearchParams<CandleListLoader>(
    request,
    candleListLoaderSchema,
  );
  return getCandles({
    exchange,
    base,
    quote,
    unit,
    limit,
  });
};
