/** A Redis-backed quote: one unit of the base currency is worth `rate` quote units. */
export type ExchangeRate = {
  rate: number;
  updatedAt: string;
  exchange: string;
};

export type ExchangeRates = Partial<Record<string, ExchangeRate>>;

export const EMPTY_EXCHANGE_RATES: ExchangeRates = Object.freeze({});

function pairRate(from: string, to: string, rates: ExchangeRates): number | null {
  const direct = rates[`${from}-${to}`]?.rate;
  if (Number.isFinite(direct) && direct > 0) return direct;
  const inverse = rates[`${to}-${from}`]?.rate;
  if (Number.isFinite(inverse) && inverse > 0) return 1 / inverse;
  return null;
}

/** Use an actual direct/inverse quote, then a USD cross-rate. Never assume a stablecoin peg. */
export function convertCurrencyAmount(
  amount: number | null | undefined,
  fromCurrency: string,
  toCurrency: string,
  rates: ExchangeRates,
): number | null {
  if (amount == null || !Number.isFinite(amount) || amount < 0) return null;
  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();
  if (!from || !to) return null;
  if (from === to) return amount;

  let rate = pairRate(from, to, rates);
  if (rate === null && from !== 'USD' && to !== 'USD') {
    const toUsd = pairRate(from, 'USD', rates);
    const fromUsd = pairRate('USD', to, rates);
    if (toUsd !== null && fromUsd !== null) rate = toUsd * fromUsd;
  }
  if (rate === null) return null;
  const result = amount * rate;
  return Number.isFinite(result) ? result : null;
}
