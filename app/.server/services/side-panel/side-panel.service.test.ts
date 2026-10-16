import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

import { SIDE_PANEL_ISSUES_LIMIT } from '../../../lib/posts/post-side-panel';

const requirePackage = createRequire(import.meta.url);
const here = new URL('.', import.meta.url);
const now = new Date('2026-10-15T09:00:00Z');
const scope = { viewerId: 'viewer', language: 'ko' };
const resources = {
  filesById: {},
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
};
const page = (items: any[] = []) => ({
  items,
  nextCursor: null,
  resources,
  fetchedAt: now.getTime(),
});

function moduleFrom(
  file: URL,
  mocks: Record<string, any>,
  cache = new Map<string, any>(),
): any {
  const path = fileURLToPath(file);
  if (cache.has(path)) return cache.get(path);
  const module = { exports: {} };
  cache.set(path, module.exports);
  const source = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name === '@prisma/client') return requirePackage(name);
      if (name.startsWith('.'))
        return moduleFrom(new URL(`${name}.ts`, file), mocks, cache);
      throw new Error(`Unexpected live dependency: ${name}`);
    },
    module,
    module.exports,
  );
  return module.exports;
}
function fixture(
  overrides: {
    loadPage?: (args: any) => Promise<any>;
    season?: any;
    candidates?: any[];
    channels?: any[];
  } = {},
) {
  const calls: any[] = [];
  const errors: string[] = [];
  const prisma = {
    post: {
      findMany: async (args: any) => {
        calls.push({ kind: 'candidates', ...args });
        return overrides.candidates ?? [];
      },
    },
    season: {
      findFirst: async (args: any) => {
        calls.push({ kind: 'season', ...args });
        return overrides.season ?? null;
      },
    },
  };
  const mocks = {
    '~/.server/db/prisma/prisma': { prisma },
    '~/lib/posts/post-side-panel': moduleFrom(
      new URL('../../../lib/posts/post-side-panel.ts', here),
      {},
    ),
    '../channels/curated-channels.service': {
      loadCuratedChannels: async (args: any) => {
        calls.push({ kind: 'channels', ...args });
        return overrides.channels ?? [];
      },
    },
    '../posts/home-posts.dto': { toHomePostsPage: (value: any) => value },
    '../discovery/discovery-posts.service': {
      searchDiscoveryPosts: async (args: any) => {
        calls.push({ kind: 'page', ...args });
        return overrides.loadPage
          ? overrides.loadPage(args)
          : page(overrides.candidates ?? []);
      },
      hydrateDiscoveryPostIds: async (ids: string[], args: any) => {
        calls.push({ kind: 'source', ids, ...args });
        return overrides.loadPage ? overrides.loadPage({ ...args, ids }) : page();
      },
    },
    '../posts/utils/build-post-bout-context': {
      publicQuoteMediaUrl: (value: unknown) =>
        typeof value === 'string' && value.startsWith('https://') ? value : null,
    },
    '../posts/utils/read-post-detail-reward-info': {
      readPostDetailRewardInfo: async () => null,
    },
  };
  const service = moduleFrom(new URL('side-panel.service.ts', here), mocks);
  const policy = moduleFrom(new URL('side-panel-policy.ts', here), mocks);
  return {
    ...service,
    ...policy,
    calls,
    errors,
    load: (request: any, signal = new AbortController().signal) =>
      service.loadSidePanelData({
        scope,
        request,
        signal,
        now,
        reportError: (_: unknown, name: string) => {
          errors.push(name);
        },
      }),
  };
}

/** Evaluate only the role/recruitment predicate; access checks are independently asserted below. */
function matches(value: any, filter: any): boolean {
  if (filter === null) return value === null || value === undefined;
  if (filter instanceof Date) return Number(value) === Number(filter);
  if (typeof filter !== 'object') return value === filter;
  return Object.entries(filter).every(([key, condition]: [string, any]) => {
    if (key === 'AND') return condition.every((part: any) => matches(value, part));
    if (key === 'OR') return condition.some((part: any) => matches(value, part));
    if (key === 'is')
      return condition === null ? value == null : !!value && matches(value, condition);
    if (key === 'some')
      return Array.isArray(value) && value.some((item) => matches(item, condition));
    if (key === 'none')
      return !Array.isArray(value) || !value.some((item) => matches(item, condition));
    if (key === 'in') return condition.includes(value);
    if (key === 'not') return !matches(value, condition);
    if (key === 'lte') return value != null && Number(value) <= Number(condition);
    if (key === 'gt') return value != null && Number(value) > Number(condition);
    return matches(value?.[key], condition);
  });
}
const past = new Date('2026-10-01');
const future = new Date('2026-11-01');
function bounty(changes: any = {}) {
  return {
    status: 'OPEN',
    missionId: null,
    opensAt: past,
    submissionsCloseAt: future,
    activePolicyVersion: {
      publishedAt: past,
      seasonPolicyVersion: { publishedAt: past },
    },
    seasonBout: {
      status: 'ACTIVE',
      season: { status: 'ACTIVE', startsAt: past, submissionsEndAt: future },
    },
    ...changes,
  };
}

