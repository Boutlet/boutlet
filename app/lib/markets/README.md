# Markets

## Routes and boundaries

- `/markets`: Warehouse asset directory, selected exchange prices, browser-local watchlist, and market-related posts.
- `/markets/:symbol`: exchange price, SVG chart, and post/news timeline. Search, venue, order, interval, tab, and selected time range live in URL parameters.
- `/resources/markets/*`: same-origin loaders for candles and independent list pagination; do not put them under Fastify’s `/api/*` proxy.
- `.server/services/markets`: Warehouse transport and access-controlled post queries. Existing Server and Warehouse contracts are unchanged.

## Data and live updates

`queries.ts` normalizes URL inputs and holds supported venue pairs. `types.ts` defines page/resource responses. Warehouse failures are isolated by section; requests time out and honor navigation aborts. Asset and post responses carry viewer/language scope to prevent cache mixing.

`use-market-tickers.ts` owns one shared SSE connection while a market page is mounted. Rows subscribe only to their market; events are batched, and hidden tabs pause the stream. `use-market-candles.ts` fetches OHLCV, cancels stale requests, periodically refreshes volume, and folds live prices into the latest bar. Exchange daily-change values are explicitly labeled separately from aggregate 24-hour statistics.

Watchlists are stored in this browser (maximum 20 symbols) and synchronized across tabs. Server-backed account watchlists can replace this hook without changing row components.

## Chart and content

The chart uses native SVG without a charting dependency. Pure scale/window/marker calculations live in `chart-math.ts`; the candle layer is memoized separately from pointer interactions. Price/chart subscriptions are isolated from story feeds. Chart and timeline timestamps start in UTC for hydration, then consistently use the reader’s browser timezone.

Hourly and daily intervals use epoch-millisecond opening times. Content filters use half-open intervals `[from, to)`; the inclusive Warehouse news endpoint receives `to - 1`. Nearby markers are grouped to remain usable at narrow widths. Markers represent the most recent 100 accessible posts and 100 news items, not all historical content. Pagination remains available in the timeline.

Posts use `relatedAssets` for symbol matching. The directory feed uses weekly engagement sorting and matches `crypto` category OR any explicit related asset. The existing database currently primarily uses editorial categories. Rendering reuses V2 post cards, comments, reactions, translation controls, view tracking and signed file resources.

## Extending and verifying

Add venues through `MARKET_VENUES` plus the existing common candle fetcher; add intervals only when every exposed venue supports them. Keep new chart calculations pure and testable. Future Bout/Mission content can extend typed story markers and timeline tabs without changing the price stream.

Run `yarn test:markets`, `yarn locales:check`, scoped ESLint, and `react-router build`. Local browser checks should use the Fastify origin (currently `http://localhost:3001`) so `/stream/crypto/tickers` is routed correctly.
