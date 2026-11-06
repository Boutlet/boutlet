import type { Exchange, ExchangeType } from '~/common/constants';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';

export type MarketLiveTicker = Omit<CryptoTicker, 'lastPriceChangePercent'> & {
  lastPriceChangePercent: number | null;
  time: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Both Warehouse snapshots and the existing ticker SSE normalize to one shape. */
export function normalizeMarketTicker(
  value: unknown,
  receivedAt = Date.now(),
): MarketLiveTicker | null {
  if (!isRecord(value)) return null;
  for (const key of ['market', 'exchange', 'type', 'pair', 'base', 'quote']) {
    if (typeof value[key] !== 'string' || !value[key]) return null;
  }
  if (
    typeof value.lastPrice !== 'number' ||
    !Number.isFinite(value.lastPrice) ||
    value.lastPrice <= 0
  )
    return null;
  const number = (key: string, fallback = 0) =>
    typeof value[key] === 'number' && Number.isFinite(value[key]) ? value[key] : fallback;
  const lastPriceChange = number('lastPriceChange');
  const openPrice = number('openPrice', value.lastPrice - lastPriceChange);
  const volume24h = number('volume24h');
  const timestamp =
    typeof value.updatedAt === 'string'
      ? Date.parse(value.updatedAt)
      : number('time', receivedAt);
  return {
    market: value.market as string,
    exchange: value.exchange as Exchange,
    type: value.type as ExchangeType,
    pair: value.pair as string,
    base: value.base as string,
    quote: value.quote as string,
    openPrice,
    lastPrice: value.lastPrice,
    lastPriceChange,
    lastPriceChangePercent:
      typeof value.lastPriceChangePercent === 'number' &&
      Number.isFinite(value.lastPriceChangePercent)
        ? value.lastPriceChangePercent
        : null,
    volume24h,
    volumeQuote24h: number('volumeQuote24h', volume24h * openPrice),
    time: Number.isFinite(timestamp) ? timestamp : receivedAt,
  };
}

export function readMarketTickerMessage(
  raw: string,
  receivedAt = Date.now(),
): MarketLiveTicker[] {
  try {
    const message: unknown = JSON.parse(raw);
    if (!isRecord(message) || message.topic !== 'tickers' || !isRecord(message.data))
      return [];
    return Object.entries(message.data).flatMap(([market, value]) => {
      const ticker = normalizeMarketTicker(value, receivedAt);
      return ticker && ticker.market === market ? [ticker] : [];
    });
  } catch {
    return [];
  }
}

export function mergeMarketTickers(
  previous: Record<string, MarketLiveTicker>,
  incoming: readonly MarketLiveTicker[],
): Record<string, MarketLiveTicker> {
  let next = previous;
  for (const ticker of incoming) {
    const current = next[ticker.market];
    if (current && current.time > ticker.time) continue;
    // Keep unchanged rows referentially stable. Advancing the minute still updates
    // the chart's live bucket even when the price itself has stayed unchanged.
    if (
      current &&
      current.lastPrice === ticker.lastPrice &&
      current.openPrice === ticker.openPrice &&
      current.lastPriceChange === ticker.lastPriceChange &&
      current.lastPriceChangePercent === ticker.lastPriceChangePercent &&
      current.volume24h === ticker.volume24h &&
      current.volumeQuote24h === ticker.volumeQuote24h &&
      Math.floor(current.time / 60_000) === Math.floor(ticker.time / 60_000)
    )
      continue;
    if (next === previous) next = { ...previous };
    next[ticker.market] = {
      ...ticker,
      prevPrice: current?.lastPrice ?? ticker.lastPrice,
    };
  }
  return next;
}

type TickerEventSource = Pick<
  EventSource,
  'addEventListener' | 'removeEventListener' | 'close'
>;
type VisibilityDocument = Pick<
  Document,
  'visibilityState' | 'addEventListener' | 'removeEventListener'
>;

/** One subscription, bounded render cadence, and complete cleanup on hide/unmount. */
export function startMarketTickerStream({
  onTickers,
  createSource = () => new EventSource('/stream/crypto/tickers'),
  visibilityDocument = document,
  batchMs = 250,
}: {
  onTickers: (tickers: MarketLiveTicker[]) => void;
  createSource?: () => TickerEventSource;
  visibilityDocument?: VisibilityDocument;
  batchMs?: number;
}) {
  let source: TickerEventSource | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  const pending = new Map<string, MarketLiveTicker>();
  const flush = () => {
    timer = undefined;
    if (disposed) return;
    const tickers = Array.from(pending.values());
    pending.clear();
    if (tickers.length) onTickers(tickers);
  };
  const onMessage = (event: Event) => {
    if (disposed || visibilityDocument.visibilityState === 'hidden') return;
    for (const ticker of readMarketTickerMessage((event as MessageEvent).data)) {
      const previous = pending.get(ticker.market);
      if (!previous || ticker.time >= previous.time) pending.set(ticker.market, ticker);
    }
    if (pending.size && timer === undefined) timer = setTimeout(flush, batchMs);
  };
  const disconnect = () => {
    source?.removeEventListener('message', onMessage);
    source?.close();
    source = null;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pending.clear();
  };
  const onVisibility = () => {
    if (disposed) return;
    if (visibilityDocument.visibilityState === 'hidden') disconnect();
    else if (!source) {
      source = createSource();
      source.addEventListener('message', onMessage);
    }
  };
  visibilityDocument.addEventListener('visibilitychange', onVisibility);
  onVisibility();
  return () => {
    disposed = true;
    visibilityDocument.removeEventListener('visibilitychange', onVisibility);
    disconnect();
  };
}
