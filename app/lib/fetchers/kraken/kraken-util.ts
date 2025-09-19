import type { CommonCandleUnit } from '../common/types/types';
import type { KrakenCandleInterval } from './types/kraken-candle';

export const KRAKEN_API_URL = 'https://api.kraken.com';

export const checkKrakenError = (data: any) => {
  if (data.error && data.error.length > 0) {
    throw new Error(`Kraken API Error: ${data.error.join(', ')}`);
  }
};

export const candleUnitToKraken = (unit: CommonCandleUnit) => {
  let interval: KrakenCandleInterval;
  switch (unit) {
    case '1m':
      interval = 1;
      break;
    case '5m':
      interval = 5;
      break;
    case '15m':
      interval = 15;
      break;
    case '30m':
      interval = 30;
      break;
    case '1h':
      interval = 60;
      break;
    case '4h':
      interval = 240;
      break;
    case '1d':
      interval = 1440;
      break;
    case '1w':
      interval = 10080;
      break;
    default:
      throw new Error(`Unsupported candle unit: ${unit}`);
  }
  return interval;
};

export const krakenUnits: CommonCandleUnit[] = [
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
];
