import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

import { toCursor } from '~/.server/db/prisma/search/cursor';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import {
  EXPLORE_ISSUES_LIMIT,
  EXPLORE_RECRUITMENTS_LIMIT,
  EXPLORE_TOPIC_DEFINITIONS,
} from '~/lib/explore/explore-filters';

import {
  parseWindowedPostsCursor,
  selectWindowedPostIds,
} from '../posts/utils/select-windowed-posts';
import {
  explorePostsWhere,
  exploreTopicWhere,
  isValidExplorePostsCursor,
  parseExplorePostsQuery,
} from './explore-posts-policy';

const here = new URL('.', import.meta.url);
const now = new Date('2026-10-15T09:00:00Z');
const past = new Date('2026-10-01T00:00:00Z');
const future = new Date('2026-11-01T00:00:00Z');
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
  fetchedAt: 123,
});

function moduleFrom(file: URL, mocks: Record<string, any>): any {
  const module = { exports: {} };
  const source = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      throw new Error(`Unexpected live dependency in ${fileURLToPath(file)}: ${name}`);
    },
    module,
    module.exports,
  );
  return module.exports;
}

/** Small evaluator for the Prisma predicates under test; fixtures are not database writes. */
function matches(value: any, filter: any): boolean {
  if (filter === null) return value == null;
  if (filter instanceof Date) return Number(value) === Number(filter);
  if (typeof filter !== 'object') return value === filter;
  return Object.entries(filter).every(([key, condition]: [string, any]) => {
    if (key === 'AND')
      return (Array.isArray(condition) ? condition : [condition]).every((part: any) =>
        matches(value, part),
      );
    if (key === 'OR') return condition.some((part: any) => matches(value, part));
    if (key === 'NOT')
      return !(Array.isArray(condition) ? condition : [condition]).some((part: any) =>
        matches(value, part),
      );
    if (key === 'is')
      return condition === null
        ? value == null
        : value != null && matches(value, condition);
    if (key === 'isNot') return !matches(value, { is: condition });
    if (key === 'some')
      return Array.isArray(value) && value.some((item) => matches(item, condition));
    if (key === 'none')
      return !Array.isArray(value) || !value.some((item) => matches(item, condition));
    if (key === 'in') return condition.includes(value);
    if (key === 'not') return !matches(value, condition);
    if (key === 'hasSome')
      return Array.isArray(value) && value.some((item) => condition.includes(item));
    if (key === 'isEmpty')
      return Array.isArray(value) && (value.length === 0) === condition;
    if (key === 'lte') return value != null && Number(value) <= Number(condition);
    if (key === 'gt') return value != null && value > condition;
    if (key === 'lt') return value != null && value < condition;
    if (key === 'gte') return value != null && value >= condition;
    return matches(value?.[key], condition);
  });
}
function post(changes: any = {}) {
  return {
    id: 'post',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    type: 'NOTE',
    publishedAt: past,
    createdAt: past,
    deletedAt: null,
    accessMode: 'FREE',
    document: {},
    paywalls: [],
    authorId: 'author',
    author: { isActive: true, deletedAt: null, blockedBy: [] },
    channelId: null,
    categories: [],
    tags: [],
    ...changes,
  };
}
function bout(changes: any = {}) {
  return {
    status: 'OPEN',
    publishedAt: past,
    redactedAt: null,
    channelId: null,
    rootPostId: null,
    seasons: [],
    ...changes,
  };
}
function mission(changes: any = {}) {
  return {
    status: 'OPEN',
    publishedAt: past,
    redactedAt: null,
    postId: null,
    bout: bout(),
    bounties: [],
    ...changes,
  };
}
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

const where = (section: 'issues' | 'participation', category: 'all' | 'crypto' = 'all') =>
  explorePostsWhere({ section, category }, scope.viewerId, now);