describe('sidebar recruitment and discovery', () => {
  it('shows open/free participation but never expired, reviewing, canceled or unpublished funded rounds', () => {
    const f = fixture();
    const filter = f.sidebarRecruitmentWhere('viewer', now).AND[1];
    const post = (rounds: any[]) => ({
      boutRoot: { status: 'OPEN', seasons: [{ bounties: rounds }] },
    });
    assert.equal(matches(post([]), filter), true);
    assert.equal(matches(post([bounty()]), filter), true);
    for (const round of [
      bounty({ submissionsCloseAt: now }),
      bounty({ status: 'REVIEWING' }),
      bounty({ status: 'CANCELED' }),
      bounty({
        seasonBout: {
          status: 'ACTIVE',
          season: { status: 'REVIEWING', startsAt: past, submissionsEndAt: future },
        },
      }),
      bounty({
        activePolicyVersion: {
          publishedAt: past,
          seasonPolicyVersion: { publishedAt: null },
        },
      }),
    ])
      assert.equal(matches(post([round]), filter), false);
  });

  it('requires the parent Bout and Mission to remain open', () => {
    const f = fixture();
    const filter = f.sidebarRecruitmentWhere(undefined, now).AND[1];
    assert.equal(
      matches({ boutRoot: { status: 'ARCHIVED', seasons: [] } }, filter),
      false,
    );
    assert.equal(
      matches(
        { mission: { status: 'OPEN', bout: { status: 'OPEN' }, bounties: [bounty()] } },
        filter,
      ),
      true,
    );
    assert.equal(
      matches(
        { mission: { status: 'CLOSED', bout: { status: 'OPEN' }, bounties: [bounty()] } },
        filter,
      ),
      false,
    );
    assert.equal(
      matches(
        { mission: { status: 'OPEN', bout: { status: 'ARCHIVED' }, bounties: [] } },
        filter,
      ),
      false,
    );
  });

  it('public discovery retains visibility, author blocking, publication and role access rules', () => {
    const f = fixture();
    const where = f.discoverableSidebarPostWhere('viewer', now);
    assert.equal(where.visibility, 'PUBLIC');
    assert.equal(where.deletedAt, null);
    assert.deepEqual(where.publishedAt, { not: null, lte: now });
    const serialized = JSON.stringify(where);
    for (const required of [
      'viewer',
      'blockerId',
      'linkOnly',
      'redactedAt',
      'boutRoot',
      'mission',
      'signal',
    ])
      assert.ok(serialized.includes(required), required);
  });

  it('bounds and deduplicates actual topics without empty, overlong or control-character labels', () => {
    const f = fixture();
    assert.deepEqual(
      f.selectSidebarTopics([
        { categories: ['bitcoin', 'ai'], tags: ['#bitcoin', '#시장', ''] },
        { categories: ['bitcoin'], tags: ['시장', 'x'.repeat(81), 'bad\nlabel'] },
      ]),
      [
        { value: 'bitcoin', kind: 'category' },
        { value: '시장', kind: 'tag' },
        { value: 'ai', kind: 'category' },
      ],
    );
  });

  it('rejects incomplete/mixed context IDs and normalizes asset symbols', () => {
    const f = fixture();
    for (const query of [
      'context=unknown',
      'context=post',
      'context=explore&postId=x',
      'context=market&symbol=%3Csvg%3E',
      'context=channel&channelId=' + 'x'.repeat(33),
    ])
      assert.equal(f.parseSidePanelRequest(new URLSearchParams(query)), null);
    assert.deepEqual(
      f.parseSidePanelRequest(new URLSearchParams('context=market&symbol=btc')),
      { context: 'market', symbol: 'BTC' },
    );
  });
});

