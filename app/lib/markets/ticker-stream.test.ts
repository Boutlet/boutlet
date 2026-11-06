import assert from 'node:assert/strict';
import test from 'node:test';

import {
  mergeMarketTickers,
  normalizeMarketTicker,
  readMarketTickerMessage,
  startMarketTickerStream,
} from './ticker-stream';

const snapshot = {
  market: 'upbit:spot:BTC-KRW',
  exchange: 'upbit',
  type: 'spot',
  pair: 'BTC-KRW',
  base: 'BTC',
  quote: 'KRW',
  lastPrice: 101,
  lastPriceChange: 1,
  lastPriceChangePercent: 1,
  volume24h: 20,
  volumeQuote24h: 2000,
  updatedAt: '2026-09-21T00:00:00.000Z',
};

test('Warehouse snapshots normalize open price and reject malformed / keepalive SSE', () => {
  const ticker = normalizeMarketTicker(snapshot)!;
  assert.equal(ticker.openPrice, 100);
  assert.equal(ticker.time, Date.parse(snapshot.updatedAt));
  assert.deepEqual(readMarketTickerMessage('bad JSON'), []);
  assert.deepEqual(
    readMarketTickerMessage(JSON.stringify({ topic: 'ping', data: { ts: 1 } })),
    [],
  );
  assert.deepEqual(
    readMarketTickerMessage(
      JSON.stringify({ topic: 'tickers', data: { wrongMarket: snapshot } }),
    ),
    [],
  );
  assert.equal(normalizeMarketTicker({ ...snapshot, lastPrice: NaN }), null);
  assert.equal(normalizeMarketTicker({ ...snapshot, lastPrice: -10 }), null);
});

test('outdated snapshots cannot replace live prices and unchanged rows retain identity', () => {
  const initial = normalizeMarketTicker(snapshot)!;
  const first = mergeMarketTickers({}, [initial]);
  assert.equal(
    mergeMarketTickers(first, [{ ...initial, time: initial.time + 1000 }]),
    first,
  );
  assert.equal(
    mergeMarketTickers(first, [{ ...initial, time: initial.time - 1000, lastPrice: 99 }]),
    first,
  );
  const next = mergeMarketTickers(first, [
    { ...initial, time: initial.time + 2000, lastPrice: 102 },
  ]);
  assert.equal(next[initial.market].prevPrice, 101);
  assert.equal(next[initial.market].lastPrice, 102);
  assert.equal(first[initial.market].lastPrice, 101);
});

class FakeSource extends EventTarget {
  closed = false;
  close() {
    this.closed = true;
  }
  tick(lastPrice: number) {
    this.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({
          topic: 'tickers',
          data: { [snapshot.market]: { ...snapshot, lastPrice } },
        }),
      }),
    );
  }
}
class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
  change(visibility: DocumentVisibilityState) {
    this.visibilityState = visibility;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}
const wait = () => new Promise((resolve) => setTimeout(resolve, 20));

test('SSE batches the newest value, disconnects when hidden and never publishes after disposal', async () => {
  const visibility = new FakeDocument();
  const sources: FakeSource[] = [];
  const batches: number[] = [];
  const stop = startMarketTickerStream({
    visibilityDocument: visibility,
    createSource: () => {
      const source = new FakeSource();
      sources.push(source);
      return source;
    },
    batchMs: 5,
    onTickers: (tickers) => batches.push(tickers[0].lastPrice),
  });
  sources[0].tick(102);
  sources[0].tick(103);
  await wait();
  assert.deepEqual(batches, [103]);
  sources[0].tick(104);
  visibility.change('hidden');
  assert.equal(sources[0].closed, true);
  await wait();
  assert.deepEqual(batches, [103]);
  visibility.change('visible');
  assert.equal(sources.length, 2);
  sources[0].tick(105);
  sources[1].tick(106);
  await wait();
  assert.deepEqual(batches, [103, 106]);
  sources[1].tick(107);
  stop();
  visibility.change('visible');
  await wait();
  assert.equal(sources[1].closed, true);
  assert.equal(sources.length, 2);
  assert.deepEqual(batches, [103, 106]);
});

test('a page opened in a background tab does not open an SSE connection until visible', () => {
  const visibility = new FakeDocument();
  visibility.visibilityState = 'hidden';
  const sources: FakeSource[] = [];
  const stop = startMarketTickerStream({
    visibilityDocument: visibility,
    onTickers: () => {},
    createSource: () => {
      const source = new FakeSource();
      sources.push(source);
      return source;
    },
  });
  assert.equal(sources.length, 0);
  visibility.change('visible');
  assert.equal(sources.length, 1);
  stop();
});

test('normalizes unavailable percentage changes as null while preserving real zero', () => {
  for (const value of [null, undefined, NaN, Infinity, -Infinity, '0.21']) {
    assert.equal(
      normalizeMarketTicker({ ...snapshot, lastPriceChangePercent: value })
        ?.lastPriceChangePercent,
      null,
    );
  }
  for (const value of [0, 0.21, -5.02]) {
    assert.equal(
      normalizeMarketTicker({ ...snapshot, lastPriceChangePercent: value })
        ?.lastPriceChangePercent,
      value,
    );
  }
});

test('percentage-only updates retain market isolation and clear an unavailable live change', () => {
  const first = normalizeMarketTicker(snapshot)!;
  const other = {
    ...first,
    market: 'bithumb:spot:BTC-KRW',
    exchange: 'bithumb' as typeof first.exchange,
    lastPriceChangePercent: -5.02,
  };
  const current = mergeMarketTickers({}, [first, other]);
  const update = { ...first, lastPriceChangePercent: 0.21, time: first.time + 1_000 };
  const changed = mergeMarketTickers(current, [update]);
  assert.notEqual(changed, current);
  assert.equal(changed[first.market].lastPrice, first.lastPrice);
  assert.equal(changed[first.market].lastPriceChangePercent, 0.21);
  assert.equal(changed[other.market], current[other.market]);
  const unavailable = {
    ...update,
    lastPriceChangePercent: null,
    time: update.time + 1_000,
  };
  const cleared = mergeMarketTickers(changed, [unavailable]);
  assert.equal(cleared[first.market].lastPriceChangePercent, null);
  assert.equal(
    mergeMarketTickers(cleared, [update]),
    cleared,
    'an older percentage does not return after a missing value',
  );
  assert.equal(
    mergeMarketTickers(cleared, [{ ...unavailable, time: unavailable.time + 1_000 }]),
    cleared,
    'unchanged null percentages retain row identity',
  );
});
