import type { ExchangeType } from '~/common/constants';

export interface ExchangeSlot {
  slot: number | null;
  status: 'idle' | 'open' | 'closed';
}

export interface ExchangeSlotStore {
  [key: string]: ExchangeSlot;
}

export interface Ticker {
  market: string;
  exchange: string;
  type: ExchangeType;
  pair: string;
  base: string;
  quote: string;
  openPrice?: number;
  prevPrice?: number;
  lastPrice: number;
  lastPriceChange?: number;
  lastPriceChangePercent: number;
  volume24h: number;
  volumeQuote24h: number;
  time?: number;
}

export interface TickerStore {
  [pair: string]: Ticker;
}
