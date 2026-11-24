import { useEffect, useRef } from 'react';

import { serviceResourcePath } from '~/lib/paid-services/paths';

/** Private stream carries invalidations; the owner-scoped GET remains authoritative. */
export function useServiceDeliveryEvents(path: string | null, refresh: () => unknown) {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);
  useEffect(() => {
    if (!path || typeof EventSource === 'undefined') return;
    const source = new EventSource(serviceResourcePath(path));
    const update = () => {
      void latest.current();
    };
    source.onmessage = update;
    source.onopen = update;
    return () => source.close();
  }, [path]);
}
