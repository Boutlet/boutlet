import { createContext, use, useState } from 'react';

import type { loader } from '~/routes/apis/exchange-rate';

import useEasyFetcher from './use-easy-fetcher';

const DEFAULT_RATES = {
  eurUsd: 1.1,
  gbpUsd: 1.25,
  jpyUsd: 0.0075,
  krwUsd: 0.00075,
  cnyUsd: 0.14,
  usdKrw: 1350,
  eurKrw: 1450,
  gbpKrw: 1700,
  jpyKrw: 1.0,
  cnyKrw: 190,
  usdJpy: 130,
  eurJpy: 145,
  gbpJpy: 160,
  krwJpy: 0.0095,
  cnyJpy: 19,
  btcUsd: 117000,
  ethUsd: 4800,
  usdtUsd: 0.999,
  usdtKrw: 1350,
  usdcKrw: 1350,
  btcKrw: 160000000,
  ethKrw: 6600000,
  daiJpy: 130,
  btcJpy: 18000000,
  ethJpy: 1300000,
};

type ExchangeRateContextType = {
  rates: {
    eurUsd: number;
    gbpUsd: number;
    jpyUsd: number;
    krwUsd: number;
    cnyUsd: number;
    usdKrw: number;
    eurKrw: number;
    gbpKrw: number;
    jpyKrw: number;
    cnyKrw: number;
    usdJpy: number;
    eurJpy: number;
    gbpJpy: number;
    krwJpy: number;
    cnyJpy: number;
    btcUsd: number;
    ethUsd: number;
    usdtUsd: number;
    usdtKrw: number;
    usdcKrw: number;
    btcKrw: number;
    ethKrw: number;
    daiJpy: number;
    btcJpy: number;
    ethJpy: number;
  };
  crank: () => void;
};

export const ExchangeRateContext = createContext<ExchangeRateContextType | undefined>(
  undefined,
);

ExchangeRateContext.displayName = 'ExchangeRateContext';

export interface ExchangeRateProviderProps {
  children: React.ReactNode;
  initialRates?: ExchangeRateContextType['rates'];
}

export const ExchangeRateProvider = ({
  children,
  initialRates,
}: ExchangeRateProviderProps) => {
  const [rates, setRates] = useState<ExchangeRateContextType['rates']>(() => {
    if (initialRates) {
      return { ...DEFAULT_RATES, ...initialRates };
    }
    return DEFAULT_RATES;
  });

  const { fetcher, isLoading } = useEasyFetcher<typeof loader>((data) => {
    if (data.message) return console.error(data.message);
    setRates(data);
  });

  const crank = () => {
    if (isLoading) return;
    fetcher.load('/api/exchange-rate');
  };

  // ? Crank 인터벌은 각 페이지에서 필요에 따라 구현
  // const timeId = useRef<NodeJS.Timeout | null>(null);
  // useEffect(() => {
  //   if (timeId.current) clearTimeout(timeId.current);
  //   timeId.current = setInterval(() => {
  //     crank();
  //   }, 10 * SEC);
  //   return () => {
  //     if (timeId.current) clearInterval(timeId.current);
  //   };
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, []);

  return (
    <ExchangeRateContext.Provider value={{ rates, crank }}>
      {children}
    </ExchangeRateContext.Provider>
  );
};

export const useExchangeRate = () => {
  const context = use(ExchangeRateContext);

  if (context === undefined) {
    throw new Error('useExchangeRate must be used within an ExchangeRateProvider');
  }

  return context;
};
