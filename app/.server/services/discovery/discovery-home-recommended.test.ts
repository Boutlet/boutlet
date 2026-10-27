import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  type HomeLane,
  homeRecommendedConsumedKey,
  type HomeRecommendedState,
  type HomeRow,
  initialHomeRecommendedState,
  isHomeRecommendedFeed,
  readHomeRecommendedPage,
} from './discovery-home-recommended';

const lanes: HomeLane[] = [
  'ranked',
  'fresh-post',
  'signal',
  'fresh-signal',
  'recruitment',
  'announcements',
];
type Input = {
  id?: string;
  author?: string;
  lane?: HomeLane;
  role?: HomeRow['homeRole'];
  slot?: number;
  ordinal?: number;
};
function rows(inputs: Input[]): HomeRow[] {
  const counts = new Map<string, number>();
  const ranks = new Map<string, number>();
  const ordinals = new Map<HomeLane, number>();
  const result = inputs.map((input, index) => {
    const lane = input.lane ?? 'ranked';
    const row: HomeRow = {
      postId: input.id ?? `post-${index + 1}`,
      ordinal: input.ordinal ?? index + 1,
      authorId: input.author ?? `author-${index + 1}`,
      homeLane: lane,
      homeRole:
        input.role ??
        (lane === 'signal' || lane === 'fresh-signal'
          ? 'SIGNAL'
          : lane === 'recruitment'
            ? 'BOUT'
            : 'POST'),
      homeAuthorKey: `user:${input.author ?? `author-${index + 1}`}`,
      homeAuthorRank: 0,
      homeAuthorCount: 0,
      homeLaneOrdinal: 0,
      announcementSlot: input.slot ?? null,
      recruitmentCandidate: lane === 'recruitment',
    };
    const key = homeRecommendedConsumedKey(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    ranks.set(key, (ranks.get(key) ?? 0) + 1);
    ordinals.set(lane, (ordinals.get(lane) ?? 0) + 1);
    row.homeAuthorRank = ranks.get(key)!;
    row.homeLaneOrdinal = ordinals.get(lane)!;
    return row;
  });
  return result.map((row) => ({
    ...row,
    homeAuthorCount: counts.get(homeRecommendedConsumedKey(row))!,
  }));
}

function fixture(
  source: HomeRow[],
  hidden = new Set<string>(),
  closed = new Set<string>(),
) {
  let reads = 0;
  let authorizations = 0;
  return {
    get reads() {
      return reads;
    },
    get authorizations() {
      return authorizations;
    },
    source,
    hidden,
    closed,
    readCandidates: async (state: HomeRecommendedState) => {
      reads += 1;
      return lanes.flatMap((lane) =>
        source
          .filter(
            (row) =>
              row.homeLane === lane &&
              row.homeAuthorRank >
                (state.consumed[homeRecommendedConsumedKey(row)] ?? 0) &&
              row.homeAuthorRank <=
                (state.consumed[homeRecommendedConsumedKey(row)] ?? 0) + 6,
          )
          .sort((left, right) => left.homeLaneOrdinal - right.homeLaneOrdinal)
          .slice(0, 100),
      );
    },
    visibleIds: async (pool: HomeRow[]) => {
      authorizations += 1;
      return pool.filter((row) => !hidden.has(row.postId)).map((row) => row.postId);
    },
    promotableIds: async (pool: HomeRow[]) =>
      pool.filter((row) => !closed.has(row.postId)).map((row) => row.postId),
  };
}

async function collect(
  f: ReturnType<typeof fixture>,
  limits: number[],
  afterPage?: (page: number) => void,
) {
  let state = initialHomeRecommendedState();
  const ids: string[] = [];
  for (let page = 0; page < 2000; page += 1) {
    const previous = JSON.stringify(state);
    const result = await readHomeRecommendedPage({
      ...f,
      state,
      limit: limits[page % limits.length],
    });
    assert.equal(JSON.stringify(state), previous, 'input checkpoint is immutable');
    ids.push(...result.ids);
    assert.equal(result.state.emitted, ids.length);
    assert.equal(new Set(ids).size, ids.length, 'no candidate is duplicated');
    assert.ok((result.state.buffer?.length ?? 0) <= 600);
    state = JSON.parse(JSON.stringify(result.state));
    if (!result.hasMore) return { ids, state };
    assert.ok(result.ids.length, 'visible continuation pages are never empty');
    afterPage?.(page);
  }
  assert.fail('pagination did not terminate');
}

test('only home recommended opts in, while explicit home types and recruitment filters remain eligible', () => {
  assert.equal(isHomeRecommendedFeed({ surface: 'home' }), true);
  for (const type of ['all', 'post', 'stories', 'signal', 'recruitment'] as const)
    assert.equal(
      isHomeRecommendedFeed({
        surface: 'home',
        type,
        topic: 'crypto',
        openOnly: true,
        rewardOnly: true,
      }),
      true,
    );
  for (const extra of [
    { surface: 'channel' },
    { surface: 'explore' },
    { surface: 'sidebar' },
    { surface: 'search' },
    { sort: 'latest' },
    { sort: 'popular' },
    { keyword: 'BTC' },
    { authorId: 'author' },
    { connectedToPostId: 'source' },
    { distinctAuthors: true },
    { requireVisibleAuthor: true },
  ] as const)
    assert.equal(isHomeRecommendedFeed({ surface: 'home', ...extra }), false);
});

test('one, six, twenty and changing page sizes have one complete immutable order', async () => {
  const source = rows([
    ...Array.from({ length: 100 }, (_, index) => ({ author: `author-${index % 11}` })),
    ...Array.from({ length: 24 }, (_, index) => ({
      lane: 'fresh-post' as const,
      author: `author-${index % 11}`,
    })),
    ...Array.from({ length: 24 }, (_, index) => ({
      lane: 'signal' as const,
      author: `signal-${index % 8}`,
    })),
    ...Array.from({ length: 24 }, (_, index) => ({
      lane: 'fresh-signal' as const,
      author: `fresh-signal-${index % 8}`,
    })),
    ...Array.from({ length: 12 }, (_, index) => ({
      lane: 'recruitment' as const,
      author: `recruit-${index % 4}`,
    })),
    ...[6, 18, 30, 42].map((slot) => ({
      lane: 'announcements' as const,
      author: 'official',
      slot,
      id: `notice-${slot}`,
    })),
  ]);
  const expected = (await collect(fixture(source), [100])).ids;
  assert.deepEqual(new Set(expected), new Set(source.map((row) => row.postId)));
  for (const limits of [[1], [6], [20], [1, 6, 20, 3, 7]])
    assert.deepEqual((await collect(fixture(source), limits)).ids, expected);
  for (const slot of [6, 18, 30, 42]) assert.equal(expected[slot - 1], `notice-${slot}`);
  assert.ok(
    expected.findIndex(
      (id) => source.find((row) => row.postId === id)?.homeLane === 'recruitment',
    ) < 6,
  );
});

test('reserves first recruitment and imminent notice authors across all lanes', async () => {
  const source = rows([
    { id: 'same-as-recruit', author: 'recruiter' },
    { id: 'same-as-notice', author: 'official' },
    ...Array.from({ length: 45 }, (_, index) => ({ author: `reader-${index}` })),
    { lane: 'recruitment', id: 'recruit', author: 'recruiter' },
    { lane: 'announcements', author: 'official', slot: 6, id: 'notice' },
  ]);
  const ids = (await collect(fixture(source), [1])).ids;
  assert.equal(ids[4], 'recruit');
  assert.equal(ids[5], 'notice');
  assert.ok(ids.indexOf('same-as-recruit') >= 10);
  assert.ok(ids.indexOf('same-as-notice') >= 11);
  for (let index = 0; index < 40; index += 1) {
    const authors = ids
      .slice(index, index + 6)
      .map((id) => source.find((row) => row.postId === id)!.homeAuthorKey);
    assert.equal(new Set(authors).size, authors.length);
  }
});

test('an early naturally ranked recruitment already covers its nine-card window', async () => {
  const source = rows([
    { lane: 'recruitment', id: 'natural' },
    ...Array.from({ length: 35 }, () => ({})),
    { lane: 'recruitment', id: 'later' },
  ]);
  const ids = (await collect(fixture(source), [6])).ids;
  assert.equal(ids[0], 'natural');
  assert.equal(ids[16], 'later');
});

test('rolling six-card author uniqueness survives strong concentration when alternatives exist', async () => {
  const source = rows(
    Array.from({ length: 180 }, (_, index) => ({
      author: `writer-${Math.floor(index / 18)}`,
    })),
  );
  const ids = (await collect(fixture(source), [20])).ids;
  const remaining = new Map(source.map((row) => [row.postId, row]));
  const recent: string[] = [];
  for (const id of ids) {
    const row = remaining.get(id)!;
    if (
      [...remaining.values()].some(
        (candidate) => !recent.includes(candidate.homeAuthorKey),
      )
    )
      assert.ok(
        !recent.includes(row.homeAuthorKey),
        'never repeat while a distinct author can fill the slot',
      );
    remaining.delete(id);
    recent.push(row.homeAuthorKey);
    if (recent.length > 5) recent.shift();
  }
});

test('small-author exhausted pools use least-recent fallback and retain every post', async () => {
  const source = rows(
    Array.from({ length: 23 }, (_, index) => ({ author: `writer-${index % 3}` })),
  );
  const ids = (await collect(fixture(source), [1, 6, 20])).ids;
  assert.equal(ids.length, source.length);
  assert.deepEqual(
    ids.slice(0, 9).map((id) => source.find((row) => row.postId === id)!.authorId),
    [
      'writer-0',
      'writer-1',
      'writer-2',
      'writer-0',
      'writer-1',
      'writer-2',
      'writer-0',
      'writer-1',
      'writer-2',
    ],
  );
});

test('freshness and Signal quotas overlap and signal-heavy natural ranks do not dominate mixed pools', async () => {
  const source = rows([
    ...Array.from({ length: 120 }, () => ({})),
    ...Array.from({ length: 30 }, () => ({ lane: 'fresh-post' as const })),
    ...Array.from({ length: 30 }, () => ({ lane: 'signal' as const })),
    ...Array.from({ length: 30 }, () => ({ lane: 'fresh-signal' as const })),
  ]);
  const result = (await collect(fixture(source), [20])).ids
    .slice(0, 80)
    .map((id) => source.find((row) => row.postId === id)!);
  assert.ok(
    result.filter((row) => ['fresh-post', 'fresh-signal'].includes(row.homeLane))
      .length >= 16,
  );
  assert.ok(result.filter((row) => row.homeRole === 'SIGNAL').length >= 10);
  assert.ok(result.some((row) => row.homeLane === 'fresh-signal'));
  const heavy = rows([
    ...Array.from({ length: 100 }, () => ({ lane: 'signal' as const })),
    ...Array.from({ length: 100 }, () => ({})),
  ]);
  const first = (await collect(fixture(heavy), [20])).ids.slice(0, 60);
  assert.ok(
    first.filter((id) => heavy.find((row) => row.postId === id)!.homeRole === 'SIGNAL')
      .length <= 12,
  );
  const onlySignals = rows(
    Array.from({ length: 25 }, () => ({ lane: 'signal' as const })),
  );
  assert.equal((await collect(fixture(onlySignals), [20])).ids.length, 25);
});

test('page buffers batch reads and preserve their boundary across a thousand diverse authors', async () => {
  const source = rows(Array.from({ length: 1000 }, () => ({})));
  const f = fixture(source);
  const first = await readHomeRecommendedPage({
    ...f,
    state: initialHomeRecommendedState(),
    limit: 20,
  });
  assert.ok(f.reads <= 2);
  assert.equal(f.authorizations, 1);
  assert.equal(first.state.buffer!.length, 80);
  assert.deepEqual(
    (await collect(fixture(source), [1])).ids,
    (await collect(fixture(source), [20])).ids,
  );
});

test('hidden prefixes refill without an iteration cutoff; invisible rows never count as shown', async () => {
  const source = rows(Array.from({ length: 270 }, () => ({ author: 'same' })));
  const hidden = new Set(source.slice(0, 250).map((row) => row.postId));
  const result = await collect(fixture(source, hidden), [6]);
  assert.equal(result.ids.length, 20);
  assert.equal(result.ids[0], 'post-251');
  assert.equal(result.state.emitted, 20);
  assert.deepEqual(result.state.recentAuthors, Array(5).fill('user:same'));
  assert.deepEqual(
    (await collect(fixture(source, new Set(source.map((row) => row.postId))), [20])).ids,
    [],
  );
});

test('a large invisible author archive does not block a warm page of available other authors', async () => {
  const source = rows([
    ...Array.from({ length: 25000 }, () => ({ author: 'blocked' })),
    ...Array.from({ length: 150 }, (_, index) => ({ author: `visible-${index}` })),
  ]);
  const f = fixture(source, new Set(source.slice(0, 25000).map((row) => row.postId)));
  const page = await readHomeRecommendedPage({
    ...f,
    state: initialHomeRecommendedState(),
    limit: 20,
  });
  assert.deepEqual(
    page.ids,
    source.slice(25000, 25020).map((row) => row.postId),
  );
  assert.ok(f.reads <= 2, `candidate reads: ${f.reads}`);
  assert.equal(f.authorizations, 1);
  assert.equal(page.state.consumed[JSON.stringify(['ranked', 'user:blocked'])], 6);
});

test('deferred invisible prefixes preserve the same complete visible order across page boundaries', async () => {
  const source = rows([
    ...Array.from({ length: 250 }, () => ({ author: 'blocked' })),
    ...Array.from({ length: 150 }, (_, index) => ({ author: `visible-${index}` })),
  ]);
  const hidden = new Set(source.slice(0, 250).map((row) => row.postId));
  const expected = source.slice(250).map((row) => row.postId);
  for (const limits of [[1], [6], [20], [1, 6, 20, 7]]) {
    const result = await collect(fixture(source, hidden), limits);
    assert.deepEqual(result.ids, expected);
    assert.equal(result.state.consumed[JSON.stringify(['ranked', 'user:blocked'])], 250);
  }
});

test('a visible seventh post from a deferred author reappears after the retained pool rolls over', async () => {
  const source = rows([
    ...Array.from({ length: 18 }, () => ({ author: 'partly-hidden' })),
    ...Array.from({ length: 150 }, (_, index) => ({ author: `visible-${index}` })),
  ]);
  const hidden = new Set(source.slice(0, 6).map((row) => row.postId));
  const expected = (await collect(fixture(source, hidden), [100])).ids;
  assert.ok(
    expected.indexOf('post-7') >= 94,
    'the unexamined author continuation waits for the normal pool refill',
  );
  assert.deepEqual(new Set(expected), new Set(source.slice(6).map((row) => row.postId)));
  for (const limits of [[1], [6], [20], [1, 20, 6, 7]])
    assert.deepEqual((await collect(fixture(source, hidden), limits)).ids, expected);
});

test('buffered rows are reauthorized after every page and closed recruitments are never promoted', async () => {
  const source = rows([
    ...Array.from({ length: 40 }, () => ({})),
    { lane: 'recruitment', id: 'closed', author: 'closed' },
    { lane: 'recruitment', id: 'open', author: 'open' },
    { lane: 'announcements', slot: 6, author: 'official', id: 'notice' },
  ]);
  const f = fixture(source);
  const result = await collect(f, [1], (page) => {
    if (page === 0) {
      f.hidden.add('post-2');
      f.closed.add('closed');
    }
  });
  assert.ok(!result.ids.includes('post-2'));
  assert.equal(result.ids[4], 'open');
  assert.equal(result.ids[5], 'notice');
  assert.ok(result.ids.indexOf('closed') > 30);
  assert.deepEqual(
    new Set(result.ids),
    new Set(source.filter((row) => row.postId !== 'post-2').map((row) => row.postId)),
  );
});

test('abort interrupts candidate scans without mutating the checkpoint', async () => {
  const f = fixture(rows([{}]));
  const state = initialHomeRecommendedState();
  const controller = new AbortController();
  controller.abort(new Error('cancelled'));
  await assert.rejects(
    readHomeRecommendedPage({ ...f, state, limit: 1, signal: controller.signal }),
    /cancelled/,
  );
  assert.deepEqual(state, initialHomeRecommendedState());
});
