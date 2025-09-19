import { useRouteLoaderData } from 'react-router';

import type { loader } from '~/root';

export const useTickerSettings = () => {
  const { cryptoTicker } = useRouteLoaderData<typeof loader>('root');
  const setCryptoTicker = (newValue: typeof cryptoTicker) => {
    fetch('/api/crypto-ticker', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newValue),
    });
  };
  return [cryptoTicker, setCryptoTicker] as const;
};
