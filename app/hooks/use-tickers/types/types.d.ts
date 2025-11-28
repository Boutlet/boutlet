import type { ExchangeType } from '~/common/constants';

export interface ExchangeSlot {
  slot: number | null;
  status: 'idle' | 'open' | 'closed';
}

export interface ExchangeSlotStore {
  [key: string]: ExchangeSlot;
}

// 레거시 버전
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

// 레거시 버전
export interface TickerStore {
  [pair: string]: Ticker;
}

// 프록시 스트림 티커 데이터
export interface TickerData {
  market: string;
  exchange: Exchange;
  type: ExchangeType;
  pair: string; // e.g. BTC-USD
  base: string; // e.g. BTC
  quote: string; // e.g. USD
  prevPrice?: number; // 클라이언트에서 계산
  openPrice: number;
  lastPrice: number;
  lastPriceChange: number;
  lastPriceChangePercent: number;
  volume24h: number;
  volumeQuote24h: number;
  time?: number;
  raw?: unknown; // 필요하다면 원본 payload 일부
}

export interface TickerDataStore {
  [market: string]: TickerData;
}
