export type BitbankCandleType =
  | '1min'
  | '5min'
  | '15min'
  | '30min'
  | '1hour'
  | '4hour'
  | '8hour'
  | '12hour'
  | '1day'
  | '1week'
  | '1month';

export type BitbankCandle = [string, string, string, string, string, number];