describe('Explore public type discovery', () => {
  it('includes channel-less ordinary posts and Signals in issues, excluding Bout/Mission roles', () => {
    const signal = { status: 'ACTIVE', bout: bout(), missionId: null };
    assert.equal(matches(post(), where('issues')), true);
    assert.equal(matches(post({ signal }), where('issues')), true);
    assert.equal(matches(post({ boutRoot: bout() }), where('issues')), false);
    assert.equal(matches(post({ mission: mission() }), where('issues')), false);
    assert.equal(
      matches(post({ boutRoot: bout(), signal }), where('participation')),
      false,
    );
    assert.equal(
      matches(post({ mission: mission(), signal }), where('participation')),
      false,
    );
  });

  it('combines open/free Bout and Mission in one feed without ordinary posts or Signals', () => {
    assert.equal(matches(post({ boutRoot: bout() }), where('participation')), true);
    assert.equal(matches(post({ mission: mission() }), where('participation')), true);
    assert.equal(matches(post(), where('participation')), false);
    assert.equal(
      matches(
        post({ signal: { status: 'ACTIVE', bout: bout(), missionId: null } }),
        where('participation'),
      ),
      false,
    );
    assert.equal(
      matches(post({ boutRoot: bout({ status: 'ARCHIVED' }) }), where('participation')),
      false,
    );
    assert.equal(
      matches(post({ mission: mission({ status: 'CLOSED' }) }), where('participation')),
      false,
    );
    assert.equal(
      matches(
        post({ mission: mission({ bout: bout({ status: 'ARCHIVED' }) }) }),
        where('participation'),
      ),
      false,
    );
  });

  it('never promotes private/link-only/inactive/deleted/blocked or future posts', () => {
    const publicChannel = {
      status: 'ACTIVE',
      visibility: 'PUBLIC',
      linkOnly: false,
      deletedAt: null,
    };
    const hidden = [
      post({ visibility: 'PRIVATE' }),
      post({ status: 'DRAFT' }),
      post({ deletedAt: past }),
      post({ publishedAt: future }),
      post({ document: null }),
      post({ author: { isActive: false, deletedAt: null } }),
      post({ author: { isActive: true, deletedAt: past } }),
      post({
        author: { isActive: true, deletedAt: null, blockedBy: [{ blockerId: 'viewer' }] },
      }),
      ...[
        { visibility: 'PRIVATE' },
        { linkOnly: true },
        { status: 'INACTIVE' },
        { deletedAt: past },
      ].map((changes) =>
        post({ channelId: 'channel', channel: { ...publicChannel, ...changes } }),
      ),
    ];
    for (const candidate of hidden)
      assert.equal(matches(candidate, where('issues')), false, JSON.stringify(candidate));
    assert.equal(
      matches(post({ channelId: 'channel', channel: publicChannel }), where('issues')),
      true,
    );
    assert.equal(
      matches(
        post({ accessMode: 'PREMIUM', paywalls: [{ status: 'ACTIVE' }] }),
        where('issues'),
      ),
      true,
      'public metadata remains eligible; the shared hydrator masks premium bodies',
    );
  });

  it('retains role redaction and parent publication rules for Signals', () => {
    for (const signal of [
      { status: 'HIDDEN', bout: bout(), missionId: null },
      { status: 'WITHDRAWN', bout: bout(), missionId: null },
      { status: 'ACTIVE', bout: bout({ redactedAt: past }), missionId: null },
      { status: 'ACTIVE', bout: bout({ status: 'DRAFT' }), missionId: null },
      {
        status: 'ACTIVE',
        bout: bout(),
        missionId: 'mission',
        mission: mission({ redactedAt: past }),
      },
    ])
      assert.equal(matches(post({ signal }), where('issues')), false);
  });

  it('enforces Bounty and season windows before offering a funded recruitment', () => {
    const root = (round: any) =>
      post({ boutRoot: bout({ seasons: [{ bounties: [round] }] }) });
    assert.equal(matches(root(bounty()), where('participation')), true);
    for (const round of [
      bounty({ submissionsCloseAt: now }),
      bounty({ status: 'REVIEWING' }),
      bounty({ status: 'FINALIZED' }),
      bounty({ status: 'CANCELED' }),
      bounty({
        activePolicyVersion: {
          publishedAt: past,
          seasonPolicyVersion: { publishedAt: null },
        },
      }),
      bounty({
        seasonBout: {
          status: 'ACTIVE',
          season: { status: 'ACTIVE', startsAt: past, submissionsEndAt: now },
        },
      }),
    ])
      assert.equal(matches(root(round), where('participation')), false);
  });
});

