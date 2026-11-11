# Crypto Prices

## Routes and boundaries

- `/markets`: Warehouse asset directory filtered to the selected exchange/quote, venue prices, browser-local watchlist, and cursor-based infinite scrolling.
- `/markets/:symbol`: coin info and venue tickers on the left, SVG chart on the right (stacked below desktop), and a post/news timeline. Search, venue, order, interval, tab, and selected time range live in URL parameters. The ticker panel shows the selected venue first with that venue's 24-hour turnover and base volume beside the price, then other supported venues as text (no exchange logos) with a muted converted-price gap versus the selected venue.
- `/resources/markets/*`: same-origin loaders for candles and independent list pagination; do not put them under Fastify’s `/api/*` proxy.
- `.server/services/markets`: Warehouse transport and access-controlled post queries. Existing Server and Warehouse contracts are unchanged.

## Data and live updates

`queries.ts` normalizes URL inputs and holds supported venue pairs. `types.ts` defines page/resource responses. Warehouse failures are isolated by section; requests time out and honor navigation aborts. Asset and post responses carry viewer/language scope to prevent cache mixing.

`use-market-tickers.ts` owns one shared SSE connection while a market page is mounted. Rows subscribe only to their market; events are batched, and hidden tabs pause the stream. `use-market-candles.ts` fetches OHLCV, cancels stale requests, periodically refreshes volume, and folds live prices into the latest bar. Exchange daily-change values are explicitly labeled separately from aggregate 24-hour statistics.

Watchlists are stored in this browser (maximum 20 symbols) and synchronized across tabs. Server-backed account watchlists can replace this hook without changing row components.

## List presentation and currency

Reference markets follow the reader's currency, independently of UI language. `venue-priority.ts` supplies the same exchange preference to the directory, detail selectors/panel, and embedded crypto tickers: KRW starts with Upbit, JPY with Bitbank, and USD with Coinbase. An explicit URL exchange/quote keeps the user's selection when currency changes. Direct detail visits fall through the currency order when the preferred pair is unavailable; desktop/mobile return links use that same displayed venue. Loaders resolve the currency from request cookies and return it with page data so default-market lists revalidate without mixing currencies. Pagination retains the resolved native exchange/quote.

The directory defaults to equal-row grid layout. Mobile always uses grid; list/grid controls appear at the shared tablet breakpoint (800px). `useMarketView` holds the presentation choice separately from the query, so switching layouts keeps loaded pages and filters. The filter toolbar reuses the feed scroll-reveal behavior. Asset keyword input searches after a 300ms debounce, defers during IME composition, and clears immediately without a submit button. List layout is centered within a `max-w-5xl` container; grid layout uses the available width. Cards show the selected currency first, the source quote on every item, and the selected venue's own percentage change, matching the detail ticker panel. Both initial Warehouse snapshots and SSE updates keep price and percentage change on the same market. Missing or invalid venue changes display an unavailable value; they never become zero or borrow aggregate statistics. Aggregate price, quote and rolling 24-hour change are a fallback only when no venue ticker is available. Only the selected-currency price highlights live ticker changes with the financial color tokens for 600ms, then fades back over 200ms. `useMarketPriceAnimation` resets on market/currency switches and skips initial values, unavailable conversions, hidden tabs, and reduced motion.

The root loader exposes `exchangeRates`, backed by existing Redis DATA `exchangeRate:*` keys. `useExchangeRates` and `convertCurrencyAmount` share conversion logic across components: direct rate, inverse rate, then USD cross-rate. No fixed FX or stablecoin peg is assumed. Redis reads are batched/cached with bounded latency; missing rates show an unavailable converted price while preserving the native quote.

`MarketAssetLogo` prefers Warehouse vector logos using the reusable `SvgRenderer`. It preserves source viewBoxes, scopes gradient/clip references per instance, and sanitizes self-contained SVG after hydration. Raster/avatar placeholders also cover SSR and invalid vectors.

## Chart and content

The chart uses native SVG without a charting dependency. Pure scale/window/marker calculations live in `chart-math.ts`; the candle layer is memoized separately from pointer interactions. The latest close keeps a direction-colored dashed line and right-axis badge in both candle and line modes. Wheel zoom on the plot uses the same right-edge window as the toolbar buttons. Price/chart subscriptions are isolated from story feeds. Chart and timeline timestamps start in UTC for hydration, then consistently use the reader’s browser timezone.

Hourly through daily intervals, plus 1/5/10/30-minute candles, use epoch-millisecond opening times. Content filters use half-open intervals `[from, to)`; the inclusive Warehouse news endpoint receives `to - 1`. Nearby markers are grouped to remain usable at narrow widths. Markers represent the most recent 100 accessible posts and 100 news items, not all historical content. Pagination remains available in the timeline.

Asset rows show up to two latest accessible related story summaries without hydrating full post documents. List rows and grid footers show 24-hour turnover converted to the selected display currency together with 24-hour base-asset volume; the watchlist button stays in the row actions. The directory only includes assets with a spot market on the selected venue; activity uses that venue ticker and falls back to aggregate asset statistics only when the live ticker is unavailable. Compact figures reuse `formatCount`, while sub-unit volumes retain their precision. Price and story regions reserve fixed space in both layouts; positive/negative changes use the shared financial color tokens. The detail timeline uses `relatedAssets` for symbol matching, with newest posts first. Posts and news share the home feed list/masonry toggle, and post cards reuse the same V2 item chrome, comments, reactions, translation controls, view tracking and signed file resources.

## Extending and verifying

Add venues through `MARKET_VENUES` plus the existing common candle fetcher. Detail charts expose 1m, 5m, 10m, 30m (default), 1h, 4h, and 1d; 10-minute bars are native on Upbit/Bithumb and aggregated from 5-minute candles elsewhere. Keep new chart calculations pure and testable. Future Bout/Mission content can extend typed story markers and timeline tabs without changing the price stream.

Run `yarn test:markets`, `yarn locales:check`, scoped ESLint, and `react-router build`. Local browser checks should use the Fastify origin (currently `http://localhost:3001`) so `/stream/crypto/tickers` is routed correctly.
