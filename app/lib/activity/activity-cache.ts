import type { QueryClient } from '@tanstack/react-query';

import { getSitePathLanguage } from '~/lib/i18n/site-path';
import {
  getListSession,
  isListGenerationCurrent,
  setListSession,
} from '~/lib/lists/list-session';

import { activityTransitionAt } from './activity-transition';
import { parseActivityQuery } from './queries';
import type { ActivityPageData, ActivityQuery } from './types';

export const ACTIVITY_CACHE_STALE_TIME = 60_000;
export const ACTIVITY_CACHE_GC_TIME = 5 * 60_000;
const ACTIVITY_CACHE_PREFIX = ['lists', 'activity'] as const;
const reloads = new WeakSet<QueryClient>();

export function activityCacheKey(scope: ActivityPageData['scope'], query: ActivityQuery) {
  return [...ACTIVITY_CACHE_PREFIX, scope, query] as const;
}

/** The initial server-rendered page and its canonical URL share one snapshot. */
export function seedActivityCache({
  client,
  data,
  query = data.query,
}: {
  client: QueryClient;
  data: ActivityPageData;
  query?: ActivityQuery;
}) {
  if (!data.scope.viewerId) return;
  client.setQueryDefaults(ACTIVITY_CACHE_PREFIX, {
    staleTime: ACTIVITY_CACHE_STALE_TIME,
    gcTime: ACTIVITY_CACHE_GC_TIME,
  });
  for (const key of [
    activityCacheKey(data.scope, query),
    activityCacheKey(data.scope, data.query),
  ]) {
    if (client.getQueryData(key) !== data) client.setQueryData(key, data);
  }
}

/** Revalidation after mutations must also refresh the other cached activity tab. */
export function forceActivityReload(client: QueryClient) {
  reloads.add(client);
  void client.invalidateQueries({ queryKey: ACTIVITY_CACHE_PREFIX, refetchType: 'none' });
}

export function consumeActivityReload(client: QueryClient) {
  const force = reloads.has(client);
  reloads.delete(client);
  return force;
}

export async function loadCachedActivity({
  client,
  request,
  serverLoader,
  force = false,
}: {
  client: QueryClient;
  request: Request;
  serverLoader: () => Promise<ActivityPageData>;
  force?: boolean;
}): Promise<ActivityPageData & { generation: number }> {
  request.signal.throwIfAborted();
  const { session, generation } = getListSession(client);
  const url = new URL(request.url);
  const query = parseActivityQuery(url.searchParams);
  const routeLanguage = getSitePathLanguage(url.pathname);
  if (
    !force &&
    query &&
    !query.submissionId &&
    !query.rewardId &&
    session?.viewerId &&
    (!routeLanguage || routeLanguage === session.language)
  ) {
    const cached = client.getQueryState<ActivityPageData>(
      activityCacheKey(session, query),
    );
    if (
      cached?.data &&
      !cached.isInvalidated &&
      Date.now() - cached.dataUpdatedAt < ACTIVITY_CACHE_STALE_TIME &&
      Date.now() < (activityTransitionAt(cached.data) ?? Infinity)
    ) {
      return { ...cached.data, generation };
    }
  }
  const result = await serverLoader();
  request.signal.throwIfAborted();
  const currentSession = getListSession(client).session;
  if (
    !isListGenerationCurrent(client, generation) ||
    (session && currentSession && session.language !== currentSession.language)
  ) {
    throw new Response('Activity session changed', { status: 409 });
  }
  setListSession(client, result.scope);
  // Malformed query strings are always handled by the server, never cached as defaults.
  if (query) seedActivityCache({ client, data: result, query });
  return { ...result, generation: getListSession(client).generation };
}
