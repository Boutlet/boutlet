import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import {
  getListSession,
  resetListSession,
  setListSession,
} from '~/lib/lists/list-session';

import {
  ACTIVITY_CACHE_GC_TIME,
  ACTIVITY_CACHE_STALE_TIME,
  activityCacheKey,
  consumeActivityReload,
  forceActivityReload,
  loadCachedActivity,
  seedActivityCache,
} from './activity-cache';
import { parseActivityQuery } from './queries';
import type { ActivityPageData, ActivityQuery } from './types';

const scope = { viewerId: 'viewer', language: 'ko' };
const defaultQuery: ActivityQuery = {
  season: null,
  tab: 'participation',
  status: 'all',
  page: 1,
};
function fixture(query: Partial<ActivityQuery> = {}, viewer = scope): ActivityPageData {
  return {
    scope: viewer,
    query: { ...defaultQuery, season: 'season-0', ...query },
    seasons: [],
    season: null,
    summary: {
      participationCount: 1,
      draftCount: 0,
      inProgressCount: 1,
      reviewingCount: 0,
      confirmedRewardCount: 1,
      rewardTotals: [],
      provisionalRewardTotals: [],
      statusCounts: {
        all: 1,
        submitted: 1,
        reviewing: 0,
        results: 0,
        completed: 0,
        draft: 0,
        withdrawn: 0,
      },
    },
    entries: [],
    rewards: [],
    totalCount: 1,
    pageSize: 20,
    hasPreviousPage: false,
    hasNextPage: false,
  };
}
function client() {
  const result = new QueryClient();
  setListSession(result, scope);
  return result;
}
function request(query = '', options?: RequestInit) {
  return new Request(`http://localhost/activity${query ? `?${query}` : ''}`, options);
}
const unexpectedServer = async (): Promise<ActivityPageData> => {
  assert.fail('Fresh scoped cache should avoid another server request');
};

test('SSR seed serves the default URL and canonical season URL without refetching', async () => {
  const cache = client();
  try {
    const initial = fixture();
    seedActivityCache({ client: cache, data: initial, query: defaultQuery });
    for (const query of ['', 'season=season-0']) {
      const result = await loadCachedActivity({
        client: cache,
        request: request(query),
        serverLoader: unexpectedServer,
      });
      assert.equal(result.summary, initial.summary);
      assert.equal(result.generation, getListSession(cache).generation);
    }
    const stored = cache
      .getQueryCache()
      .find({ queryKey: activityCacheKey(scope, defaultQuery) });
    assert.equal(stored?.options.gcTime, ACTIVITY_CACHE_GC_TIME);
    assert.equal(
      cache.getQueryDefaults(activityCacheKey(scope, defaultQuery)).staleTime,
      ACTIVITY_CACHE_STALE_TIME,
    );
  } finally {
    cache.clear();
  }
});

test('first rewards visit loads once, while switching back and browser-forward reuse each tab', async () => {
  const cache = client();
  try {
    const initial = fixture();
    const rewards = fixture({ tab: 'rewards' });
    seedActivityCache({ client: cache, data: initial, query: defaultQuery });
    let calls = 0;
    const first = await loadCachedActivity({
      client: cache,
      request: request('tab=rewards'),
      serverLoader: async () => {
        calls++;
        return rewards;
      },
    });
    assert.equal(first.query.tab, 'rewards');
    const back = await loadCachedActivity({
      client: cache,
      request: request(),
      serverLoader: unexpectedServer,
    });
    assert.equal(back.query.tab, 'participation');
    const forward = await loadCachedActivity({
      client: cache,
      request: request('tab=rewards'),
      serverLoader: unexpectedServer,
    });
    assert.equal(forward.summary, rewards.summary);
    assert.equal(calls, 1);
  } finally {
    cache.clear();
  }
});

test('cached reads and identical SSR seeding do not extend snapshot freshness', async () => {
  const cache = client();
  try {
    const initial = fixture();
    const key = activityCacheKey(scope, defaultQuery);
    seedActivityCache({ client: cache, data: initial, query: defaultQuery });
    const updatedAt = Date.now() - 5_000;
    cache.setQueryData(key, initial, { updatedAt });
    seedActivityCache({ client: cache, data: initial, query: defaultQuery });
    await loadCachedActivity({
      client: cache,
      request: request(),
      serverLoader: unexpectedServer,
    });
    assert.equal(cache.getQueryState(key)?.dataUpdatedAt, updatedAt);
  } finally {
    cache.clear();
  }
});