describe('sidebar data sections', () => {
  for (const [label, request, expectedQueries] of [
    ['default', { context: 'default' }, 2],
    ['explore topics', { context: 'explore' }, 1],
    ['market', { context: 'market' }, 3],
    ['asset', { context: 'market', symbol: 'BTC' }, 3],
    ['channel directory', { context: 'channel' }, 2],
    ['channel detail', { context: 'channel', channelId: 'private-channel' }, 2],
  ] as const) {
    it(`excludes official posts from every ${label} sidebar query before limiting results`, async () => {
      const official = {
        id: 'announcement',
        author: { id: 'official', handle: 'boutlet' },
        categories: ['official-announcement'],
        tags: [],
      };
      const ordinary = Array.from({ length: 80 }, (_, index) => ({
        id: `member-post-${index}`,
        author: { id: `member-${index}`, handle: `member${index}` },
        categories: ['research'],
        tags: [],
      }));
      const f = fixture({
        loadPage: async ({ excludeOfficialPosts, limit }) =>
          page(
            (excludeOfficialPosts ? ordinary : [official, ...ordinary]).slice(0, limit),
          ),
      });
      const data = await f.load(request);
      const queries = f.calls.filter((call) => call.kind === 'page');
      assert.equal(queries.length, expectedQueries);
      for (const call of queries) {
        assert.equal(call.excludeOfficialPosts, true);
        assert.equal(call.userId, scope.viewerId);
        assert.equal(call.surface, 'channelId' in request ? 'channel' : 'sidebar');
      }
      for (const field of ['recruitments', 'stories', 'authors'] as const) {
        const section = data[field];
        if (!section) continue;
        const query = queries.find((call) =>
          field === 'authors'
            ? call.distinctAuthors
            : call.type === (field === 'stories' ? 'stories' : 'recruitment'),
        );
        assert.equal(section.items.length, query.limit);
        assert.ok(section.items.every((post: any) => post.author.handle !== 'boutlet'));
      }
      if (request.context === 'explore' || request.context === 'market')
        assert.deepEqual(data.topics, [{ value: 'research', kind: 'category' }]);
    });
  }

  it('uses separate cached recruitment and story queries and omits empty sections', async () => {
    const f = fixture();
    const result = await f.load({ context: 'default' });
    assert.equal(result.recruitments, null);
    assert.equal(result.stories, null);
    assert.equal(result.season, null);
    assert.equal(f.calls.length, 2);
    const [recruitments, stories] = f.calls;
    assert.equal(recruitments.type, 'recruitment');
    assert.equal(recruitments.openOnly, true);
    assert.equal(recruitments.limit, 3);
    assert.equal(stories.type, 'stories');
    assert.equal(stories.limit, SIDE_PANEL_ISSUES_LIMIT);
    for (const call of f.calls) {
      assert.equal(call.userId, scope.viewerId);
      assert.equal(call.surface, 'sidebar');
      assert.equal(call.summary, true);
      assert.equal(call.sort, 'recommended');
    }
  });
  for (const slowType of ['recruitment', 'stories']) {
    it(`reveals both sections together after slower ${slowType} settles`, async () => {
      let release!: () => void;
      const wait = new Promise<void>((resolve) => {
        release = resolve;
      });
      const f = fixture({
        loadPage: async ({ type }) => {
          if (type === slowType) await wait;
          return page([{ id: type }]);
        },
      });
      let settled = false;
      const response = f.load({ context: 'default' }).then((data: any) => {
        settled = true;
        return data;
      });
      await new Promise<void>((resolve) => setImmediate(resolve));
      assert.equal(settled, false);
      assert.equal(f.calls.length, 2);
      release();
      const data = await response;
      assert.equal(data.recruitments.items[0].id, 'recruitment');
      assert.equal(data.stories.items[0].id, 'stories');
    });
  }
  it('keeps successful sections when another query fails and bounds returned cards', async () => {
    const f = fixture({
      loadPage: async ({ type }) => {
        if (type === 'recruitment') throw new Error('unavailable');
        return page(Array.from({ length: 8 }, (_, index) => ({ id: `${index}` })));
      },
    });
    const data = await f.load({ context: 'default' });
    assert.equal(data.recruitments, null);
    assert.equal(data.stories.items.length, SIDE_PANEL_ISSUES_LIMIT);
    assert.equal(data.stories.nextCursor, null);
    assert.deepEqual(f.errors, ['recruitments']);
  });
  it('never follows relationships from an inaccessible source', async () => {
    const f = fixture();
    const data = await f.load({ context: 'post', postId: 'hidden' });
    assert.equal(data.source, null);
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].kind, 'source');
    assert.deepEqual(f.calls[0].ids, ['hidden']);
  });
  it('scopes Signal siblings to the actual parent and excludes the current post', async () => {
    const f = fixture({
      loadPage: async ({ ids }) =>
        ids?.[0] === 'signal-post'
          ? page([
              {
                id: 'signal-post',
                boutContext: {
                  role: 'SIGNAL',
                  mission: { post: { id: 'mission-post' } },
                  topic: { post: { id: 'bout-post' } },
                },
              },
            ])
          : page(),
    });
    await f.load({ context: 'post', postId: 'signal-post' });
    const siblings = f.calls.find((call) => call.connectedPostType === 'signal');
    assert.equal(siblings.connectedToPostId, 'mission-post');
    assert.deepEqual(siblings.excludeIds, ['signal-post']);
    assert.equal(
      f.calls.find((call) => call.connectedPostType === 'quote').connectedToPostId,
      'signal-post',
    );
    for (const call of f.calls.filter((call) => call.kind === 'page'))
      assert.equal(call.excludeOfficialPosts, true);
  });
  it('derives topics only from recently access-checked cached candidates', async () => {
    const f = fixture({ candidates: [{ categories: ['bitcoin'], tags: ['#시장'] }] });
    const data = await f.load({ context: 'explore' });
    assert.deepEqual(data.topics, [
      { value: 'bitcoin', kind: 'category' },
      { value: '시장', kind: 'tag' },
    ]);
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].recentDays, 7);
    assert.equal(f.calls[0].limit, 80);
    assert.deepEqual(data.channels, []);
  });
  it('keeps all market candidate queries isolated by asset', async () => {
    const f = fixture();
    await f.load({ context: 'market', symbol: 'BTC' });
    assert.equal(f.calls.length, 3);
    for (const call of f.calls) assert.deepEqual(call.relatedAssets, ['BTC']);
    assert.deepEqual(
      f.calls.map((call) => call.limit),
      [2, 3, 80],
    );
  });
  it('uses membership-aware channel scope and distinct public author identities', async () => {
    const f = fixture();
    await f.load({ context: 'channel', channelId: 'private-channel' });
    for (const call of f.calls) {
      assert.equal(call.surface, 'channel');
      assert.equal(call.channelId, 'private-channel');
    }
    const authors = f.calls.find((call) => call.distinctAuthors);
    assert.equal(authors.requireVisibleAuthor, true);
    assert.equal(authors.limit, 3);
  });
  it('retains curated channel recommendations only on the channel directory', async () => {
    const f = fixture({
      channels: [
        {
          id: 'channel',
          slug: 'research',
          name: 'Research',
          shortDescription: null,
          memberCount: 6,
          recentPostCount: 2,
        },
      ],
    });
    const data = await f.load({ context: 'channel' });
    assert.deepEqual(
      data.channels.map((channel: any) => channel.id),
      ['channel'],
    );
    assert.equal(f.calls.filter((call) => call.kind === 'channels').length, 1);
  });
  it('propagates cancellation without returning stale or empty data', async () => {
    const f = fixture();
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(f.load({ context: 'default' }, controller.signal), {
      name: 'AbortError',
    });
    assert.equal(f.calls.length, 0);
  });
});

