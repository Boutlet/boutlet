/** Stable asset identity only. Quotes, charts and translated names are fetched at render time. */
export type CryptoTickerIdentity = { assetSlug: string; symbol: string };

export const CRYPTO_TICKER_ASSET_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,119}$/;
export const CRYPTO_TICKER_SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9._-]{0,31}$/;

export function normalizeCryptoTickerIdentity(
  value: unknown,
): CryptoTickerIdentity | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (typeof input.assetSlug !== 'string' || typeof input.symbol !== 'string')
    return null;
  const assetSlug = input.assetSlug.trim().toLowerCase();
  const symbol = input.symbol.trim().toUpperCase();
  if (
    !CRYPTO_TICKER_ASSET_SLUG_PATTERN.test(assetSlug) ||
    !CRYPTO_TICKER_SYMBOL_PATTERN.test(symbol)
  )
    return null;
  return { assetSlug, symbol };
}

/** Keep the unique asset identity when different assets share the same symbol. */
export function buildCryptoTickerMarketPath(value: unknown): string | null {
  const identity = normalizeCryptoTickerIdentity(value);
  return identity
    ? `/markets/${encodeURIComponent(identity.symbol)}?assetSlug=${encodeURIComponent(identity.assetSlug)}`
    : null;
}
