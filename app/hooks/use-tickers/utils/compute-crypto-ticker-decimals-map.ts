import Big from 'big.js';

import type {
  CryptoTickerByMarket,
  CryptoTickerDecimalsMap,
  SymbolQuoteDecimals,
} from '../types/crypto-tickers.types';

const MAX_FRACTIONAL_DIGITS = 16;

export const DEFAULT_SYMBOL_QUOTE_DECIMALS: SymbolQuoteDecimals = {
  USD: 2,
  KRW: 0,
  JPY: 0,
};

function quoteBucket(quote: string): 'USD' | 'KRW' | 'JPY' | null {
  if (quote === 'USD' || quote === 'USDT' || quote === 'USDC') return 'USD';
  if (quote === 'KRW') return 'KRW';
  if (quote === 'JPY') return 'JPY';
  return null;
}

/** `lastPrice` 등에서 관측된 소수부 자릿수 (비정상 값은 0). */
export function fractionalDigitsFromNumber(n: number): number {
  if (!Number.isFinite(n)) return 0;
  try {
    const s = new Big(n ?? 0).toFixed(MAX_FRACTIONAL_DIGITS);
    if (s.includes('e') || s.includes('E')) return 0;
    const dot = s.indexOf('.');
    if (dot === -1) return 0;
    const frac = s.slice(dot + 1).replace(/0+$/, '');
    return Math.min(Math.max(0, frac.length), MAX_FRACTIONAL_DIGITS);
  } catch {
    return 0;
  }
}

type Agg = {
  usdMax: number;
  krwMax: number;
  jpyMax: number;
  hasUsd: boolean;
  hasKrw: boolean;
  hasJpy: boolean;
};

function emptyAgg(): Agg {
  return {
    usdMax: 0,
    krwMax: 0,
    jpyMax: 0,
    hasUsd: false,
    hasKrw: false,
    hasJpy: false,
  };
}

export function computeCryptoTickerDecimalsMap(
  store: CryptoTickerByMarket,
): CryptoTickerDecimalsMap {
  const byBase = new Map<string, Agg>();

  for (const t of Object.values(store)) {
    const bucket = quoteBucket(t.quote);
    if (!bucket) continue;

    let agg = byBase.get(t.base);
    if (!agg) {
      agg = emptyAgg();
      byBase.set(t.base, agg);
    }

    const d = fractionalDigitsFromNumber(t.lastPrice);
    if (bucket === 'USD') {
      agg.hasUsd = true;
      agg.usdMax = Math.max(agg.usdMax, d);
    } else if (bucket === 'KRW') {
      agg.hasKrw = true;
      agg.krwMax = Math.max(agg.krwMax, d);
    } else {
      agg.hasJpy = true;
      agg.jpyMax = Math.max(agg.jpyMax, d);
    }
  }

  const out: CryptoTickerDecimalsMap = {};
  for (const [base, agg] of byBase) {
    out[base] = {
      USD: Math.max(0, agg.hasUsd ? agg.usdMax : DEFAULT_SYMBOL_QUOTE_DECIMALS.USD),
      KRW: Math.max(0, agg.hasKrw ? agg.krwMax : 0),
      JPY: Math.max(0, agg.hasJpy ? agg.jpyMax : 0),
    };
  }
  return out;
}

/**
 * 스냅샷(`computeCryptoTickerDecimalsMap`)과 이전 누적값을 합쳐,
 * 심볼·통화 버킷별 소수 자릿수가 **절대 줄지 않도록** 유지한다.
 */
export function mergeStickyDecimalsMap(
  prev: CryptoTickerDecimalsMap,
  snap: CryptoTickerDecimalsMap,
): CryptoTickerDecimalsMap {
  const bases = new Set([...Object.keys(prev), ...Object.keys(snap)]);
  const out: CryptoTickerDecimalsMap = {};

  for (const base of bases) {
    const p = prev[base];
    const s = snap[base];
    if (p && s) {
      out[base] = {
        USD: Math.max(p.USD, s.USD),
        KRW: Math.max(p.KRW, s.KRW),
        JPY: Math.max(p.JPY, s.JPY),
      };
    } else if (p) {
      out[base] = p;
    } else if (s) {
      out[base] = s;
    }
  }

  const prevKeys = Object.keys(prev);
  if (
    prevKeys.length === Object.keys(out).length &&
    prevKeys.every(
      (b) =>
        prev[b] &&
        out[b] &&
        prev[b].USD === out[b].USD &&
        prev[b].KRW === out[b].KRW &&
        prev[b].JPY === out[b].JPY,
    )
  ) {
    return prev;
  }
  return out;
}

export function calcOptimalDecimals(
  symbol: string,
  map?: CryptoTickerDecimalsMap,
): SymbolQuoteDecimals {
  return map?.[symbol] ?? DEFAULT_SYMBOL_QUOTE_DECIMALS;
}
