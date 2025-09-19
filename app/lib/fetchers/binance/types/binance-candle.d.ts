export type BinanceCandleInterval =
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | '2h'
  | '4h'
  | '6h'
  | '8h'
  | '12h'
  | '1d'
  | '3d'
  | '1w'
  | '1M';

export type BinanceCandle = [
  number,
  string,
  string,
  string,
  string,
  string,
  number,
  string,
  number,
  string,
  string,
  string,
];
// [
//   Kline open time
//   Open price,
//   High price,
//   Low price,
//   Close price,
//   Volume,
//   Kline Close time,
//   Quote asset volume,
//   Number of trades,
//   Taker buy base asset volume,
//   Taker buy quote asset volume,
//   Ignore
// ]
