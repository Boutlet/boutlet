import { formatCount } from '~/lib/numbers/format-count';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

const EXCHANGE_NAMES: Record<string, [string, string]> = {
  upbit: ['업비트', 'Upbit'],
  bithumb: ['빗썸', 'Bithumb'],
  binance: ['바이낸스', 'Binance'],
  coinbase: ['코인베이스', 'Coinbase'],
  kraken: ['크라켄', 'Kraken'],
  okx: ['OKX', 'OKX'],
  bitbank: ['비트뱅크', 'Bitbank'],
};
export function marketExchangeName(exchange: string, language: string) {
  return EXCHANGE_NAMES[exchange]?.[language.startsWith('ko') ? 0 : 1] ?? exchange;
}
export function marketAssetName(asset: CryptoAsset, language: string) {
  return language.startsWith('ko')
    ? asset.nameI18n?.ko || asset.name || asset.symbol
    : asset.name || asset.symbol;
}
export function formatMarketPrice(
  price: number | null | undefined,
  quote: string,
  language: string,
) {
  if (price == null || !Number.isFinite(price) || price <= 0) return '—';
  const decimals =
    price < 1
      ? Math.min(10, Math.max(2, 3 - Math.floor(Math.log10(price))))
      : (quote === 'KRW' || quote === 'JPY') && price >= 100
        ? 0
        : price < 100
          ? 3
          : 2;
  const value = new Intl.NumberFormat(
    language,
    price < 1 ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: decimals },
  ).format(price);
  return `${value} ${quote}`;
}
/** Display fiat in the reader's currency without rounding tiny assets down to zero. */
export function formatConvertedMarketPrice(
  price: number | null | undefined,
  currency: string,
  language: string,
) {
  if (price == null || !Number.isFinite(price) || price <= 0) return '—';
  const options: Intl.NumberFormatOptions =
    price < 1
      ? { maximumSignificantDigits: 4 }
      : {
          minimumFractionDigits: 0,
          maximumFractionDigits: currency === 'KRW' && price >= 100 ? 0 : 2,
        };
  if (currency === 'KRW' && language.startsWith('ko')) {
    return `${new Intl.NumberFormat(language, options).format(price)}원`;
  }
  return new Intl.NumberFormat(language, {
    style: 'currency',
    currency,
    ...options,
  }).format(price);
}

/** Compact market activity, retaining sub-unit volume rather than reporting zero. */
export function formatMarketActivity(
  value: number | null | undefined,
  unit: string,
  language: string,
) {
  if (value == null || !Number.isFinite(value) || value < 0) return '—';
  const amount =
    value >= 1_000
      ? formatCount(value, language)
      : new Intl.NumberFormat(language, { maximumSignificantDigits: 4 }).format(value);
  return `${amount} ${unit}`;
}

export function formatMarketChange(value: number | null | undefined, language: string) {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${new Intl.NumberFormat(language, { signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}%`;
}
/** Percent the converted side price sits above (+) or below (-) the selected venue. */
export function marketPriceGap(
  price: number | null | undefined,
  reference: number | null | undefined,
) {
  if (
    price == null ||
    reference == null ||
    !Number.isFinite(price) ||
    !Number.isFinite(reference) ||
    price <= 0 ||
    reference <= 0
  ) {
    return null;
  }
  return ((price - reference) / reference) * 100;
}
export function formatMarketPriceGap(value: number | null | undefined, language: string) {
  if (value == null || !Number.isFinite(value)) return null;
  return `(${new Intl.NumberFormat(language, { signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}%)`;
}
export function marketPath(symbol: string, exchange: string, quote: string) {
  return `/markets/${encodeURIComponent(symbol)}?${new URLSearchParams({ exchange, quote })}`;
}
export function safeExternalMarketUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
