import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildConnectedPostCounts,
  type ConnectedPostTarget,
} from './build-connected-post-counts';
import {
  buildConnectedPostPolicy,
  buildDirectConnectedPostWhere,
} from './build-connected-post-where';
import { readConnectedPostTarget } from './read-connected-post-target';

const now = new Date('2026-10-13T00:00:00Z');
const accessiblePostWhere = {
  status: 'PUBLISHED' as const,
  publishedAt: { not: null, lte: now },
  deletedAt: null,
  visibility: 'PUBLIC' as const,
  accessMode: 'FREE' as const,
  document: { isNot: null },
  paywalls: { none: { status: 'ACTIVE' as const } },
  author: { isActive: true, deletedAt: null, blocked: false },
  OR: [{ channelId: null }, { channel: { public: true, active: true } }],
};
const visibleBoutWhere = {
  status: { in: ['OPEN', 'ARCHIVED'] },
  publishedAt: { not: null, lte: now },
  redactedAt: null,
};
const visibleMissionWhere = {
  status: { in: ['OPEN', 'CLOSED'] },
  publishedAt: { not: null, lte: now },
  redactedAt: null,
};
const policy = {
  accessiblePostWhere,
  visibleBoutWhere,
  visibleMissionWhere,
} as unknown as Parameters<typeof buildConnectedPostCounts>[2];

/** Minimal relational in-memory reader executes groupBy's query predicates. */
function matches(row: any, where: any): boolean {
  if (where === null) return row == null;
  if (where === undefined) return true;
  if (where instanceof Date) return row?.getTime() === where.getTime();
  if (typeof where !== 'object') return row === where;
  if ('is' in where) return matches(row, where.is);
  if ('isNot' in where) return !matches(row, where.isNot);
  if ('none' in where) return !(row ?? []).some((item: any) => matches(item, where.none));
  if ('in' in where && !where.in.includes(row)) return false;
  if ('not' in where && matches(row, where.not)) return false;
  if ('lte' in where && !(row <= where.lte)) return false;
  return Object.entries(where).every(([key, value]) => {
    if (['in', 'not', 'lte'].includes(key)) return true;
    if (key === 'AND')
      return (Array.isArray(value) ? value : [value]).every((part) => matches(row, part));
    if (key === 'OR') return (value as any[]).some((part) => matches(row, part));
    return matches(row?.[key], value);
  });
}

function fixture() {
  const calls: Array<{ model: string; args: any }> = [];
  const bouts = ['a', 'b'].map((id) => ({
    id,
    status: 'OPEN',
    publishedAt: now,
    redactedAt: null,
  }));
  const posts: any[] = [];
  const missions: any[] = [];
  const signals: any[] = [];
  function post(id: string, originalPostId: string | null = null, overrides: any = {}) {
    const row = {
      id,
      originalPostId,
      status: 'PUBLISHED',
      publishedAt: now,
      deletedAt: null,
      visibility: 'PUBLIC',
      accessMode: 'FREE',
      document: {},
      paywalls: [],
      authorId: 'author',
      author: { isActive: true, deletedAt: null, blocked: false },
      channelId: null,
      boutRoot: null,
      mission: null,
      signal: null,
      ...overrides,
    };
    posts.push(row);
    return row;
  }
  function mission(id: string, boutId: string, row: any, overrides: any = {}) {
    const entry = {
      id,
      boutId,
      bout: bouts.find((bout) => bout.id === boutId),
      postId: row?.id ?? null,
      post: row,
      status: 'OPEN',
      publishedAt: now,
      redactedAt: null,
      ...overrides,
    };
    missions.push(entry);
    if (row) row.mission = entry;
    return entry;
  }
  function signal(
    id: string,
    boutId: string,
    row: any,
    parent: any = null,
    overrides: any = {},
  ) {
    const entry = {
      id,
      boutId,
      bout: bouts.find((bout) => bout.id === boutId),
      missionId: parent?.id ?? null,
      mission: parent,
      postId: row?.id ?? null,
      post: row,
      status: 'ACTIVE',
      ...overrides,
    };
    signals.push(entry);
    if (row) row.signal = entry;
    return entry;
  }
  function groupBy(model: string, rows: any[]) {
    return async (args: any) => {
      calls.push({ model, args });
      const groups = new Map<string, any>();
      for (const row of rows.filter((row) => matches(row, args.where))) {
        const key = JSON.stringify(args.by.map((name: string) => row[name]));
        let group = groups.get(key);
        if (!group) {
          group = {
            ...Object.fromEntries(args.by.map((name: string) => [name, row[name]])),
            _count: { _all: 0 },
          };
          groups.set(key, group);
        }
        group._count._all++;
      }
      return [...groups.values()];
    };
  }
  const reader = {
    post: { groupBy: groupBy('post', posts) },
    mission: { groupBy: groupBy('mission', missions) },
    signal: { groupBy: groupBy('signal', signals) },
  } as unknown as Parameters<typeof buildConnectedPostCounts>[0];
  return { reader, calls, post, mission, signal, bouts, posts };
}

