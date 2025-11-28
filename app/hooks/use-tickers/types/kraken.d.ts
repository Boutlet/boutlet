export interface KrakenTickerMsg {
  channel: 'ticker';
  type: 'snapshot' | 'update';
  data: Array<{
    symbol: string; // "BTC/USD"
    bid: number; // 최우선 매수호가
    bid_qty: number;
    ask: number; // 최우선 매도호가
    ask_qty: number;
    last: number; // 최근 체결가(24h 내 보장)
    volume: number; // 24h 거래량 (base)
    vwap: number; // 24h VWAP(volume-weighted average price)
    low: number; // 24h 저가
    high: number; // 24h 고가
    change: number; // 24h 가격변화 (quote)
    change_pct: number; // 24h 변화율 (%p)
  }>;
}

interface KrakenSubAck {
  method: 'subscribe';
  success: boolean;
  result?: {
    channel: 'ticker';
    symbol: string;
    snapshot?: boolean;
    warnings?: string[];
  };
  error?: string;
}
