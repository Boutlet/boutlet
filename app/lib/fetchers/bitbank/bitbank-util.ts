import type { CommonCandleUnit } from '../common/types/types';
import type { BitbankCandleType } from './types/bitbank-ticker';

export const BITBANK_API_URL = 'https://public.bitbank.cc';

export const checkBitbankError = (data: any) => {
  if (data.success === 0) {
    throw new Error(`Bitbank API Error: [${data.data.code}] ${data.error_msg}`);
  }
};

export const candleUnitToBitbank = (unit: CommonCandleUnit) => {
  let interval: BitbankCandleType;
  switch (unit) {
    case '1m':
      interval = '1min';
      break;
    case '5m':
      interval = '5min';
      break;
    case '15m':
      interval = '15min';
      break;
    case '30m':
      interval = '30min';
      break;
    case '1h':
      interval = '1hour';
      break;
    case '4h':
      interval = '4hour';
      break;
    case '8h':
      interval = '8hour';
      break;
    case '12h':
      interval = '12hour';
      break;
    case '1d':
      interval = '1day';
      break;
    case '1w':
      interval = '1week';
      break;
    case '1M':
      interval = '1month';
      break;
    default:
      throw new Error(`Unsupported candle unit: ${unit}`);
  }
  return interval;
};

export const bitbankUnits: CommonCandleUnit[] = [
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
];
