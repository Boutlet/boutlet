import { useEffect, useLayoutEffect, useState } from 'react';
import { useLocation } from 'react-router';

import { createUserActivityReporter } from '~/lib/users/user-activity';

/** Root-only activity observation. Cache-only route commits still reach this hook;
 * loaders, prefetches, polling and idle visible tabs do not record activity.
 */
export function useUserActivity(viewerId: string | null) {
  const { pathname, search } = useLocation();
  const [current] = useState(createUserActivityReporter);

  useLayoutEffect(() => {
    current.setViewer(viewerId);
    return () => current.setViewer(null);
  }, [current, viewerId]);

  useEffect(() => {
    const report = () => current.report();
    document.addEventListener('visibilitychange', report);
    window.addEventListener('focus', report);
    window.addEventListener('pageshow', report);
    return () => {
      document.removeEventListener('visibilitychange', report);
      window.removeEventListener('focus', report);
      window.removeEventListener('pageshow', report);
      current.dispose();
    };
  }, [current]);

  // useLocation changes after navigation commits. Hash-only changes are excluded.
  useEffect(() => {
    current.report();
  }, [current, viewerId, pathname, search]);
}