const boutA: ConnectedPostTarget = { postId: 'a-root', boutId: 'a', missionId: null };
const missionA: ConnectedPostTarget = {
  postId: 'a-mission',
  boutId: 'a',
  missionId: 'm-a',
};

test('direct quotes include ordinary/Bout/Mission/Signal once; explicit targets override legacy parents and descendants stay separate', async () => {
  const f = fixture();
  f.post('ordinary', 'a-root');
  f.post('bout-quote', 'a-root', { boutRoot: f.bouts[1] });
  f.mission('explicit-mission', 'b', f.post('explicit-mission-post', 'a-root'));
  const parent = f.mission('m-a', 'a', f.post('a-mission'));
  f.signal('explicit-signal', 'a', f.post('explicit-signal-post', 'a-root'), parent);
  f.signal('direct-bout-signal', 'a', f.post('bout-signal'));
  f.signal('direct-mission-signal', 'a', f.post('mission-signal'), parent);
  // The same Post carries two V2 relations in malformed legacy data: Signal wins.
  const shared = f.post('shared-relations');
  f.mission('shared-mission', 'a', shared);
  f.signal('shared-signal', 'a', shared, parent);
  f.post('descendant', 'ordinary');
  f.post('self-quote', 'self-quote');
  const counts = await buildConnectedPostCounts(
    f.reader,
    [boutA, missionA, boutA, { postId: 'self-quote', boutId: 'b', missionId: null }],
    policy,
  );
  assert.deepEqual(
    counts.get('a-root'),
    {
      connectedPostCount: 6,
      connectedMissionCount: 2,
      connectedSignalCount: 2,
    },
    '4 explicit Posts, 1 legacy Mission, 1 direct Bout Signal',
  );
  assert.deepEqual(
    counts.get('a-mission'),
    {
      connectedPostCount: 2,
      connectedMissionCount: 0,
      connectedSignalCount: 2,
    },
    'only the two Signals directly quoting this Mission',
  );
  assert.deepEqual(counts.get('self-quote'), {
    connectedPostCount: 0,
    connectedMissionCount: 0,
    connectedSignalCount: 0,
  });
  assert.equal(counts.size, 3);
  assert.equal(f.calls.length, 5, 'fixed five grouped reads, including many targets');
  assert.ok(f.calls.every(({ args }) => !('select' in args) && !('take' in args)));
});

test('ACL/publication rules exclude draft, deleted, blocked, private, gated and unpublished/redacted roles', async () => {
  const f = fixture();
  f.post('visible', 'a-root');
  for (const [name, changes] of [
    ['draft', { status: 'DRAFT' }],
    ['deleted', { deletedAt: now }],
    ['future', { publishedAt: new Date(now.getTime() + 1) }],
    ['unpublished', { publishedAt: null }],
    ['private', { visibility: 'PRIVATE' }],
    ['paid', { accessMode: 'PREMIUM' }],
    ['paywall', { paywalls: [{ status: 'ACTIVE' }] }],
    ['blocked', { author: { isActive: true, deletedAt: null, blocked: true } }],
    ['inactive-author', { author: { isActive: false, deletedAt: null, blocked: false } }],
    [
      'private-channel',
      { channelId: 'private', channel: { public: false, active: true } },
    ],
    ['missing-document', { document: null }],
  ] as const)
    f.post(name, 'a-root', changes);
  f.post('draft-bout', 'a-root', { boutRoot: { ...f.bouts[0], status: 'DRAFT' } });
  f.mission('draft-mission', 'a', f.post('draft-mission-post', 'a-root'), {
    status: 'DRAFT',
  });
  f.mission('redacted-mission', 'a', f.post('redacted-mission-post'), {
    redactedAt: now,
  });
  f.signal('removed-signal', 'a', f.post('removed-signal-post', 'a-root'), null, {
    status: 'REDACTED',
  });
  const hiddenParent = f.mission('hidden-parent', 'a', f.post('hidden-parent-post'), {
    publishedAt: null,
  });
  f.signal(
    'hidden-parent-signal',
    'a',
    f.post('hidden-parent-signal-post', 'a-root'),
    hiddenParent,
  );
  f.signal(
    'blocked-fallback',
    'a',
    f.post('blocked-fallback-post', null, {
      author: { isActive: true, deletedAt: null, blocked: true },
    }),
  );
  assert.deepEqual(
    (await buildConnectedPostCounts(f.reader, [boutA], policy)).get('a-root'),
    { connectedPostCount: 1, connectedMissionCount: 0, connectedSignalCount: 0 },
  );
  assert.ok(
    f.calls.every(({ args }) => JSON.stringify(args.where).includes('PUBLISHED')),
  );
});