describe('Explore classification topic predicates', () => {
  const definition = EXPLORE_TOPIC_DEFINITIONS.crypto;
  it('uses classifications/tags outside curated channels without restricting all', () => {
    const topic = exploreTopicWhere('crypto', 'viewer', now);
    assert.equal(matches(post({ categories: [definition.categories[0]] }), topic), true);
    assert.equal(matches(post({ tags: [definition.tags[0]] }), topic), true);
    assert.equal(matches(post({ tags: [`#${definition.tags[0]}`] }), topic), true);
    assert.equal(
      matches(post({ categories: ['unrelated-classification'] }), topic),
      false,
    );
    assert.deepEqual(exploreTopicWhere('all', 'viewer', now), {});
  });

  it('only uses curated-channel fallback for entirely unclassified posts', () => {
    const topic = exploreTopicWhere('crypto', 'viewer', now);
    const channel = { slug: definition.channelSlugs[0] };
    assert.equal(matches(post({ channel }), topic), true);
    assert.equal(
      matches(post({ channel, categories: ['unrelated-classification'] }), topic),
      false,
    );
    assert.equal(matches(post({ channel, tags: ['unrelated-tag'] }), topic), false);
    assert.equal(matches(post({ channel: { slug: 'not-curated' } }), topic), false);
  });

  it('inherits a public parent topic for unclassified Mission and Signal only', () => {
    const topic = exploreTopicWhere('crypto', 'viewer', now);
    const missionTopic = exploreTopicWhere('crypto', 'viewer', now, 'participation');
    const parent = post({ categories: [definition.categories[0]] });
    const parentBout = bout({ rootPostId: parent.id, rootPost: parent });
    const task = mission({ bout: parentBout });
    assert.equal(matches(post({ mission: task }), missionTopic), true);
    assert.equal(
      matches(post({ signal: { missionId: null, bout: parentBout } }), topic),
      true,
    );
    assert.equal(
      matches(
        post({
          signal: {
            missionId: 'task',
            mission: { ...task, postId: 'task', post: post() },
          },
        }),
        topic,
      ),
      true,
    );
    assert.equal(
      matches(
        post({ mission: task, categories: ['unrelated-classification'] }),
        missionTopic,
      ),
      false,
    );
    assert.equal(
      matches(post({ mission: task, tags: ['unrelated-tag'] }), missionTopic),
      false,
    );
    assert.equal(
      matches(post({ originalPost: parent }), topic),
      false,
      'ordinary quotes do not infer a topic from arbitrary references',
    );
  });

  it('omits Signal inheritance from participation and Mission inheritance from issues', () => {
    const parent = post({ categories: [definition.categories[0]] });
    const parentBout = bout({ rootPostId: parent.id, rootPost: parent });
    const candidateMission = post({ mission: mission({ bout: parentBout }) });
    const candidateSignal = post({ signal: { missionId: null, bout: parentBout } });
    const participationTopic = exploreTopicWhere(
      'crypto',
      'viewer',
      now,
      'participation',
    );
    const issuesTopic = exploreTopicWhere('crypto', 'viewer', now, 'issues');
    assert.equal(matches(candidateMission, participationTopic), true);
    assert.equal(matches(candidateSignal, participationTopic), false);
    assert.equal(matches(candidateMission, issuesTopic), false);
    assert.equal(matches(candidateSignal, issuesTopic), true);
    // Guard the query plan against reintroducing unreachable join subtrees.
    assert.equal(/"signal":/.test(JSON.stringify(participationTopic)), false);
    const finance = exploreTopicWhere('finance', 'viewer', now, 'participation');
    assert.equal(JSON.stringify(finance).includes('"slug":{"in":[]}'), false);
  });

  it('retains parent-role redaction gates outside the shallow topic predicate', () => {
    const parent = post({ categories: [definition.categories[0]] });
    const parentBout = bout({
      rootPostId: parent.id,
      rootPost: parent,
      redactedAt: past,
    });
    assert.equal(
      matches(
        post({ mission: mission({ bout: parentBout }) }),
        where('participation', 'crypto'),
      ),
      false,
    );
    assert.equal(
      matches(
        post({ signal: { status: 'ACTIVE', missionId: null, bout: parentBout } }),
        where('issues', 'crypto'),
      ),
      false,
    );
    const hiddenMission = mission({ postId: parent.id, post: parent, redactedAt: past });
    assert.equal(
      matches(
        post({
          signal: {
            status: 'ACTIVE',
            missionId: 'mission',
            mission: hiddenMission,
            bout: bout(),
          },
        }),
        where('issues', 'crypto'),
      ),
      false,
    );
  });

  it('never uses hidden or blocked representative posts to infer a topic', () => {
    const topic = exploreTopicWhere('crypto', 'viewer', now);
    const participationTopic = exploreTopicWhere(
      'crypto',
      'viewer',
      now,
      'participation',
    );
    for (const hidden of [
      { visibility: 'PRIVATE' },
      { status: 'DRAFT' },
      { deletedAt: past },
      {
        author: { isActive: true, deletedAt: null, blockedBy: [{ blockerId: 'viewer' }] },
      },
    ]) {
      const parent = post({ categories: [definition.categories[0]], ...hidden });
      const parentBout = bout({ rootPostId: parent.id, rootPost: parent });
      assert.equal(
        matches(post({ mission: mission({ bout: parentBout }) }), participationTopic),
        false,
      );
      assert.equal(
        matches(post({ signal: { missionId: null, bout: parentBout } }), topic),
        false,
      );
    }
  });
});

