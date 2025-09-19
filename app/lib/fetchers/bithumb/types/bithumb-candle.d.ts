export type BithumbCandleTimeframe =
  | 'seconds'
  | 'minutes'
  | 'days'
  | 'weeks'
  | 'months'
  | 'years';

export type BithumbCandleMinUnit = 1 | 3 | 5 | 10 | 15 | 30 | 60 | 240;

export interface BithumbCandle {
  market: string;
  candle_date_time_utc: string;
  candle_date_time_kst: string;
  opening_price: number;
  high_price: number;
  low_price: number;
  trade_price: number;
  timestamp: number;
  candle_acc_trade_price: number;
  candle_acc_trade_volume: number;
  first_day_of_period?: string;
  unit?: number;
  prev_closing_price?: number;
  change_price?: number;
  change_rate?: number;
}
