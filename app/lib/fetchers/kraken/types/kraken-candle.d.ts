export type KrakenCandleInterval = 1 | 5 | 15 | 30 | 60 | 240 | 1440 | 10080 | 21600;

export type KrakenCandle = [
  time: number, // unix sec
  open: string,
  high: string,
  low: string,
  close: string,
  vwap: string,
  volume: string,
  count: number,
];