describe('Explore endpoint request validation', () => {
  const cursor = toCursor({ id: 'next-post', publishedAt: past, createdAt: past });
  it('accepts valid categories and exact latest-post cursors', () => {
    for (const category of ['all', 'crypto', 'finance', 'ai', 'society'])
      assert.deepEqual(
        parseExplorePostsQuery(
          new URLSearchParams({ category, section: 'participation', cursor }),
          now,
        ),
        {
          request: { category, section: 'participation' },
          cursor,
        },
      );
    assert.deepEqual(parseExplorePostsQuery(new URLSearchParams(), now), {
      request: { category: 'all', section: 'issues' },
      cursor: null,
    });
  });

  it('accepts only genuine three-day ranking cursors for issue pagination', () => {
    const value = {
      id: 'ranked-post',
      publishedAt: past,
      asOf: now,
      reactionCount: 8,
      readCount: 20,
      commentCount: 3,
      windowDays: 3,
    };
    const cursor = toCursor(value);
    assert.equal(isValidExplorePostsCursor(cursor, 'issues', now), true);
    assert.deepEqual(
      parseExplorePostsQuery(new URLSearchParams({ section: 'issues', cursor }), now),
      {
        request: { category: 'all', section: 'issues' },
        cursor,
      },
    );
    for (const invalid of [
      { ...value, windowDays: 7 },
      { ...value, readCount: -1 },
      { ...value, asOf: future },
      { ...value, publishedAt: future },
      { ...value, extra: true },
    ])
      assert.equal(isValidExplorePostsCursor(toCursor(invalid), 'issues', now), false);
    assert.equal(isValidExplorePostsCursor(cursor, 'participation', now), false);
  });

  it('rejects malformed requests, duplicate parameters and client overrides', () => {
    for (const query of [
      'category=trading',
      'section=quote',
      'section=bout',
      'section=mission',
      'section=participation&section=participation',
      'category=all&category=ai',
      'limit=100',
      'channelId=private',
      'cursor=',
      'section=participation&cursor=not-json',
      `section=issues&cursor=${cursor}`,
    ])
      assert.equal(parseExplorePostsQuery(new URLSearchParams(query), now), null, query);
  });

  it('rejects partial, extra-key, invalid-date and future recruitment cursors', () => {
    for (const value of [
      { id: 'next-post' },
      { id: 'next-post', publishedAt: past, createdAt: past, extra: 'unsafe' },
      { id: 'next-post', publishedAt: past.toISOString(), createdAt: past },
      { id: 'next-post', publishedAt: future, createdAt: past },
      { id: 'x'.repeat(33), publishedAt: past, createdAt: past },
    ])
      assert.equal(
        isValidExplorePostsCursor(toCursor(value), 'participation', now),
        false,
      );
  });
});

