export type OkxCandleInterval =
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '1H'
  | '2H'
  | '4H'
  | '6H'
  | '12H'
  | '1D'
  | '2D'
  | '3D'
  | '1W'
  | '1M'
  | '3M';

export type OkxCandle = [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];
// [
//   Start time of the candle
//   Open price,
//   High price,
//   Low price,
//   Close price,
//   Volume,
//   Volume CCY,
//   Volume CCY Quote,
//   confirm
// ]
