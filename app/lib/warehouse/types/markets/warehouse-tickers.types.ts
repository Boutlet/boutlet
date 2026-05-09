export interface WarehouseTicker {
  market: string;
  exchange: string;
  type: string;
  pair: string;
  base: string;
  quote: string;
  lastPrice: number;
  updatedAt: string;
  lastPriceChange: number;
  lastPriceChangePercent: number;
  volume24h: number;
  volumeQuote24h: number;
  volume30d?: number;
  volumeQuote30d?: number;
}