test('Mission targets never include siblings, unrelated Bouts, rootless parents or self links', async () => {
  const f = fixture();
  const parent = f.mission('m-a', 'a', f.post('a-mission'));
  const sibling = f.mission('sibling', 'a', f.post('sibling-mission'));
  const rootless = f.mission('rootless', 'a', null);
  f.signal('own', 'a', f.post('own'), parent);
  f.signal('sibling-signal', 'a', f.post('sibling-signal'), sibling);
  f.signal('bout-signal', 'a', f.post('bout-signal'));
  f.signal('rootless-signal', 'a', f.post('rootless-signal'), rootless);
  f.signal('other-bout-signal', 'b', f.post('other-bout-signal'));
  f.signal('self', 'a', parent.post, parent);
  assert.deepEqual(
    (await buildConnectedPostCounts(f.reader, [missionA], policy)).get('a-mission'),
    { connectedPostCount: 1, connectedMissionCount: 0, connectedSignalCount: 1 },
  );
  assert.equal(
    f.calls.length,
    4,
    'Mission-only pages skip the Mission-to-Bout aggregate',
  );
});

test('an empty target page performs no aggregate reads', async () => {
  const f = fixture();
  assert.equal((await buildConnectedPostCounts(f.reader, [], policy)).size, 0);
  assert.equal(f.calls.length, 0);
});

test('role counts follow the quoted Post role and remain disjoint direct subsets with explicit parent overrides', async () => {
  const f = fixture();
  const parent = f.mission('m-a', 'a', f.post('a-mission'));
  f.post('ordinary', 'a-root');
  f.post('bout', 'a-root', { boutRoot: f.bouts[1] });
  // A Mission assigned to another Bout still directly quotes a-root.
  f.mission('foreign-mission', 'b', f.post('foreign-mission-post', 'a-root'));
  f.mission('legacy-mission', 'a', f.post('legacy-mission-post'));
  f.signal('legacy-bout-signal', 'a', f.post('legacy-bout-signal-post'));
  f.signal('legacy-mission-signal', 'a', f.post('legacy-mission-signal-post'), parent);
  // The explicit quote redirects this Signal from its Mission to the Bout.
  f.signal('redirected', 'a', f.post('redirected-post', 'a-root'), parent);
  const shared = f.post('shared-explicit', 'a-root');
  f.mission('shared-mission', 'b', shared);
  f.signal('shared-signal', 'a', shared, parent);
  // Explicit unrelated targets must not fall back to the linked Bout/Mission.
  f.mission('unrelated-mission', 'a', f.post('unrelated-mission-post', 'elsewhere'));
  f.signal('unrelated-signal', 'a', f.post('unrelated-signal-post', 'elsewhere'), parent);
  f.post('nested-quote', 'redirected-post');
  const counts = await buildConnectedPostCounts(f.reader, [boutA, missionA], policy);
  assert.deepEqual(counts.get('a-root'), {
    connectedPostCount: 8,
    connectedMissionCount: 3,
    connectedSignalCount: 3,
  });
  assert.deepEqual(counts.get('a-mission'), {
    connectedPostCount: 1,
    connectedMissionCount: 0,
    connectedSignalCount: 1,
  });
  for (const count of counts.values()) {
    assert.ok(count.connectedMissionCount >= 0 && count.connectedSignalCount >= 0);
    assert.ok(
      count.connectedMissionCount + count.connectedSignalCount <=
        count.connectedPostCount,
      'a multi-role Post is counted once and each displayed role is a subset of total',
    );
  }
});

