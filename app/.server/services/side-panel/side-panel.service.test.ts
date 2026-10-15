import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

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
    '../posts/posts-list.service': {
      searchPostsList: async (args: any) => {
        calls.push({ kind: 'page', ...args });
        return overrides.loadPage ? overrides.loadPage(args) : page();
      },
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
  it('omits empty sections and never loads the removed season card', async () => {
    const f = fixture({ season: { id: 'active-season', title: 'Season 0' } });
    const result = await f.load({ context: 'default' });
    assert.equal(result.season, null);
    assert.equal(result.recruitments, null);
    assert.equal(result.stories, null);
    assert.equal(result.authors, null);
    assert.deepEqual(result.scope, scope);
    assert.equal(f.calls.filter((call) => call.kind === 'page').length, 2);
    assert.equal(
      f.calls.some((call) => call.kind === 'season'),
      false,
    );
  });

  it('returns three recruitments and up to five ranked ordinary/Signal issues, excluding all Bouts and Missions', async () => {
    const recruitments = Array.from({ length: 4 }, (_, index) => ({
      id: `join-${index}`,
    }));
    const candidates = [
      { id: 'bout-open', boutRoot: { status: 'OPEN' }, mission: null },
      { id: 'ordinary-1', boutRoot: null, mission: null },
      { id: 'mission-open', boutRoot: null, mission: { status: 'OPEN' } },
      { id: 'signal-1', boutRoot: null, mission: null, signal: { id: 'signal-1' } },
      { id: 'bout-closed', boutRoot: { status: 'CLOSED' }, mission: null },
      { id: 'ordinary-2', boutRoot: null, mission: null },
      { id: 'mission-closed', boutRoot: null, mission: { status: 'CLOSED' } },
      { id: 'signal-2', boutRoot: null, mission: null, signal: { id: 'signal-2' } },
      { id: 'ordinary-3', boutRoot: null, mission: null },
      { id: 'ordinary-4', boutRoot: null, mission: null },
    ];
    const f = fixture({
      loadPage: async ({ orderBy, additionalWhere }) =>
        page(
          orderBy === 'three-day-engagement-desc'
            ? candidates.filter((post) => matches(post, additionalWhere.AND[1]))
            : recruitments,
        ),
    });
    const result = await f.load({ context: 'default' });
    assert.deepEqual(result.recruitments.items, recruitments.slice(0, 3));
    assert.deepEqual(
      result.stories.items.map(({ id }: { id: string }) => id),
      ['ordinary-1', 'signal-1', 'ordinary-2', 'signal-2', 'ordinary-3'],
    );
    const calls = f.calls.filter((call) => call.kind === 'page');
    assert.deepEqual(
      calls.map((call) => call.limit),
      [3, 5],
    );
    for (const call of calls) {
      assert.equal(call.userId, 'viewer');
      assert.equal(call.excludeBlockedUsers, true);
    }
    assert.deepEqual(
      calls[1].additionalWhere.AND[0],
      f.discoverableSidebarPostWhere('viewer', now),
    );
    assert.equal(result.stories.nextCursor, null);
  });

  for (const slowSection of ['recruitments', 'issues']) {
    it(`waits for slower ${slowSection} before publishing either default list`, async () => {
      let release!: () => void;
      const wait = new Promise<void>((resolve) => {
        release = resolve;
      });
      const f = fixture({
        loadPage: async ({ orderBy }) => {
          const section =
            orderBy === 'three-day-engagement-desc' ? 'issues' : 'recruitments';
          if (section === slowSection) await wait;
          return page([{ id: section }]);
        },
      });
      let settled = false;
      const response = f.load({ context: 'default' }).then((result: any) => {
        settled = true;
        return result;
      });
      await new Promise<void>((resolve) => setImmediate(resolve));
      assert.equal(f.calls.filter((call) => call.kind === 'page').length, 2);
      assert.equal(settled, false);
      release();
      const result = await response;
      assert.equal(result.recruitments.items[0].id, 'recruitments');
      assert.equal(result.stories.items[0].id, 'issues');
    });
  }

  it('omits issues when only Bout and Mission candidates are available', async () => {
    const candidates = [
      { id: 'bout', boutRoot: { status: 'OPEN' }, mission: null },
      { id: 'mission', boutRoot: null, mission: { status: 'OPEN' } },
    ];
    const f = fixture({
      loadPage: async ({ orderBy, additionalWhere }) =>
        page(
          orderBy === 'three-day-engagement-desc'
            ? candidates.filter((post) => matches(post, additionalWhere.AND[1]))
            : candidates,
        ),
    });
    const result = await f.load({ context: 'default' });
    assert.equal(result.recruitments.items.length, 2);
    assert.equal(result.stories, null);
  });

  for (const failedSection of ['recruitments', 'issues']) {
    it(`keeps the other list when ${failedSection} fails`, async () => {
      const f = fixture({
        loadPage: async ({ orderBy }) => {
          const section =
            orderBy === 'three-day-engagement-desc' ? 'issues' : 'recruitments';
          if (section === failedSection) throw new Error('database timeout');
          return page([{ id: section }]);
        },
      });
      const result = await f.load({ context: 'default' });
      assert.equal(result.season, null);
      assert.equal(
        result.recruitments?.items[0].id ?? null,
        failedSection === 'recruitments' ? null : 'recruitments',
      );
      assert.equal(
        result.stories?.items[0].id ?? null,
        failedSection === 'issues' ? null : 'issues',
      );
      assert.deepEqual(f.errors, [failedSection]);
    });
  }

  it('does not follow parent or child IDs when the current post is inaccessible', async () => {
    const f = fixture();
    const result = await f.load({ context: 'post', postId: 'hidden-source' });
    assert.equal(result.source, null);
    assert.equal(result.parent, null);
    assert.equal(f.calls.filter((call) => call.kind === 'page').length, 1);
  });

  it('loads sibling Signals from the actual parent and excludes the current Signal', async () => {
    let count = 0;
    const f = fixture({
      loadPage: async () =>
        count++ === 0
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
    assert.ok(JSON.stringify(siblings.additionalWhere).includes('signal-post'));
    assert.equal(
      f.calls.find((call) => call.connectedPostType === 'quote').connectedToPostId,
      'signal-post',
    );
  });

  it('loads only recent public topics for explore without querying channel recommendations', async () => {
    const f = fixture({
      candidates: [{ categories: ['bitcoin'], tags: ['#시장'] }],
      channels: [{ id: 'unused-channel' }],
    });
    const result = await f.load({ context: 'explore' });
    assert.deepEqual(result.topics, [
      { value: 'bitcoin', kind: 'category' },
      { value: '시장', kind: 'tag' },
    ]);
    assert.deepEqual(result.channels, []);
    assert.equal(f.calls.length, 1);
    const candidate = f.calls[0];
    assert.equal(candidate.kind, 'candidates');
    assert.deepEqual(candidate.where.AND, [
      f.discoverableSidebarPostWhere('viewer', now),
      { publishedAt: { gte: new Date(now.getTime() - 7 * 86_400_000), lte: now } },
    ]);
    assert.equal(candidate.take, 80);
    assert.deepEqual(candidate.select, { categories: true, tags: true });
  });

  it('retains curated channel recommendations on the channel directory', async () => {
    const f = fixture({
      channels: [
        {
          id: 'channel-one',
          slug: 'research',
          name: 'Research',
          shortDescription: null,
          memberCount: 6,
          recentPostCount: 2,
        },
      ],
    });
    const result = await f.load({ context: 'channel' });
    assert.deepEqual(
      result.channels.map((channel: any) => channel.id),
      ['channel-one'],
    );
    const recommendations = f.calls.filter((call) => call.kind === 'channels');
    assert.equal(recommendations.length, 1);
    assert.deepEqual(recommendations[0].scope, scope);
  });

  it('scopes all market candidate queries to the chosen asset', async () => {
    const f = fixture();
    await f.load({ context: 'market', symbol: 'BTC' });
    for (const call of f.calls)
      assert.ok(JSON.stringify(call.additionalWhere ?? call.where).includes('BTC'));
    assert.equal(f.calls.filter((call) => call.kind === 'page').length, 2);
  });

  it('keeps exact-channel recent authors behind membership checks and hydrates a bounded distinct set', async () => {
    const f = fixture({ candidates: [{ id: 'post-one' }, { id: 'post-two' }] });
    await f.load({ context: 'channel', channelId: 'private-channel' });
    const candidate = f.calls.find((call) => call.kind === 'candidates');
    assert.deepEqual(candidate.distinct, ['authorId']);
    assert.equal(candidate.take, 3);
    assert.ok(JSON.stringify(candidate.where).includes('members'));
    assert.ok(JSON.stringify(candidate.where).includes('private-channel'));
    for (const call of f.calls.filter((call) => call.kind === 'page'))
      assert.equal(call.channelId, 'private-channel');
  });

  it('propagates request cancellation instead of silently returning empty data', async () => {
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
