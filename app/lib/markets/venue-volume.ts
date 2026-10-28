import type { MarketVenue } from '~/lib/markets/types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import { isListedOnVenue } from './listed-assets';

const CURSOR_PREFIX = 'vq1.';

export type VenueVolumeCursor = {
  base: string;
  volumeQuote24h: number;
};

function quoteVolume(value: number) {
  return Number.isFinite(value) ? value : 0;
}

/** Higher quote turnover first. Equal turnover keeps a stable symbol order. */
export function compareVenueQuoteVolume(
  left: { base: string; volumeQuote24h: number },
  right: { base: string; volumeQuote24h: number },
) {
  if (left.volumeQuote24h !== right.volumeQuote24h) {
    return right.volumeQuote24h - left.volumeQuote24h;
  }
  if (left.base < right.base) return -1;
  if (left.base > right.base) return 1;
  return 0;
}

/** One spot ticker per base, ordered by the selected venue's 24h quote turnover. */
export function rankVenueTickers(tickers: WarehouseTicker[], venue: MarketVenue) {
  const best = new Map<string, WarehouseTicker>();
  for (const ticker of tickers) {
    if (!isListedOnVenue(ticker, venue)) continue;
    const base = ticker.base.toUpperCase();
    const normalized = {
      ...ticker,
      base,
      volumeQuote24h: quoteVolume(ticker.volumeQuote24h),
    };
    const current = best.get(base);
    if (!current || compareVenueQuoteVolume(normalized, current) < 0) {
      best.set(base, normalized);
    }
  }
  return [...best.values()].sort(compareVenueQuoteVolume);
}

export function encodeVenueVolumeCursor(ticker: {
  base: string;
  volumeQuote24h: number;
}) {
  const payload = JSON.stringify({
    base: ticker.base,
    volumeQuote24h: quoteVolume(ticker.volumeQuote24h),
  });
  const bytes = new TextEncoder().encode(payload);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `${CURSOR_PREFIX}${btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')}`;
}

export function decodeVenueVolumeCursor(
  cursor: string | null | undefined,
): VenueVolumeCursor | null {
  if (!cursor?.startsWith(CURSOR_PREFIX)) return null;
  try {
    const encoded = cursor
      .slice(CURSOR_PREFIX.length)
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    const padded = encoded + '='.repeat((4 - (encoded.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as { base?: unknown; volumeQuote24h?: unknown };
    if (
      typeof record.base !== 'string' ||
      !record.base ||
      typeof record.volumeQuote24h !== 'number' ||
      !Number.isFinite(record.volumeQuote24h)
    ) {
      return null;
    }
    return { base: record.base, volumeQuote24h: record.volumeQuote24h };
  } catch {
    return null;
  }
}

/** Index of the first ticker that should appear after this cursor. */
export function venueVolumePageStart(
  ranked: readonly { base: string; volumeQuote24h: number }[],
  cursor: string | null | undefined,
) {
  const position = decodeVenueVolumeCursor(cursor);
  if (!position) return 0;
  const exact = ranked.findIndex((ticker) => ticker.base === position.base);
  if (exact >= 0) return exact + 1;
  const next = ranked.findIndex(
    (ticker) =>
      ticker.volumeQuote24h < position.volumeQuote24h ||
      (ticker.volumeQuote24h === position.volumeQuote24h && ticker.base > position.base),
  );
  return next === -1 ? ranked.length : next;
}

/** Keep ranked tickers whose base still has asset metadata, preserving rank order. */
export function nextVenueVolumeEntries(
  ranked: readonly WarehouseTicker[],
  available: ReadonlySet<string>,
  start: number,
  limit: number,
) {
  const entries: WarehouseTicker[] = [];
  let index = start;
  while (entries.length < limit && index < ranked.length) {
    const ticker = ranked[index];
    index += 1;
    if (!ticker || !available.has(ticker.base)) continue;
    entries.push(ticker);
  }
  return { entries, index };
}
