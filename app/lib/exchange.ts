import { type Exchange, ExchangeType } from '~/common/constants';

// * Market 슬러그 생성 및 관련 데이터 반환
export const toMarket = (
  exchange: Exchange,
  pair: string, // e.g. 'BTC-USD'
  type: ExchangeType = ExchangeType.SPOT,
) => {
  const exc = exchange.toLowerCase() as Exchange;
  const ty = type.toLowerCase();
  pair = pair.toUpperCase();
  const pairSplit = pair.split('-');
  if (pairSplit.length !== 2) {
    throw new Error(`Invalid trading pair format: ${pair}`);
  }
  const base = pairSplit[0];
  const quote = pairSplit[1];
  return `${exc}:${ty}:${base}-${quote}`;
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
