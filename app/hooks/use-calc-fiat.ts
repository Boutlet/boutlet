import { useCallback } from 'react';

import { Currency } from '~/common/config';

import { useExchangeRate } from './use-exchange-rate';

export default function useCalcFiat() {
  const { rates } = useExchangeRate();

  const calcFiat = useCallback(
    (value: number, currency: Currency, quote: string) => {
      let price: number;
      if (currency === Currency.KRW) {
        switch (quote) {
          case 'USD':
            price = value * rates.usdKrw;
            break;
          case 'EUR':
            price = value * rates.eurKrw;
            break;
          case 'GBP':
            price = value * rates.gbpKrw;
            break;
          case 'JPY':
            price = value * rates.jpyKrw;
            break;
          case 'CNY':
            price = value * rates.cnyKrw;
            break;
          case 'BTC':
          case 'WBTC':
            price = value * rates.btcKrw;
            break;
          case 'ETH':
          case 'WETH':
          case 'BETH':
            price = value * rates.ethKrw;
            break;
          case 'USDT':
            price = value * rates.usdtKrw;
            break;
          case 'USDC':
            price = value * rates.usdcKrw;
            break;
          case 'KRW':
          default:
            price = value;
            break;
        }
      } else {
        switch (quote) {
          case 'EUR':
            price = value * rates.eurUsd;
            break;
          case 'GBP':
            price = value * rates.gbpUsd;
            break;
          case 'JPY':
            price = value * rates.jpyUsd;
            break;
          case 'CNY':
            price = value * rates.cnyUsd;
            break;
          case 'KRW':
            price = value * rates.krwUsd;
            break;
          case 'BTC':
            price = value * rates.btcUsd;
            break;
          case 'ETH':
            price = value * rates.ethUsd;
            break;
          case 'USDT':
            price = value * rates.usdtUsd;
            break;
          case 'USDC':
          case 'USD':
          default:
            price = value;
            break;
        }
      }
      return price;
    },
    [rates],
  );

  return calcFiat;
}