function service(loadPage: (args: any) => Promise<any>) {
  return moduleFrom(new URL('explore-posts.service.ts', here), {
    '~/.server/lib/exceptions': { InvalidException: Error },
    '~/lib/explore/explore-filters': { EXPLORE_ISSUES_LIMIT, EXPLORE_RECRUITMENTS_LIMIT },
    '../posts/home-posts.dto': { toHomePostsPage: (value: any) => value },
    '../posts/posts-list.service': { searchPostsList: loadPage },
    './explore-posts-policy': { explorePostsWhere, isValidExplorePostsCursor },
  }).loadExplorePosts;
}

/** Run the real keyset helpers against fixtures, including their emitted predicates. */
function pagedReader(rows: any[]) {
  return {
    async findMany(args: any) {
      return rows
        .filter((row) => matches(row, args.where ?? {}))
        .sort((left, right) => {
          for (const order of args.orderBy) {
            const [key, direction] = Object.entries(order)[0];
            const comparison =
              left[key] < right[key] ? -1 : left[key] > right[key] ? 1 : 0;
            if (comparison) return direction === 'desc' ? -comparison : comparison;
          }
          return 0;
        })
        .slice(0, args.take)
        .map((row) =>
          args.select
            ? Object.fromEntries(Object.keys(args.select).map((key) => [key, row[key]]))
            : row,
        );
    },
  };
}

