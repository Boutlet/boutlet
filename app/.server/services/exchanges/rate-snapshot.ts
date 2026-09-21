import { Exchange } from '~/common/constants';
import type { ExchangeRates } from '~/lib/currency/exchange-rates';

export const EXCHANGE_RATE_PAIRS: readonly (readonly [Exchange, string, string])[] = [
  ...['EUR', 'GBP', 'JPY', 'KRW', 'CNY'].map(
    (base) => [Exchange.FX_IDC, base, 'USD'] as const,
  ),
  ...['USD', 'EUR', 'GBP', 'JPY', 'CNY'].map(
    (base) => [Exchange.FX_IDC, base, 'KRW'] as const,
  ),
  ...['USD', 'EUR', 'GBP', 'KRW', 'CNY'].map(
    (base) => [Exchange.FX_IDC, base, 'JPY'] as const,
  ),
  ...['BTC', 'ETH', 'USDT'].map((base) => [Exchange.COINBASE, base, 'USD'] as const),
  ...['USDT', 'USDC', 'BTC', 'ETH'].map((base) => [Exchange.UPBIT, base, 'KRW'] as const),
  ...['DAI', 'BTC', 'ETH'].map((base) => [Exchange.BITBANK, base, 'JPY'] as const),
];

export const EXCHANGE_RATE_KEYS = EXCHANGE_RATE_PAIRS.map(
  ([exchange, base, quote]) => `exchangeRate:${exchange}:${base}-${quote}`,
);

/** Ignore individual missing/corrupt keys while preserving the other real rates. */
export function parseExchangeRateSnapshot(
  values: readonly (string | null)[],
): ExchangeRates {
  const rates: ExchangeRates = {};
  EXCHANGE_RATE_PAIRS.forEach(([exchange, base, quote], index) => {
    const raw = values[index];
    if (!raw) return;
    try {
      const value: unknown = JSON.parse(raw);
      if (!value || typeof value !== 'object') return;
      const { rate, updatedAt } = value as Record<string, unknown>;
      if (
        typeof rate !== 'number' ||
        !Number.isFinite(rate) ||
        rate <= 0 ||
        typeof updatedAt !== 'string' ||
        !Number.isFinite(Date.parse(updatedAt))
      )
        return;
      rates[`${base}-${quote}`] = { rate, updatedAt, exchange };
    } catch {
      // A bad Redis value must not make root data or unrelated currencies unavailable.
    }
  });
  return rates;
}