test('expired or invalidated snapshots fetch current records', async () => {
  for (const stale of ['expired', 'invalidated']) {
    const cache = client();
    try {
      const initial = fixture();
      const key = activityCacheKey(scope, defaultQuery);
      seedActivityCache({ client: cache, data: initial, query: defaultQuery });
      if (stale === 'expired')
        cache.setQueryData(key, initial, {
          updatedAt: Date.now() - ACTIVITY_CACHE_STALE_TIME,
        });
      else await cache.invalidateQueries({ queryKey: key });
      let calls = 0;
      const replacement = fixture();
      const result = await loadCachedActivity({
        client: cache,
        request: request(),
        serverLoader: async () => {
          calls++;
          return replacement;
        },
      });
      assert.equal(calls, 1);
      assert.equal(result.summary, replacement.summary);
    } finally {
      cache.clear();
    }
  }
});

test('forced revalidation also invalidates sibling tabs and is consumed once', async () => {
  const cache = client();
  try {
    seedActivityCache({ client: cache, data: fixture(), query: defaultQuery });
    seedActivityCache({
      client: cache,
      data: fixture({ tab: 'rewards' }),
      query: { ...defaultQuery, tab: 'rewards' },
    });
    forceActivityReload(cache);
    assert.equal(consumeActivityReload(cache), true);
    assert.equal(consumeActivityReload(cache), false);
    let calls = 0;
    for (const tab of ['participation', 'rewards'] as const) {
      await loadCachedActivity({
        client: cache,
        request: request(`tab=${tab}`),
        serverLoader: async () => {
          calls++;
          return fixture({ tab });
        },
      });
    }
    assert.equal(calls, 2);
    await loadCachedActivity({
      client: cache,
      request: request(),
      force: true,
      serverLoader: async () => {
        calls++;
        return fixture();
      },
    });
    assert.equal(calls, 3);
  } finally {
    cache.clear();
  }
});

test('season, status and page select independent cache entries', async () => {
  const cache = client();
  try {
    seedActivityCache({ client: cache, data: fixture(), query: defaultQuery });
    for (const params of [
      'season=season-1',
      'status=draft',
      'status=results',
      'page=2',
    ]) {
      let calls = 0;
      const query = parseActivityQuery(new URLSearchParams(params))!;
      await loadCachedActivity({
        client: cache,
        request: request(params),
        serverLoader: async () => {
          calls++;
          return fixture(query);
        },
      });
      assert.equal(calls, 1, params);
    }
  } finally {
    cache.clear();
  }
});

test('a review or appeal deadline expires a fresh cached filter including an empty results page', async () => {
  const cache = client();
  try {
    const query = { ...defaultQuery, status: 'results' as const };
    const initial = {
      ...fixture(query),
      nextTransitionAt: new Date(Date.now() - 1).toISOString(),
    };
    seedActivityCache({ client: cache, data: initial, query });
    let calls = 0;
    const fresh = fixture(query);
    const result = await loadCachedActivity({
      client: cache,
      request: request('status=results'),
      serverLoader: async () => {
        calls++;
        return fresh;
      },
    });
    assert.equal(calls, 1);
    assert.equal(result.summary, fresh.summary);
    assert.equal(result.entries.length, 0);
  } finally {
    cache.clear();
  }
});

test('authentication reset erases private activity data and caches do not cross viewers or languages', async () => {
  const cache = client();
  try {
    seedActivityCache({ client: cache, data: fixture(), query: defaultQuery });
    setListSession(cache, { viewerId: 'viewer', language: 'ja' });
    let calls = 0;
    await loadCachedActivity({
      client: cache,
      request: request(),
      serverLoader: async () => {
        calls++;
        return fixture({}, { viewerId: 'viewer', language: 'ja' });
      },
    });
    assert.equal(calls, 1);
    resetListSession(cache, false);
    assert.equal(
      cache.getQueryCache().findAll({ queryKey: ['lists', 'activity'] }).length,
      0,
    );
    setListSession(cache, { viewerId: 'other', language: 'ko' });
    const result = await loadCachedActivity({
      client: cache,
      request: request(),
      serverLoader: async () => {
        calls++;
        return fixture({}, { viewerId: 'other', language: 'ko' });
      },
    });
    assert.equal(result.scope.viewerId, 'other');
    assert.equal(calls, 2);
  } finally {
    cache.clear();
  }
});