describe('Explore hydrated post pages', () => {
  it('filters roles/topics before limiting, preserving ordinary/Signal issue resources', async () => {
    const candidates = [
      ...Array.from({ length: 8 }, (_, i) => post({ id: `bout-${i}`, boutRoot: bout() })),
      post({ id: 'ordinary' }),
      post({ id: 'signal', signal: { status: 'ACTIVE', bout: bout(), missionId: null } }),
    ];
    const load = service(async (args: any) => {
      assert.equal(args.limit, 20);
      assert.equal(args.orderBy, 'three-day-engagement-desc');
      assert.equal(args.userId, 'viewer');
      assert.equal(args.excludeBlockedUsers, true);
      assert.equal(args.channelSlugs, undefined);
      return {
        ...page(
          candidates
            .filter((item) => matches(item, args.additionalWhere))
            .slice(0, args.limit),
        ),
        nextCursor: 'ranked-next-page',
      };
    });
    const result = await load({
      scope,
      request: { category: 'all', section: 'issues' },
      signal: new AbortController().signal,
      now,
    });
    assert.deepEqual(
      result.items.map((item: any) => item.id),
      ['ordinary', 'signal'],
    );
    assert.strictEqual(result.resources, resources);
    assert.equal(result.nextCursor, 'ranked-next-page');
  });

  it('passes recruitment cursors through with 20-row latest pagination and all access constraints', async () => {
    const cursor = toCursor({ id: 'next-post', publishedAt: past, createdAt: past });
    const load = service(async (args: any) => {
      assert.equal(args.limit, 20);
      assert.equal(args.orderBy, 'desc');
      assert.equal(args.cursor, cursor);
      assert.deepEqual(args.additionalWhere, where('participation', 'crypto'));
      return { ...page([{ id: 'mission' }]), nextCursor: cursor };
    });
    const result = await load({
      scope,
      request: { category: 'crypto', section: 'participation' },
      cursor,
      signal: new AbortController().signal,
      now,
    });
    assert.equal(result.nextCursor, cursor);
    assert.strictEqual(result.resources, resources);
  });

  it('pages one globally ordered Bout/Mission stream without duplicates at tied publication times', async () => {
    const candidates = Array.from({ length: 47 }, (_, index) =>
      post({
        id: `item-${String(index).padStart(2, '0')}`,
        publishedAt: new Date(now.getTime() - Math.floor(index / 2) * 1000),
        ...(index % 2 ? { mission: mission() } : { boutRoot: bout() }),
      }),
    );
    const reader = pagedReader([
      post({ id: 'ordinary-newer', publishedAt: now }),
      ...candidates.slice().reverse(),
      post({
        id: 'closed-newer',
        publishedAt: now,
        mission: mission({ status: 'CLOSED' }),
      }),
    ]);
    let calls = 0;
    const load = service(async (args: any) => {
      calls++;
      assert.equal(args.limit, 20);
      assert.equal(args.orderBy, 'desc');
      const result = await searchPrisma(reader, {
        where: args.additionalWhere,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
        limit: args.limit,
        cursor: args.cursor,
      });
      return { ...page(result.items), nextCursor: result.cursor };
    });
    let cursor: string | null = null;
    const seen: string[] = [];
    const sizes: number[] = [];
    do {
      const result = await load({
        scope,
        request: { category: 'all', section: 'participation' },
        cursor,
        now,
        signal: new AbortController().signal,
      });
      sizes.push(result.items.length);
      seen.push(...result.items.map((item: any) => item.id));
      cursor = result.nextCursor;
      assert(calls <= 3, 'keyset paging must terminate');
    } while (cursor);
    assert.deepEqual(sizes, [20, 20, 7]);
    assert.deepEqual(
      seen,
      candidates.map(({ id }) => id),
    );
    assert.equal(new Set(seen).size, 47);
    assert.equal(
      calls,
      3,
      'each page is one merged query, never two separately truncated lists',
    );
  });

  it('pages ordinary and Signal issues with the same recommendation anchor across windows', async () => {
    const day = 86_400_000;
    const candidates = Array.from({ length: 45 }, (_, index) =>
      post({
        id: `issue-${String(index).padStart(2, '0')}`,
        publishedAt: new Date(now.getTime() - (Math.floor(index / 15) * 3 + 1) * day),
        reactionCount: index % 7,
        readCount: index % 3,
        commentCount: index % 2,
        ...(index % 2
          ? { signal: { status: 'ACTIVE', bout: bout(), missionId: null } }
          : {}),
      }),
    );
    const rows = [
      ...candidates,
      post({
        id: 'excluded-bout',
        boutRoot: bout(),
        publishedAt: now,
        reactionCount: 9999,
        readCount: 9999,
        commentCount: 9999,
      }),
    ];
    const reader = pagedReader(rows);
    let queryNow = now;
    const load = service(async (args: any) => {
      assert.equal(args.limit, 20);
      assert.equal(args.orderBy, 'three-day-engagement-desc');
      const ranked = await selectWindowedPostIds({
        reader,
        where: args.additionalWhere,
        limit: args.limit,
        cursor: args.cursor,
        windowDays: 3,
        now: queryNow,
      });
      return {
        ...page(ranked.ids.map((id) => rows.find((row) => row.id === id))),
        nextCursor: ranked.cursor,
      };
    });
    let cursor: string | null = null;
    const seen: string[] = [];
    const sizes: number[] = [];
    do {
      const result = await load({
        scope,
        request: { category: 'all', section: 'issues' },
        cursor,
        now: queryNow,
        signal: new AbortController().signal,
      });
      sizes.push(result.items.length);
      seen.push(...result.items.map((item: any) => item.id));
      cursor = result.nextCursor;
      if (cursor)
        assert.deepEqual(parseWindowedPostsCursor(cursor, queryNow, 3).asOf, now);
      if (sizes.length === 1) {
        rows.push(
          post({
            id: 'arrived-later',
            publishedAt: new Date(now.getTime() + day),
            reactionCount: 10000,
            readCount: 10000,
            commentCount: 10000,
          }),
        );
        queryNow = new Date(now.getTime() + 7 * day);
      }
      assert(sizes.length <= 3, 'keyset paging must terminate');
    } while (cursor);
    assert.deepEqual(sizes, [20, 20, 5]);
    assert.equal(new Set(seen).size, 45);
    assert.deepEqual([...seen].sort(), candidates.map(({ id }) => id).sort());
    assert(
      seen.slice(0, 15).every((id) => Number(id.slice(6)) < 15),
      'newest recommendation window stays first',
    );
    assert(
      seen
        .slice(15, 30)
        .every((id) => Number(id.slice(6)) >= 15 && Number(id.slice(6)) < 30),
    );
    assert.equal(seen.includes('arrived-later'), false);
  });

  it('rejects invalid cursors and cancellation before querying', async () => {
    const load = service(async () => assert.fail('Must not query'));
    await assert.rejects(
      load({
        scope,
        request: { category: 'all', section: 'participation' },
        cursor: 'invalid',
        signal: new AbortController().signal,
        now,
      }),
    );
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      load({
        scope,
        request: { category: 'all', section: 'issues' },
        signal: controller.signal,
        now,
      }),
      { name: 'AbortError' },
    );
  });
});

