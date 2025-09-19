export interface OkxWsTickerMessage {
  arg: Arg;
  data: OkxWsTicker[];
}

interface Arg {
  channel: string;
  instId: string;
}

export interface OkxWsTicker {
  instType: string;
  instId: string;
  last: string;
  lastSz: string;
  askPx: string;
  askSz: string;
  bidPx: string;
  bidSz: string;
  open24h: string;
  high24h: string;
  low24h: string;
  sodUtc0: string;
  sodUtc8: string;
  volCcy24h: string;
  vol24h: string;
  ts: string;
}
