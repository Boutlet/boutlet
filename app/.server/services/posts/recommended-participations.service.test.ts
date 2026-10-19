import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import ts from 'typescript';

import { POST_PARTICIPATIONS_LIMIT } from '~/lib/posts/post-participations';

import * as ranking from './utils/participation-ranking';

const date = new Date('2026-10-01T00:00:00Z');
const later = new Date('2026-10-02T00:00:00Z');
const policy = { visibility: 'authorized-for-current-viewer' };
const where = { AND: [policy, { connectedTo: 'source', type: 'signal' }] };

function candidate(id: string, reactions = 0, comments = 0) {
  return {
    id,
    reactionCount: reactions,
    commentCount: comments,
    publishedAt: date,
    updatedAt: date,
    lastEditedAt: null,
    signal: {
      id: `s-${id}`,
      revisions: [{ id: `r-${id}`, sourcePostUpdatedAt: date, redactedAt: null }],
    },
  };
}
function submission(id: string, score = 9000) {
  return {
    id: `submission-${id}`,
    latestVersion: 1,
    status: 'SUBMITTED',
    versions: [
      {
        id: `v-${id}`,
        version: 1,
        signalId: `s-${id}`,
        signalRevisionId: `r-${id}`,
        bundleHash: 'bundle',
        submittedAt: date,
        policyVersion: { rubricVersion: 'rubric' },
        evaluations: [
          {
            scoreBps: score,
            suggestedVerdict: 'ACCEPTED',
            rubricVersion: 'rubric',
            inputBundleHash: 'worker-hash-of-entire-evaluation-input',
            redactedAt: null,
          },
        ],
        decisions: [] as Array<{
          scoreBps: number;
          verdict: string;
          redactedAt: Date | null;
        }>,
      },
    ],
  };
}
type Row = ReturnType<typeof candidate>;
type Submission = ReturnType<typeof submission>;

