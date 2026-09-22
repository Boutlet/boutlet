import type { LoaderFunctionArgs } from 'react-router';

import { Exchange } from '~/common/constants';
import { fetchCommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { normalizeMarketCandles } from '~/lib/markets/candle-updates';
import { MARKET_CANDLE_UNITS } from '~/lib/markets/queries';

const EXCHANGES = new Set([
  Exchange.BINANCE,
  Exchange.UPBIT,
  Exchange.BITHUMB,
  Exchange.COINBASE,
  Exchange.KRAKEN,
  Exchange.OKX,
  Exchange.BITBANK,
]);
const UNITS = new Set<CommonCandleUnit>(MARKET_CANDLE_UNITS);

export async function loader({ request }: LoaderFunctionArgs) {
  const query = new URL(request.url).searchParams;
  const exchange = query.get('exchange') as Exchange;
  const base = query.get('base')?.toUpperCase();
  const quote = query.get('quote')?.toUpperCase();
  const unit = query.get('unit') as CommonCandleUnit;
  const limit = Number(query.get('limit') ?? 200);
  if (
    !EXCHANGES.has(exchange) ||
    !base ||
    !quote ||
    !/^[A-Z0-9]{1,24}$/.test(base) ||
    !/^[A-Z0-9]{1,12}$/.test(quote) ||
    !UNITS.has(unit) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 200
  ) {
    return Response.json({ message: 'Invalid candle query' }, { status: 400 });
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]);
  let removeAbortListener = () => {};
  try {
    signal.throwIfAborted();
    const aborted = new Promise<never>((_, reject) => {
      const onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      removeAbortListener = () => signal.removeEventListener('abort', onAbort);
    });
    // Include cached signing credentials in the total deadline, not just HTTP.
    const result = await Promise.race([
      fetchCommonCandle({ exchange, base, quote, unit, limit, signal }),
      aborted,
    ]);
    return Response.json(
      { items: normalizeMarketCandles(result.items, limit) },
      { headers: { 'Cache-Control': 'private, max-age=10' } },
    );
  } catch {
    return Response.json(
      { message: 'Candles are temporarily unavailable' },
      { status: signal.aborted ? 504 : 502 },
    );
  } finally {
    removeAbortListener();
  }
}
