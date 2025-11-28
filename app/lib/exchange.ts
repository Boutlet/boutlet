import { type Exchange, ExchangeType } from '~/common/constants';

// * Market 슬러그 생성 및 관련 데이터 반환
export const toMarket = (
  exchange: Exchange,
  base: string,
  quote: string,
  type: ExchangeType = ExchangeType.SPOT,
) => {
  const exc = exchange.toLowerCase();
  const pair = `${base}-${quote}`.toUpperCase();
  return {
    market: `${exc}:${type}:${base}-${quote}`,
    exchange: exc,
    type,
    pair,
    base: base.toUpperCase(),
    quote: quote.toUpperCase(),
  };
};

// * Market 파싱
export const parseMarket = (market: string) => {
  // e.g. "coinbase:spot:BTC-USD"
  const [exchange, type, pair] = market.split(':');
  if (!exchange || !type || !pair) {
    throw new Error(`Invalid market format: ${market}`);
  }
  const pairSplit = pair.split('-');
  if (pairSplit.length !== 2) {
    throw new Error(`Invalid trading pair format: ${pair}`);
  }
  const base = pairSplit[0];
  const quote = pairSplit[1];
  return {
    exchange: exchange.toUpperCase() as Exchange,
    type: type.toLowerCase() as ExchangeType,
    pair: pair.toUpperCase(),
    base,
    quote,
  };
};

// * 마켓 유효성 검사
export const isValidMarket = (market: string) => {
  try {
    parseMarket(market);
    return true;
  } catch {
    return false;
  }
};

// * 거래 페어
export const toPair = (base: string, quote: string) => {
  return `${base}-${quote}`;
};