test('a response from the previous authentication generation is discarded', async () => {
  const cache = client();
  try {
    await assert.rejects(
      loadCachedActivity({
        client: cache,
        request: request(),
        serverLoader: async () => {
          resetListSession(cache, false);
          setListSession(cache, { viewerId: 'other', language: 'ko' });
          return fixture();
        },
      }),
      (error: unknown) => error instanceof Response && error.status === 409,
    );
    assert.equal(
      cache.getQueryCache().findAll({ queryKey: ['lists', 'activity'] }).length,
      0,
    );
    assert.equal(getListSession(cache).session?.viewerId, 'other');
  } finally {
    cache.clear();
  }
});

test('aborted navigation neither returns cached private records nor seeds late responses', async () => {
  const cache = client();
  try {
    seedActivityCache({ client: cache, data: fixture(), query: defaultQuery });
    const first = new AbortController();
    first.abort();
    await assert.rejects(
      loadCachedActivity({
        client: cache,
        request: request('', { signal: first.signal }),
        serverLoader: unexpectedServer,
      }),
      { name: 'AbortError' },
    );
    const second = new AbortController();
    await assert.rejects(
      loadCachedActivity({
        client: cache,
        request: request('tab=rewards', { signal: second.signal }),
        serverLoader: async () => {
          second.abort();
          return fixture({ tab: 'rewards' });
        },
      }),
      { name: 'AbortError' },
    );
    assert.equal(
      cache.getQueryData(activityCacheKey(scope, { ...defaultQuery, tab: 'rewards' })),
      undefined,
    );
  } finally {
    cache.clear();
  }
});

test('malformed query state and explicit route-language changes must reach server validation', async () => {
  const cache = client();
  try {
    seedActivityCache({ client: cache, data: fixture(), query: defaultQuery });
    await assert.rejects(
      loadCachedActivity({
        client: cache,
        request: request('tab=rewards&tab=participation'),
        serverLoader: async () => {
          throw new Response('Bad query', { status: 400 });
        },
      }),
      (error: unknown) => error instanceof Response && error.status === 400,
    );
    let calls = 0;
    await loadCachedActivity({
      client: cache,
      request: new Request('http://localhost/ja/explore'),
      serverLoader: async () => {
        calls++;
        return fixture({}, { viewerId: 'viewer', language: 'ja' });
      },
    });
    assert.equal(calls, 1);
  } finally {
    cache.clear();
  }
});

test('server-clamped page and requested page aliases reuse one snapshot', async () => {
  const cache = client();
  try {
    const result = await loadCachedActivity({
      client: cache,
      request: request('season=season-0&page=99'),
      serverLoader: async () => fixture({ page: 2 }),
    });
    assert.equal(result.query.page, 2);
    for (const params of ['season=season-0&page=99', 'season=season-0&page=2']) {
      const cached = await loadCachedActivity({
        client: cache,
        request: request(params),
        serverLoader: unexpectedServer,
      });
      assert.equal(cached.query.page, 2);
    }
  } finally {
    cache.clear();
  }
});

test('an in-flight old-language response cannot restore the previous language session', async () => {
  const cache = client();
  try {
    await assert.rejects(
      loadCachedActivity({
        client: cache,
        request: request(),
        serverLoader: async () => {
          setListSession(cache, { viewerId: 'viewer', language: 'ja' });
          return fixture();
        },
      }),
      (error: unknown) => error instanceof Response && error.status === 409,
    );
    assert.equal(getListSession(cache).session?.language, 'ja');
    assert.equal(
      cache.getQueryCache().findAll({ queryKey: ['lists', 'activity'] }).length,
      0,
    );
  } finally {
    cache.clear();
  }
});

test('notification focus bypasses fresh cached data so a formerly provisional result resolves its current stage', async () => {
  const cache = client();
  try {
    const old = fixture({ submissionId: 'submission', status: 'results' });
    seedActivityCache({
      client: cache,
      data: old,
      query: { ...defaultQuery, submissionId: 'submission' },
    });
    let requests = 0;
    const next = await loadCachedActivity({
      client: cache,
      request: request('submissionId=submission'),
      serverLoader: async () => {
        requests++;
        return fixture({ submissionId: 'submission', status: 'completed' });
      },
    });
    assert.equal(requests, 1);
    assert.equal(next.query.status, 'completed');
  } finally {
    cache.clear();
  }
});