function fixture(
  rows: Row[],
  submissions: Submission[] = [],
  options: {
    userId?: string;
    target?: 'bout' | 'mission' | 'post';
    onRead?: () => void;
  } = {},
) {
  const requests: any[] = [];
  const hydrations: any[] = [];
  let targetReads = 0;
  let permitted = true;
  const reader = {
    channelMember: {
      findMany: async (args: any) => {
        requests.push(['members', args]);
        return [{ channelId: 'private-channel' }];
      },
    },
    post: {
      findMany: async (args: any) => {
        requests.push(['candidates', args]);
        options.onRead?.();
        const last = args.where.AND?.[1]?.id?.gt;
        return rows.filter((row) => !last || row.id > last).slice(0, args.take);
      },
      aggregate: async (args: any) => {
        requests.push(['stats', args]);
        return {
          _count: { _all: rows.length },
          _max: {
            lastEditedAt: rows.reduce<Date | null>(
              (latest, row) =>
                row.lastEditedAt && (!latest || row.lastEditedAt > latest)
                  ? row.lastEditedAt
                  : latest,
              null,
            ),
            publishedAt: rows.reduce<Date | null>(
              (latest, row) =>
                !latest || row.publishedAt > latest ? row.publishedAt : latest,
              null,
            ),
          },
        };
      },
    },
    bountySubmission: {
      findMany: async (args: any) => {
        requests.push(['submissions', args]);
        return submissions;
      },
    },
  };
  const source = readFileSync(
    new URL('./recommended-participations.service.ts', import.meta.url),
    'utf8',
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mocks: Record<string, unknown> = {
    '~/.server/db/prisma/prisma': { prisma: {} },
    '~/.server/lib/exceptions': {
      InvalidException: class extends Error {},
      NotFoundException: class extends Error {},
    },
    '~/lib/posts/post-participations': { POST_PARTICIPATIONS_LIMIT },
    '../discovery/discovery-hydrate': {
      hydrateDiscoveryRows: async () => {
        throw new Error('production hydration must not run');
      },
    },
    './utils/build-connected-post-where': {
      buildDirectConnectedPostWhere: (
        _target: unknown,
        passed: unknown,
        type: string,
      ) => {
        assert.equal(passed, policy);
        assert.equal(type, 'signal');
        return where;
      },
    },
    './utils/build-quote-post-policy': {
      buildQuotePostPolicy: (args: any) => {
        requests.push(['policy', args]);
        return policy;
      },
    },
    './utils/participation-ranking': ranking,
    './utils/read-connected-post-target': {
      readConnectedPostTarget: async (
        passedReader: unknown,
        postId: string,
        passedPolicy: unknown,
      ) => {
        assert.equal(passedReader, reader);
        assert.equal(postId, 'source');
        assert.equal(passedPolicy, policy);
        targetReads++;
        if (!permitted) throw new Error('source inaccessible');
        return {
          postId,
          boutId: options.target === 'post' ? null : 'bout',
          missionId: options.target === 'mission' ? 'mission' : null,
        };
      },
    },
  };
  const module = { exports: {} as any };
  new Function('require', 'exports', 'module', outputText)(
    (id: string) => {
      assert.ok(id in mocks, `Unexpected dependency ${id}`);
      return mocks[id];
    },
    module.exports,
    module,
  );
  const hydrate = async (ids: string[], passedWhere: unknown, args: unknown) => {
    assert.equal(passedWhere, where);
    hydrations.push({ ids, args });
    return {
      items: ids.map((id) => ({ id })),
      cursor: null,
      filesById: { safe: { id: 'safe' } },
    };
  };
  const search = module.exports.createRecommendedPostParticipations({ reader, hydrate });
  return {
    search: (signal = new AbortController().signal) =>
      search({
        postId: 'source',
        userId: options.userId,
        signal,
      }),
    requests,
    hydrations,
    targetReads: () => targetReads,
    denySource: () => {
      permitted = false;
    },
  };
}

test('both Bout and Mission previews rank current evaluation quality and engagement, not latest publication', async () => {
  for (const target of ['bout', 'mission'] as const) {
    const rows = [
      candidate('a-quality'),
      candidate('b-newest'),
      candidate('c-engaged', 100, 2),
      candidate('d-normal'),
    ];
    rows[1].publishedAt = later;
    rows[1].updatedAt = later;
    const current = fixture(rows, [submission('a-quality')], { target });
    const result = await current.search();
    assert.deepEqual(
      result.items.map((row: any) => row.id),
      ['c-engaged', 'a-quality', 'b-newest'],
    );
    assert.equal(result.cursor, null);
    assert.equal(result.totalCount, 4);
    assert.equal(current.targetReads(), 2);
    assert.doesNotMatch(
      JSON.stringify(result),
      /scoreBps|rubric|evaluation|bundle|signalRevision/,
    );
  }
});

test('only three winners hydrate after scanning beyond a two-hundred-item batch; ACL and count use the same filter', async () => {
  const rows = Array.from({ length: 201 }, (_, i) =>
    candidate(`p${String(i).padStart(3, '0')}`),
  );
  const current = fixture(rows, [submission('p200')], { userId: 'viewer' });
  const result = await current.search();
  assert.equal(result.items[0].id, 'p200');
  assert.equal(result.items.length, 3);
  const scans = current.requests.filter(([kind]) => kind === 'candidates');
  assert.equal(scans.length, 2);
  assert.equal(scans[0][1].where, where);
  assert.deepEqual(scans[1][1].where, { AND: [where, { id: { gt: 'p199' } }] });
  assert.equal(scans[0][1].select.document, undefined);
  assert.equal(current.hydrations.length, 1);
  assert.equal(current.hydrations[0].ids.length, 3);
  assert.deepEqual(current.hydrations[0].args, {
    userId: 'viewer',
    accessibleChannelIds: ['private-channel'],
  });
  assert.equal(current.requests.find(([kind]) => kind === 'stats')[1].where, where);
  const request = current.requests.find(([kind]) => kind === 'submissions')[1];
  assert.equal(request.where.withdrawnAt, null);
  assert.deepEqual(request.where.status, { not: 'WITHDRAWN' });
  assert.equal(request.select.versions.take, 1);
  assert.equal(request.select.versions.select.evaluations.where.status, 'SUCCEEDED');
  assert.equal(
    request.select.versions.select.evaluations.select.inputSnapshot,
    undefined,
  );
});

test('stale revisions, resubmissions, redaction and mismatched rubric do not boost current text', async () => {
  for (const mutation of [
    (row: Row) => {
      row.signal.revisions[0].id = 'new-revision';
    },
    (_row: Row, s: Submission) => {
      s.latestVersion = 2;
    },
    (row: Row) => {
      row.lastEditedAt = later;
      row.updatedAt = later;
    },
    (row: Row) => {
      row.signal.revisions[0].redactedAt = later;
    },
    (_row: Row, s: Submission) => {
      s.versions[0].evaluations[0].redactedAt = later;
    },
    (_row: Row, s: Submission) => {
      s.versions[0].evaluations[0].rubricVersion = 'other';
    },
  ]) {
    const row = candidate('z-stale');
    const s = submission('z-stale');
    mutation(row, s);
    const result = await fixture([candidate('a-neutral'), row], [s]).search();
    assert.deepEqual(
      result.items.map((row: any) => row.id),
      ['a-neutral', 'z-stale'],
    );
  }
});

test('short-lived IDs cache avoids rescanning unchanged participation text and revalidates access/resources every time', async () => {
  const rows = [candidate('a-neutral'), candidate('z-quality')];
  const current = fixture(rows, [submission('z-quality')]);
  await current.search();
  await current.search();
  assert.equal(current.requests.filter(([kind]) => kind === 'candidates').length, 1);
  assert.equal(current.hydrations.length, 2);
  assert.equal(current.targetReads(), 4);
  rows[1].lastEditedAt = later;
  rows[1].updatedAt = later;
  const result = await current.search();
  assert.equal(current.requests.filter(([kind]) => kind === 'candidates').length, 2);
  assert.equal(result.items[0].id, 'a-neutral');
  current.denySource();
  await assert.rejects(current.search(), /source inaccessible/);
  assert.equal(current.hydrations.length, 3);
});

test('new evaluation results refresh after the fifteen-second ranking cache expires', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const s = submission('z-quality');
  s.versions[0].evaluations = [];
  const current = fixture([candidate('a-neutral'), candidate('z-quality')], [s]);
  assert.equal((await current.search()).items[0].id, 'a-neutral');
  s.versions[0].evaluations = submission('z-quality').versions[0].evaluations;
  assert.equal((await current.search()).items[0].id, 'a-neutral');
  now += 15_001;
  assert.equal((await current.search()).items[0].id, 'z-quality');
});

