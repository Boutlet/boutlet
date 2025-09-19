export type CoinbaseCandle = [number, number, number, number, number, number];
// [ time, low, high, open, close, volume ]

export interface CoinbaseV3Candle {
  start: string; // unix seconds
  low: string;
  high: string;
  open: string;
  close: string;
  volume: string;
}

export type CoinbaseGranularity = 60 | 300 | 900 | 3600 | 21600 | 86400;
// 60, 300, 900, 3600, 21600, 86400 seconds

export type CoinbaseV3Granularity =
  | 'ONE_MINUTE'
  | 'FIVE_MINUTE'
  | 'FIFTEEN_MINUTE'
  | 'THIRTY_MINUTE'
  | 'ONE_HOUR'
  | 'TWO_HOUR'
  | 'FOUR_HOUR'
  | 'SIX_HOUR'
  | 'ONE_DAY';
