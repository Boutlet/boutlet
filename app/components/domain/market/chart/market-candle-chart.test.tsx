import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';

import { MarketCandleChart } from './market-candle-chart';

const candle = {
  timestamp: Date.UTC(2026, 8, 21),
  open: 100,
  high: 110,
  low: 90,
  close: 105,
  volume: 30,
};
const render = (children: React.ReactNode) =>
  renderToStaticMarkup(<UiLocaleProvider language="en">{children}</UiLocaleProvider>);

test('a single flat candle renders finite SVG geometry and a keyboard-accessible inspection control', () => {
  const markup = render(
    <MarketCandleChart
      candles={[{ ...candle, high: 100, low: 100, close: 100 }]}
      intervalMs={3_600_000}
      pair="BTC/USD"
      quote="USD"
    />,
  );
  assert.doesNotMatch(markup, /NaN|Infinity/);
  assert.match(markup, /role="slider"/);
  assert.match(markup, /aria-valuemin="1"/);
  assert.match(markup, /aria-valuemax="1"/);
  assert.match(markup, /aria-valuenow="1"/);
  assert.match(markup, /tabindex="0"/);
  assert.match(markup, /BTC\/USD/);
  assert.match(markup, /2026/);
  assert.match(markup, /Time · UTC/);
});

test('the latest close stays highlighted on the plot and right axis', () => {
  const up = render(
    <MarketCandleChart candles={[candle]} intervalMs={3_600_000} pair="BTC/USD" />,
  );
  assert.match(up, /stroke-dasharray="2 4"/);
  assert.match(up, /var\(--bui-positive\)/);
  assert.match(up, />105</);
  const down = render(
    <MarketCandleChart
      candles={[{ ...candle, close: 95, low: 90 }]}
      intervalMs={3_600_000}
    />,
  );
  assert.match(down, /stroke-dasharray="2 4"/);
  assert.match(down, /var\(--bui-negative\)/);
  assert.match(down, />95</);
});

test('the loading and empty states avoid a meaningless chart slider', () => {
  const loading = render(
    <MarketCandleChart candles={[]} intervalMs={3_600_000} isLoading />,
  );
  const empty = render(<MarketCandleChart candles={[]} intervalMs={3_600_000} />);
  assert.match(loading, /aria-busy="true"/);
  assert.match(loading, /role="status"/);
  assert.match(loading, /animate-spin/);
  assert.doesNotMatch(empty, /role="slider"|animate-spin|NaN|Infinity/);
});

test('content markers are real buttons and retain selected-range state', () => {
  const from = candle.timestamp;
  const to = from + 3_600_000;
  const markup = render(
    <MarketCandleChart
      candles={[candle]}
      intervalMs={3_600_000}
      markers={[{ id: 'post', timestamp: from + 10 }]}
      selectedRange={{ from, to }}
      onSelectRange={() => {}}
    />,
  );
  assert.match(markup, /type="button"[^>]*aria-pressed="true"/);
  assert.match(markup, /opacity="0.1"/);
  const selectedTime = new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).formatRange(new Date(from), new Date(to));
  assert.ok(markup.includes(`See 1 stories from ${selectedTime}`));
  assert.doesNotMatch(markup, /NaN|Infinity/);
});
