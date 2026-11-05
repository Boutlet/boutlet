import { createMixedSources } from './mixed-feed.sources';
import { createMixedFeedCache } from './mixed-feed-cache';
import { createMarketMixedLoader } from './mixed-feed-core';

export { MarketMixedFeedError } from './mixed-feed-core';

const cache = createMixedFeedCache();

export const loadMarketMixedPage = createMarketMixedLoader({
  store: cache.store,
  sources: createMixedSources(cache),
});
