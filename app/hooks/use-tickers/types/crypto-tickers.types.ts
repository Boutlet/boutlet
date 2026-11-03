import type { Exchange, ExchangeType } from '~/common/constants';

export interface ExchangeSlot {
  slot: number | null;
  status: 'idle' | 'open' | 'closed';
}

export interface ExchangeSlotStore {
  [key: string]: ExchangeSlot;
}

// 프록시 스트림 티커 데이터
export interface CryptoTicker {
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
  /** REST snapshot timestamp; live streams use time. */
  updatedAt?: string;
  raw?: unknown; // 필요하다면 원본 payload 일부
}

export interface CryptoTickerByMarket {
  [market: string]: CryptoTicker;
}

/** 통화 버킷별 표시 소수 자릿수 (없는 KRW/JPY 마켓은 0) */
export interface SymbolQuoteDecimals {
  USD: number;
  KRW: number;
  JPY: number;
}

export type CryptoTickerDecimalsMap = Record<string, SymbolQuoteDecimals>;
