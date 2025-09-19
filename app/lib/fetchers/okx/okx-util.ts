import type { CommonCandleUnit } from '../common/types/types';
import type { OkxCandleInterval } from './types/okx-candle';

export const OKX_API_URL = 'https://www.okx.com';

export const checkOkxError = (data: any) => {
  if (data.code !== '0') {
    if (data.data && Array.isArray(data.data) && data.data.length > 0) {
      throw new Error(data.data[0].sMsg || data.msg);
    }
    throw new Error(data.msg);
  }
};

export const candleUnitToOkx = (unit: CommonCandleUnit) => {
  let interval: OkxCandleInterval;
  switch (unit) {
    case '1m':
      interval = '1m';
      break;
    case '3m':
      interval = '3m';
      break;
    case '5m':
      interval = '5m';
      break;
    case '15m':
      interval = '15m';
      break;
    case '30m':
      interval = '30m';
      break;
    case '1h':
      interval = '1H';
      break;
    case '2h':
      interval = '2H';
      break;
    case '4h':
      interval = '4H';
      break;
    case '6h':
      interval = '6H';
      break;
    case '12h':
      interval = '12H';
      break;
    case '1d':
      interval = '1D';
      break;
    case '1w':
      interval = '1W';
      break;
    case '1M':
      interval = '1M';
      break;
    default:
      throw new Error(`Unsupported candle unit: ${unit}`);
  }
  return interval;
};

export const okxUnits: CommonCandleUnit[] = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'];
