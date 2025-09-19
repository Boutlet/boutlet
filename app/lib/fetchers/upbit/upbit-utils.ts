import type { CommonCandleUnit } from '../common/types/types';
import type { UpbitCandleMinUnit, UpbitCandleTimeframe } from './types/upbit-candle';

export const UPBIT_API_URL = 'https://api.upbit.com';

export const checkUpbitError = (data: any) => {
  if (data.error) {
    throw new Error(`Upbit API Error: [${data.error.name}] ${data.error.message}`);
  }
};

export const toUpbitMarket = (base: string, quote: string) => {
  return `${quote}-${base}`.toUpperCase();
};

export const candleUnitToUpbit = (unit: CommonCandleUnit) => {
  let timeframe: UpbitCandleTimeframe;
  let upbitUnit: UpbitCandleMinUnit | null;
  switch (unit) {
    case '1m':
      timeframe = 'minutes';
      upbitUnit = 1;
      break;
    case '3m':
      timeframe = 'minutes';
      upbitUnit = 3;
      break;
    case '5m':
      timeframe = 'minutes';
      upbitUnit = 5;
      break;
    case '10m':
      timeframe = 'minutes';
      upbitUnit = 10;
      break;
    case '15m':
      timeframe = 'minutes';
      upbitUnit = 15;
      break;
    case '30m':
      timeframe = 'minutes';
      upbitUnit = 30;
      break;
    case '1h':
      timeframe = 'minutes';
      upbitUnit = 60;
      break;
    case '4h':
      timeframe = 'minutes';
      upbitUnit = 240;
      break;
    case '1d':
      timeframe = 'days';
      upbitUnit = null;
      break;
    case '1w':
      timeframe = 'weeks';
      upbitUnit = null;
      break;
    case '1M':
      timeframe = 'months';
      upbitUnit = null;
      break;
    case '1y':
      timeframe = 'years';
      upbitUnit = null;
      break;
    default:
      throw new Error(`Unsupported candle unit: ${unit}`);
  }
  return [timeframe, upbitUnit] as [UpbitCandleTimeframe, UpbitCandleMinUnit | null];
};

export const upbitUnits: CommonCandleUnit[] = [
  '1m',
  '5m',
  '10m',
  '30m',
  '1h',
  '4h',
  '1d',
];