test('role-specific aggregates use the same accessible publication policy as total quotes', async () => {
  const f = fixture();
  f.mission('visible-mission', 'a', f.post('visible-mission-post', 'a-root'));
  f.signal('visible-signal', 'a', f.post('visible-signal-post', 'a-root'));
  f.mission(
    'blocked-explicit-mission',
    'a',
    f.post('blocked-mission-post', 'a-root', {
      author: { isActive: true, deletedAt: null, blocked: true },
    }),
  );
  f.signal(
    'private-explicit-signal',
    'a',
    f.post('private-signal-post', 'a-root', {
      channelId: 'private',
      channel: { public: false, active: true },
    }),
  );
  f.mission(
    'paid-legacy-mission',
    'a',
    f.post('paid-mission-post', null, {
      accessMode: 'PREMIUM',
    }),
  );
  f.signal('redacted-legacy-signal', 'a', f.post('redacted-signal-post'), null, {
    status: 'REDACTED',
  });
  const count = (await buildConnectedPostCounts(f.reader, [boutA], policy)).get('a-root');
  assert.deepEqual(count, {
    connectedPostCount: 2,
    connectedMissionCount: 1,
    connectedSignalCount: 1,
  });
  assert.equal(f.calls.filter(({ model }) => model === 'post').length, 3);
  assert.ok(
    f.calls.every(({ args }) => JSON.stringify(args.where).includes('PUBLISHED')),
  );
});

test('connected list and total/type counts share exact direct incoming relationships', async () => {
  const f = fixture();
  f.post('ordinary', 'a-root');
  f.post('quoted-bout', 'a-root', { boutRoot: f.bouts[1] });
  f.mission('foreign', 'b', f.post('explicit-mission', 'a-root'));
  const parent = f.mission('m-a', 'a', f.post('a-mission'));
  f.signal('direct', 'a', f.post('direct-bout-signal'));
  f.signal('child', 'a', f.post('mission-child'), parent);
  f.signal('redirected', 'a', f.post('redirected-signal', 'a-root'), parent);
  const malformed = f.post('multi-role');
  f.mission('secondary-role', 'a', malformed);
  f.signal('winning-role', 'a', malformed, parent);
  f.post('grandchild', 'ordinary');
  f.mission('other-target', 'a', f.post('other-target', 'elsewhere'));
  f.post('self', 'self');
  const targets = [boutA, missionA, { postId: 'self', boutId: 'b', missionId: null }];
  const counts = await buildConnectedPostCounts(f.reader, targets, policy);
  for (const target of targets) {
    const selected = (type: 'all' | 'mission' | 'signal' | 'quote') =>
      f.posts.filter((post) =>
        matches(post, buildDirectConnectedPostWhere(target, policy, type)),
      );
    const total = counts.get(target.postId)!;
    assert.equal(selected('all').length, total.connectedPostCount);
    assert.equal(selected('mission').length, total.connectedMissionCount);
    assert.equal(selected('signal').length, total.connectedSignalCount);
    assert.equal(
      selected('quote').length + selected('mission').length + selected('signal').length,
      total.connectedPostCount,
    );
    assert.equal(
      new Set(selected('all').map((post) => post.id)).size,
      total.connectedPostCount,
    );
  }
  assert.deepEqual(
    f.posts
      .filter((post) => matches(post, buildDirectConnectedPostWhere(boutA, policy)))
      .map((post) => post.id),
    [
      'ordinary',
      'quoted-bout',
      'explicit-mission',
      'a-mission',
      'direct-bout-signal',
      'redirected-signal',
    ],
  );
  assert.deepEqual(
    f.posts
      .filter((post) => matches(post, buildDirectConnectedPostWhere(missionA, policy)))
      .map((post) => post.id),
    ['mission-child', 'multi-role'],
  );
});

