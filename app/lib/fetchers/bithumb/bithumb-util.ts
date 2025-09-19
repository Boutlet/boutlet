import type { CommonCandleUnit } from '../common/types/types';
import type {
  BithumbCandleMinUnit,
  BithumbCandleTimeframe,
} from './types/bithumb-candle';

export const BITHUMB_API_URL = 'https://api.bithumb.com';

export const checkBithumbError = (data: any) => {
  if (data.error) {
    throw new Error(`bithumb API Error: [${data.error.name}] ${data.error.message}`);
  }
};

export const toBithumbMarket = (base: string, quote: string) => {
  return `${quote}-${base}`.toUpperCase();
};

export const candleUnitToBithumb = (unit: CommonCandleUnit) => {
  let timeframe: BithumbCandleTimeframe;
  let bithumbUnit: BithumbCandleMinUnit | null;
  switch (unit) {
    case '1m':
      timeframe = 'minutes';
      bithumbUnit = 1;
      break;
    case '3m':
      timeframe = 'minutes';
      bithumbUnit = 3;
      break;
    case '5m':
      timeframe = 'minutes';
      bithumbUnit = 5;
      break;
    case '10m':
      timeframe = 'minutes';
      bithumbUnit = 10;
      break;
    case '15m':
      timeframe = 'minutes';
      bithumbUnit = 15;
      break;
    case '30m':
      timeframe = 'minutes';
      bithumbUnit = 30;
      break;
    case '1h':
      timeframe = 'minutes';
      bithumbUnit = 60;
      break;
    case '4h':
      timeframe = 'minutes';
      bithumbUnit = 240;
      break;
    case '1d':
      timeframe = 'days';
      bithumbUnit = null;
      break;
    case '1w':
      timeframe = 'weeks';
      bithumbUnit = null;
      break;
    case '1M':
      timeframe = 'months';
      bithumbUnit = null;
      break;
    case '1y':
      timeframe = 'years';
      bithumbUnit = null;
      break;
    default:
      throw new Error(`Unsupported candle unit: ${unit}`);
  }
  return [timeframe, bithumbUnit] as [
    BithumbCandleTimeframe,
    BithumbCandleMinUnit | null,
  ];
};

export const bithumbUnits: CommonCandleUnit[] = [
  '1m',
  '5m',
  '10m',
  '30m',
  '1h',
  '4h',
  '1d',
];