test('SSR uses the same recommendation service and preserves general post feed queries', async () => {
  const source = readFileSync(
    new URL('./home-posts.service.ts', import.meta.url),
    'utf8',
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const calls: Array<[string, any]> = [];
  const page = {
    items: [{ id: 'ranked' }],
    cursor: null,
    totalCount: 5,
    filesById: { file: {} },
  };
  const mocks: Record<string, unknown> = {
    '~/lib/posts/home-posts.types': { HOME_POSTS_QUERY: { orderBy: 'desc' } },
    './home-posts.dto': { toHomePostsPage: (result: unknown) => result },
    './posts-list.service': {
      searchPostsList: async (args: unknown) => {
        calls.push(['legacy', args]);
        return page;
      },
    },
    './recommended-participations.service': {
      searchRecommendedPostParticipations: async (args: unknown) => {
        calls.push(['recommended', args]);
        return page;
      },
    },
  };
  const module = { exports: {} as any };
  new Function('require', 'exports', 'module', outputText)(
    (id: string) => {
      assert.ok(id in mocks, id);
      return mocks[id];
    },
    module.exports,
    module,
  );
  const scope = { viewerId: 'viewer', language: 'ja' };
  const signal = new AbortController().signal;
  const result = await module.exports.loadHomePostsPage({
    scope,
    signal,
    filters: { participationPreview: true, connectedToPostId: 'source', limit: 3 },
  });
  assert.equal(result, page);
  assert.deepEqual(calls, [
    ['recommended', { postId: 'source', userId: 'viewer', signal }],
  ]);
  const legacy = { authorId: 'author', orderBy: 'desc', limit: 20 };
  await module.exports.loadHomePostsPage({ scope, signal, filters: legacy });
  assert.deepEqual(calls[1], ['legacy', { userId: 'viewer', ...legacy, cursor: null }]);
});

test('localization/counter updates preserve quality; a published admin verdict overrides the LLM', async () => {
  const row = candidate('z-quality');
  row.updatedAt = later;
  let result = await fixture(
    [candidate('a-neutral'), row],
    [submission('z-quality')],
  ).search();
  assert.equal(result.items[0].id, 'z-quality');
  for (const verdict of [
    'DUPLICATE',
    'REJECTED',
    'INELIGIBLE',
    'INSUFFICIENT_EVIDENCE',
  ]) {
    const s = submission('z-quality');
    s.versions[0].decisions = [{ scoreBps: 9000, verdict, redactedAt: null }];
    result = await fixture([candidate('a-neutral'), row], [s]).search();
    assert.equal(result.items[0].id, 'a-neutral');
  }
  const s = submission('z-quality', 1000);
  s.versions[0].decisions = [{ scoreBps: 9500, verdict: 'ACCEPTED', redactedAt: null }];
  result = await fixture([candidate('a-neutral'), row], [s]).search();
  assert.equal(result.items[0].id, 'z-quality');
});

test('a newer current submission with no score must not inherit the best historical round', async () => {
  const older = submission('z-quality');
  const newer = submission('z-quality');
  newer.versions[0].id = 'new-version';
  newer.versions[0].submittedAt = later;
  newer.versions[0].evaluations = [];
  const result = await fixture(
    [candidate('a-neutral'), candidate('z-quality')],
    [older, newer],
  ).search();
  assert.equal(result.items[0].id, 'a-neutral');
});

test('cancellation discards late rows and source access is revalidated before hydration', async () => {
  const controller = new AbortController();
  const cancelled = fixture([candidate('a')], [], {
    onRead: () => controller.abort(new Error('cancelled')),
  });
  await assert.rejects(cancelled.search(controller.signal), /cancelled/);
  assert.equal(cancelled.hydrations.length, 0);
  const revoked = fixture([candidate('a')], [], { onRead: () => revoked.denySource() });
  await assert.rejects(revoked.search(), /source inaccessible/);
  assert.equal(revoked.hydrations.length, 0);
  await assert.rejects(fixture([], [], { target: 'post' }).search(), /source not found/);
});