test('connected list and count omit the same unavailable posts and hidden parents', async () => {
  const f = fixture();
  const realPolicy = buildConnectedPostPolicy({ userId: 'viewer', now });
  f.post('visible', 'a-root');
  for (const [name, changes] of [
    ['draft', { status: 'DRAFT' }],
    ['deleted', { deletedAt: now }],
    ['future', { publishedAt: new Date(now.getTime() + 1) }],
    ['private', { visibility: 'PRIVATE' }],
    ['premium', { accessMode: 'PREMIUM' }],
    ['paywall', { paywalls: [{ status: 'ACTIVE' }] }],
    [
      'blocked',
      {
        author: { isActive: true, deletedAt: null, blockedBy: [{ blockerId: 'viewer' }] },
      },
    ],
    ['inactive-author', { author: { isActive: false, deletedAt: null } }],
    ['missing-document', { document: null }],
    [
      'private-channel',
      {
        channelId: 'channel',
        channel: {
          status: 'ACTIVE',
          visibility: 'PRIVATE',
          linkOnly: false,
          deletedAt: null,
        },
      },
    ],
    [
      'link-only-channel',
      {
        channelId: 'channel',
        channel: {
          status: 'ACTIVE',
          visibility: 'PUBLIC',
          linkOnly: true,
          deletedAt: null,
        },
      },
    ],
    [
      'inactive-channel',
      {
        channelId: 'channel',
        channel: {
          status: 'ARCHIVED',
          visibility: 'PUBLIC',
          linkOnly: false,
          deletedAt: null,
        },
      },
    ],
  ] as const)
    f.post(name, 'a-root', changes);
  f.mission('hidden', 'a', f.post('hidden-mission', 'a-root'), { status: 'DRAFT' });
  const hiddenParent = f.mission('hidden-parent', 'a', f.post('hidden-parent'), {
    redactedAt: now,
  });
  f.signal(
    'under-hidden-parent',
    'a',
    f.post('under-hidden-parent', 'a-root'),
    hiddenParent,
  );
  f.signal('redacted', 'a', f.post('redacted-signal', 'a-root'), null, {
    status: 'REDACTED',
  });
  const list = f.posts.filter((post) =>
    matches(post, buildDirectConnectedPostWhere(boutA, realPolicy)),
  );
  assert.deepEqual(
    list.map((post) => post.id),
    ['visible'],
  );
  assert.equal(
    (await buildConnectedPostCounts(f.reader, [boutA], realPolicy)).get('a-root')!
      .connectedPostCount,
    list.length,
  );
});

test('source lookup rechecks public access for every role without inheriting Signal parents', async () => {
  const f = fixture();
  const source = f.post('a-root', null, { boutRoot: f.bouts[0] });
  f.mission('m-a', 'a', f.post('a-mission'));
  f.post('ordinary');
  f.signal('not-a-source', 'a', f.post('signal'));
  const realPolicy = buildConnectedPostPolicy({ userId: 'viewer', now });
  const reader = {
    post: {
      findFirst: async ({ where }: any) =>
        f.posts.find((post) => matches(post, where)) ?? null,
    },
  } as any;
  assert.deepEqual(await readConnectedPostTarget(reader, 'a-root', realPolicy), boutA);
  assert.deepEqual(
    await readConnectedPostTarget(reader, 'a-mission', realPolicy),
    missionA,
  );
  for (const id of ['ordinary', 'signal'])
    assert.deepEqual(await readConnectedPostTarget(reader, id, realPolicy), {
      postId: id,
      boutId: null,
      missionId: null,
    });
  await assert.rejects(readConnectedPostTarget(reader, 'missing', realPolicy), {
    status: 404,
  });
  for (const changes of [
    { status: 'DRAFT' },
    { deletedAt: now },
    { visibility: 'PRIVATE' },
    { accessMode: 'PREMIUM' },
    { paywalls: [{ status: 'ACTIVE' }] },
    { author: { isActive: true, deletedAt: null, blockedBy: [{ blockerId: 'viewer' }] } },
    { boutRoot: { ...f.bouts[0], status: 'DRAFT' } },
    { publishedAt: new Date(now.getTime() + 1) },
  ]) {
    const previous = { ...source };
    Object.assign(source, changes);
    await assert.rejects(readConnectedPostTarget(reader, 'a-root', realPolicy), {
      status: 404,
    });
    Object.assign(source, previous);
  }
});

test('ordinary and Signal targets count direct incoming quotes without legacy parent siblings', async () => {
  const f = fixture();
  const parent = f.mission('m-a', 'a', f.post('a-mission'));
  f.signal('signal-source', 'a', f.post('signal-source-post'), parent);
  f.signal('sibling', 'a', f.post('sibling-post'), parent);
  f.post('ordinary-source');
  f.post('ordinary-quote', 'ordinary-source');
  f.post('signal-quote', 'signal-source-post');
  f.post('second-level', 'signal-quote');
  f.post('private-quote', 'signal-source-post', { visibility: 'PRIVATE' });
  const targets = ['ordinary-source', 'signal-source-post'].map((postId) => ({
    postId,
    boutId: null,
    missionId: null,
  }));
  const counts = await buildConnectedPostCounts(f.reader, targets, policy);
  for (const target of targets) {
    const list = f.posts.filter((post) =>
      matches(post, buildDirectConnectedPostWhere(target, policy)),
    );
    assert.equal(list.length, 1);
    assert.equal(counts.get(target.postId)?.connectedPostCount, list.length);
  }
  assert.equal(
    f.calls.length,
    3,
    'only batched explicit queries, no legacy role queries',
  );
});
