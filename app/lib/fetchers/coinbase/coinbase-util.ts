import type { CommonCandleUnit } from '../common/types/types';
import type { CoinbaseGranularity, CoinbaseV3Granularity } from './types/coinbase-candle';

export const COINBASE_API_URL = 'https://api.exchange.coinbase.com';
export const COINBASE_V3_API_URL = 'https://api.coinbase.com';

export const checkCoinbaseError = (data: any) => {
  if (data.message) {
    throw new Error(`Coinbase API Error: ${data.error.message}`);
  }
};

export const candleUnitToCoinbase = (unit: CommonCandleUnit) => {
  let granularity: CoinbaseGranularity;
  switch (unit) {
    case '1m':
      granularity = 60;
      break;
    case '5m':
      granularity = 300;
      break;
    case '15m':
      granularity = 900;
      break;
    case '1h':
      granularity = 3600;
      break;
    case '6h':
      granularity = 21600;
      break;
    case '1d':
      granularity = 86400;
      break;
    default:
      throw new Error(`Unsupported candle unit: ${unit}`);
  }
  return granularity;
};

export const candleUnitToCoinbaseV3 = (unit: CommonCandleUnit) => {
  let granularity: CoinbaseV3Granularity;
  switch (unit) {
    case '1m':
      granularity = 'ONE_MINUTE';
      break;
    case '5m':
      granularity = 'FIVE_MINUTE';
      break;
    case '15m':
      granularity = 'FIFTEEN_MINUTE';
      break;
    case '30m':
      granularity = 'THIRTY_MINUTE';
      break;
    case '1h':
      granularity = 'ONE_HOUR';
      break;
    case '2h':
      granularity = 'TWO_HOUR';
      break;
    case '4h':
      granularity = 'FOUR_HOUR';
      break;
    case '6h':
      granularity = 'SIX_HOUR';
      break;
    case '1d':
      granularity = 'ONE_DAY';
      break;
    default:
      throw new Error(`Unsupported candle unit: ${unit}`);
  }
  return granularity;
};

export const coinbaseV3Units: CommonCandleUnit[] = [
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
];