describe('sidebar resource scope', () => {
  function controller() {
    let loads = 0;
    const { sidePanelLoader } = moduleFrom(
      new URL('../../controllers/side-panel/side-panel.controller.ts', here),
      {
        '~/.server/lib/request-context': { getRequestContext: () => ({}) },
        '~/.server/services/logs/error-log.service': {
          withControllerErrorLog: (_: unknown, load: any) => load,
          reportControllerError: () => undefined,
        },
        '~/.server/services/posts/home-posts.dto': {
          PRIVATE_LIST_HEADERS: { 'Cache-Control': 'private, no-store' },
        },
        '~/.server/services/posts/home-posts.service': {
          getHomePostsScope: async () => scope,
        },
        '~/.server/services/side-panel/side-panel-policy': {
          parseSidePanelRequest: fixture().parseSidePanelRequest,
        },
        '~/.server/services/side-panel/side-panel.service': {
          loadSidePanelData: async () => {
            loads++;
            return { scope, context: 'default' };
          },
        },
        '~/lib/posts/home-posts.types': {
          HOME_POSTS_SCOPE_HEADER: 'X-Boutlet-List-Scope',
          isSameHomePostsScope: (a: any, b: any) =>
            a.viewerId === b.viewerId && a.language === b.language,
        },
      },
    );
    return {
      load: (value?: string) =>
        sidePanelLoader({
          request: new Request('http://test.invalid/resources/side-panel', {
            headers: value ? { 'X-Boutlet-List-Scope': value } : {},
          }),
          context: {},
        }),
      count: () => loads,
    };
  }
  it('rejects stale account/language scopes before loading any data', async () => {
    const f = controller();
    for (const stale of [
      { viewerId: 'previous-account', language: 'ko' },
      { viewerId: 'viewer', language: 'ja' },
    ]) {
      const response = await f.load(JSON.stringify(stale));
      assert.equal(response.status, 409);
      assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    }
    assert.equal(f.count(), 0);
  });
  it('rejects malformed scope and varies successful private responses by language/cookie', async () => {
    const f = controller();
    assert.equal((await f.load('{broken')).status, 400);
    const response = await f.load(JSON.stringify(scope));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Vary'), 'Cookie, Accept-Language');
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(f.count(), 1);
  });
});
