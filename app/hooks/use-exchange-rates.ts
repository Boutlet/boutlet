import { useRouteLoaderData } from 'react-router';

import { EMPTY_EXCHANGE_RATES, type ExchangeRates } from '~/lib/currency/exchange-rates';
import type { loader } from '~/root';

/** Root loader shares one validated FX snapshot across market rows and other consumers. */
export function useExchangeRates(): ExchangeRates {
  return useRouteLoaderData<typeof loader>('root')?.exchangeRates ?? EMPTY_EXCHANGE_RATES;
}
