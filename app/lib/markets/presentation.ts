import { formatCount } from '~/lib/numbers/format-count';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

const EXCHANGE_NAMES: Record<string, { en: string; ja: string; ko: string }> = {
  upbit: { en: 'Upbit', ja: 'アップビット', ko: '업비트' },
  bithumb: { en: 'Bithumb', ja: 'ビッサム', ko: '빗썸' },
  binance: { en: 'Binance', ja: 'バイナンス', ko: '바이낸스' },
  coinbase: { en: 'Coinbase', ja: 'コインベース', ko: '코인베이스' },
  kraken: { en: 'Kraken', ja: 'クラーケン', ko: '크라켄' },
  okx: { en: 'OKX', ja: 'OKX', ko: 'OKX' },
  bitbank: { en: 'Bitbank', ja: 'ビットバンク', ko: '비트뱅크' },
};
export function marketExchangeName(exchange: string, language: string) {
  const locale = language.startsWith('ja')
    ? 'ja'
    : language.startsWith('ko')
      ? 'ko'
      : 'en';
  return EXCHANGE_NAMES[exchange]?.[locale] ?? exchange;
}
export function marketAssetName(asset: CryptoAsset, language: string) {
  if (language.startsWith('ja')) {
    return asset.nameI18n?.ja || asset.name || asset.symbol;
  }
  if (language.startsWith('ko')) {
    return asset.nameI18n?.ko || asset.name || asset.symbol;
  }
  return asset.name || asset.symbol;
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
const FIAT_SYMBOLS: Record<string, string> = {
  USD: '$',
  JPY: '¥',
  KRW: '₩',
};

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
          maximumFractionDigits:
            (currency === 'KRW' || currency === 'JPY') && price >= 100 ? 0 : 2,
        };
  const amount = new Intl.NumberFormat(language, options).format(price);
  if (currency === 'KRW' && language.startsWith('ko')) return `${amount}원`;
  const symbol = FIAT_SYMBOLS[currency];
  return symbol ? `${symbol}${amount}` : `${amount} ${currency}`;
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
