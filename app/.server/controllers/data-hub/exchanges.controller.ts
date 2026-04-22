import type { LoaderFunctionArgs } from 'react-router';

import { handleServerError, toJson, validateSearchParams } from '~/.server/lib/utils';
import {
  type CandleListLoader,
  candleListLoaderSchema,
  type TickerListLoader,
  tickerListLoaderSchema,
} from '~/.server/schemas/exchanges';
import { getCandles } from '~/.server/services/exchanges/candles.service';
import {
  findTickers,
  getAllExchangeRates,
} from '~/.server/services/exchanges/tickers.service';

export const exchangeRateLoader = async () => {
  try {
    const rates = await getAllExchangeRates();
    return toJson(rates);
  } catch (error) {
    return handleServerError(error);
  }
};

export const tickerListLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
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
  } catch (error) {
    return handleServerError(error);
  }
};

export const candleListLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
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
  } catch (error) {
    return handleServerError(error);
  }
};
