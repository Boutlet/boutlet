import { hashKey, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { Meta, useMatches } from 'react-router';

import { postDetailKey } from '~/lib/posts/post-detail';
import type { PostSeoRouteData } from '~/lib/seo/post-route-seo';

const serverSnapshot = () => undefined;

/** Route meta owns JSON-LD; PageSeo owns React's native title/meta/link elements. */
export function RouteJsonLd() {
  const client = useQueryClient();
  const postMatch = useMatches().find(
    ({ handle }) =>
      handle && typeof handle === 'object' && 'postSeo' in handle && handle.postSeo,
  );
  const data = postMatch?.loaderData as PostSeoRouteData | undefined;
  const key = useMemo(() => data && postDetailKey(data.scope, data.postId), [data]);
  const queryHash = key && hashKey(key);
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!queryHash) return () => undefined;
      return client.getQueryCache().subscribe((event) => {
        if (event.query.queryHash === queryHash) notify();
      });
    },
    [client, queryHash],
  );
  const snapshot = useCallback(
    () => (key ? client.getQueryState(key) : undefined),
    [client, key],
  );
  // Cache changes can remove access or change visibility without a router navigation.
  // Re-render native Meta against that exact page, never a server-global cache.
  useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return <Meta />;
}
