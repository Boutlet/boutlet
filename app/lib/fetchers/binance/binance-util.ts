import type { CommonCandleUnit } from '../common/types/types';
import type { BinanceCandleInterval } from './types/binance-candle';

export const BINANCE_API_URL = 'https://api.binance.com';

export const checkBinanceError = (data: any) => {
  if (data.msg) {
    throw new Error(`Binance API Error: ${data.msg}`);
  }
};

export const candleUnitToBinance = (unit: CommonCandleUnit) => {
  let granularity: BinanceCandleInterval;
  switch (unit) {
    case '1m':
      granularity = '1m';
      break;
    case '3m':
      granularity = '3m';
      break;
    case '5m':
      granularity = '5m';
      break;
    case '15m':
      granularity = '15m';
      break;
    case '30m':
      granularity = '30m';
      break;
    case '1h':
      granularity = '1h';
      break;
    case '2h':
      granularity = '2h';
      break;
    case '4h':
      granularity = '4h';
      break;
    case '6h':
      granularity = '6h';
      break;
    case '8h':
      granularity = '8h';
      break;
    case '12h':
      granularity = '12h';
      break;
    case '1d':
      granularity = '1d';
      break;
    case '3d':
      granularity = '3d';
      break;
    case '1w':
      granularity = '1w';
      break;
    case '1M':
      granularity = '1M';
      break;
    default:
      throw new Error(`Unsupported candle unit: ${unit}`);
  }
  return granularity;
};

export const binanceUnits: CommonCandleUnit[] = [
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
];