describe('Explore resource scope isolation', () => {
  function controller() {
    const calls: any[] = [];
    const { explorePostsLoader } = moduleFrom(
      new URL('../../controllers/explore/explore-posts.controller.ts', here),
      {
        '~/.server/lib/create-streamed-list': {
          createStreamedList: async ({ load }: any) => load(new AbortController().signal),
        },
        '~/.server/lib/request-context': { getRequestContext: () => ({}) },
        '~/.server/services/explore/explore-posts.service': {
          loadExplorePosts: async (args: any) => {
            calls.push(args);
            return page();
          },
        },
        '~/.server/services/explore/explore-posts-policy': { parseExplorePostsQuery },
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
        '~/lib/posts/home-posts.types': {
          HOME_POSTS_SCOPE_HEADER: 'X-Boutlet-List-Scope',
          isSameHomePostsScope: (a: any, b: any) =>
            a.viewerId === b.viewerId && a.language === b.language,
        },
      },
    );
    return {
      calls,
      load: (query = 'category=all&section=participation', expectedScope?: string) =>
        explorePostsLoader({
          request: new Request(`http://test.invalid/resources/explore-posts?${query}`, {
            headers: expectedScope ? { 'X-Boutlet-List-Scope': expectedScope } : {},
          }),
          context: {},
        }),
    };
  }
  it('rejects stale account/language scopes and malformed requests before any read', async () => {
    const f = controller();
    for (const stale of [
      { viewerId: 'previous-account', language: 'ko' },
      { viewerId: 'viewer', language: 'ja' },
    ])
      assert.equal((await f.load(undefined, JSON.stringify(stale))).status, 409);
    assert.equal((await f.load(undefined, '{broken')).status, 400);
    assert.equal((await f.load('section=unknown')).status, 400);
    assert.equal(f.calls.length, 0);
  });
  it('returns scoped private/no-store pages varying by language and cookie', async () => {
    const f = controller();
    const response = await f.load(
      'category=crypto&section=participation',
      JSON.stringify(scope),
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(response.headers.get('Vary'), 'Cookie, Accept-Language');
    assert.deepEqual(await response.json(), {
      scope,
      request: { category: 'crypto', section: 'participation' },
      page: page(),
    });
    assert.equal(f.calls.length, 1);
    assert.deepEqual(f.calls[0].scope, scope);
  });
});
