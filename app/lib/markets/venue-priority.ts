/** One exchange preference for reference markets and embedded crypto tickers. */
const EXCHANGE_PRIORITY: Record<string, readonly string[]> = {
  KRW: ['upbit', 'coinbase', 'binance', 'bithumb', 'kraken', 'okx', 'bitbank'],
  JPY: ['bitbank', 'coinbase', 'upbit', 'binance', 'kraken', 'okx', 'bithumb'],
  USD: ['coinbase', 'binance', 'upbit', 'kraken', 'okx', 'bitbank', 'bithumb'],
};

export function getMarketExchangePriority(currency: string): readonly string[] {
  return EXCHANGE_PRIORITY[currency.toUpperCase()] ?? EXCHANGE_PRIORITY.USD;
}

/** Return a new list; shared API/cache arrays must retain their original order. */
export function orderMarketVenues<T extends { exchange: string }>(
  venues: readonly T[],
  currency: string,
): T[] {
  const priority = getMarketExchangePriority(currency);
  const rank = (exchange: string) => {
    const index = priority.indexOf(exchange);
    return index < 0 ? priority.length : index;
  };
  return [...venues].sort((a, b) => rank(a.exchange) - rank(b.exchange));
}
