import { useEffect, useState } from 'react';

import {
  getPaywallSaleState,
  type PaywallSaleFields,
} from '~/lib/posts/paywall-sale-status';

/** One-shot boundary timers; no polling or scroll measurement. Background tabs
 * reconcile their clock when visible again. Reading still requires a server fetch. */
export function usePaywallSaleState(sale: PaywallSaleFields = {}) {
  const [now, setNow] = useState(Date.now);
  const state = getPaywallSaleState(sale, now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const visible = () => {
      if (document.visibilityState === 'visible') update();
    };
    const timer =
      state.nextBoundary === undefined
        ? undefined
        : setTimeout(
            update,
            Math.min(2_147_483_647, Math.max(1, state.nextBoundary - Date.now() + 1)),
          );
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', visible);
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [now, state.nextBoundary]);
  return state;
}
