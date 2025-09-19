const QUOTES = ['USD', 'USDT', 'USDC'];

export const parseBinanceSymbol = (symbol: string) => {
  for (const q of QUOTES) {
    if (symbol.endsWith(q)) {
      return [symbol.slice(0, -q.length), q] as const;
    }
  }
  return [null, null] as const;
};
