import { useRouteLoaderData } from 'react-router';

import { Currency } from '~/common/config';
import type { loader } from '~/root';
import type { action } from '~/routes/apis/currency';

import useEasyFetcher from './use-easy-fetcher';

// * 통화 검증
export const isCurrency = (currency: Currency) =>
  Object.values(Currency).includes(currency);

export const useCurrency = () => {
  const { currency } = useRouteLoaderData<typeof loader>('root');
  const { fetcher, isLoading } = useEasyFetcher<typeof action>();
  const setCurrency = (currency: Currency) => {
    fetcher.submit({ currency }, { method: 'post', action: '/api/currency' });
  };
  return [currency as Currency, setCurrency, isLoading] as const;
};
