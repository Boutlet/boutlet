import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverTimeZone = () => 'UTC';

/** Hydrate with UTC, then use the same browser zone across charts and stories. */
export function useMarketTimeZone() {
  return useSyncExternalStore(subscribe, browserTimeZone, serverTimeZone);
}
