import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Prisma } from '@prisma/client';

import { toCursor } from '~/.server/db/prisma/search/cursor';

import { parseWindowedPostsCursor, selectWindowedPostIds } from './select-windowed-posts';

type Reader = Parameters<typeof selectWindowedPostIds>[0]['reader'];
type Row = Awaited<ReturnType<Reader['findMany']>>[number];
type Fixture = Row & {
  channelId: string;
  status: string;
  authorId: string;
  viewCount: number;
};
const now = new Date('2026-09-17T12:00:00.000Z');
const day = 24 * 60 * 60 * 1000;
const post = (
  id: string,
  daysAgo: number,
  reactions = 0,
  reads = 0,
  comments = 0,
  views = 0,
): Fixture => ({
  id,
  publishedAt: new Date(now.getTime() - daysAgo * day),
  reactionCount: reactions,
  readCount: reads,
  commentCount: comments,
  viewCount: views,
  channelId: 'channel',
  status: 'PUBLISHED',
  authorId: 'author',
});
const baseWhere: Prisma.PostWhereInput = {
  channelId: 'channel',
  status: 'PUBLISHED',
  authorId: { not: 'blocked' },
};

// Evaluate the emitted Prisma predicates so tests exercise actual keyset paging.
function matches(row: Fixture, where: Record<string, any>): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'AND') return condition.every((entry: any) => matches(row, entry));
    if (key === 'OR') return condition.some((entry: any) => matches(row, entry));
    const value = row[key as keyof Fixture];
    if (condition instanceof Date) return Number(value) === condition.getTime();
    if (condition && typeof condition === 'object') {
      return Object.entries(condition).every(([operator, target]: [string, any]) => {
        if (operator === 'gt') return value! > target;
        if (operator === 'gte') return value! >= target;
        if (operator === 'lt') return value! < target;
        if (operator === 'lte') return value! <= target;
        if (operator === 'not') return value !== target;
        throw new Error(`Unexpected operator ${operator}`);
      });
    }
    return value === condition;
  });
}
function createReader(rows: Fixture[]) {
  const queries: Parameters<Reader['findMany']>[0][] = [];
  const reader: Reader = {
    async findMany(args) {
      queries.push(args);
      return rows
        .filter((row) => matches(row, args.where))
        .sort((a, b) => {
          for (const field of args.orderBy) {
            const [key, order] = Object.entries(field)[0];
            const left = a[key as keyof Fixture]!;
            const right = b[key as keyof Fixture]!;
            const comparison = left < right ? -1 : left > right ? 1 : 0;
            if (comparison) return order === 'desc' ? -comparison : comparison;
          }
          return 0;
        })
        .slice(0, args.take)
        .map(
          (row) =>
            Object.fromEntries(
              Object.keys(args.select).map((key) => [key, row[key as keyof Fixture]]),
            ) as Row,
        );
    },
  };
  return { reader, queries };
}

describe('rolling weekly post ranking', () => {
  it('prioritizes newer weeks, then reactions, reads, comments, publication and ID regardless of views', async () => {
    const { reader } = createReader([
      post('old-popular', 9, 99999, 99999, 99999),
      post('recent-zero', 0),
      post('reaction-wins', 5, 11),
      post('read-wins', 4, 10, 5, 0, 0),
      post('comment-wins', 3, 10, 4, 9, 0),
      post('newer-tie', 1, 10, 4, 8, 0),
      post('b-tie', 2, 10, 4, 8, 999999),
      post('a-tie', 2, 10, 4, 8, 1),
      post('exact-week-boundary', 7, 100000),
      post('future', -1, 999999),
    ]);
    const result = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 20,
    });
    assert.deepEqual(result.ids, [
      'reaction-wins',
      'read-wins',
      'comment-wins',
      'newer-tie',
      'a-tie',
      'b-tie',
      'recent-zero',
      'exact-week-boundary',
      'old-popular',
    ]);
    assert.equal(result.cursor, null);
  });

  it('finds one highlight in the newest occupied week even when all posts are older than seven days', async () => {
    const { reader } = createReader([
      post('older-most-popular', 28, 99999, 99999, 99999),
      post('newest-by-date', 9, 1, 10, 100),
      post('weekly-top', 11, 5, 3, 20),
      post('weekly-runner-up', 10, 5, 2, 200),
    ]);
    const result = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 1,
    });
    assert.deepEqual(result.ids, ['weekly-top']);
  });

  it('fills pages across weeks and keeps the original boundary after the clock advances', async () => {
    const rows = [
      post('new', 1, 3),
      post('tie-a', 2, 2),
      post('tie-b', 2, 2),
      post('previous', 8, 30),
      post('two-weeks', 14, 40),
      post('distant', 700, 100),
    ];
    const { reader, queries } = createReader(rows);
    const first = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 2,
    });
    assert.deepEqual(first.ids, ['new', 'tie-a']);
    assert.ok(first.cursor);
    const originalAnchor = parseWindowedPostsCursor(first.cursor, now).asOf;
    rows.push(post('arrived-later', -1, 999));
    let cursor: string | null = first.cursor;
    const ids = [...first.ids];
    let pages = 0;
    while (cursor) {
      assert.ok(++pages <= 5, 'pagination must terminate');
      const next = await selectWindowedPostIds({
        reader,
        where: baseWhere,
        now: new Date(now.getTime() + 9 * day),
        limit: 2,
        cursor,
      });
      ids.push(...next.ids);
      cursor = next.cursor;
      if (cursor)
        assert.deepEqual(
          parseWindowedPostsCursor(cursor, new Date(now.getTime() + 9 * day)).asOf,
          originalAnchor,
        );
    }
    assert.deepEqual(ids, ['new', 'tie-a', 'tie-b', 'previous', 'two-weeks', 'distant']);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(queries.length < 15, 'skip empty weeks without visiting each week');
    for (const query of queries) {
      assert.ok(JSON.stringify(query.where).includes(JSON.stringify(baseWhere)));
      assert.ok(query.take <= 3);
      assert.deepEqual(Object.keys(query.select).sort(), [
        'commentCount',
        'id',
        'publishedAt',
        'reactionCount',
        'readCount',
      ]);
    }
  });

  it('pages by read counts before comments and excludes views from the cursor', async () => {
    const { reader } = createReader([
      post('a', 1, 5, 8, 0, 0),
      post('b', 1, 5, 7, 100, 99999),
      post('c', 1, 5, 7, 90, 999999),
      post('d', 1, 5, 6, 999, 9999999),
    ]);
    let cursor: string | null = null;
    const ids: string[] = [];
    for (let page = 0; page < 4; page++) {
      const result = await selectWindowedPostIds({
        reader,
        where: baseWhere,
        now,
        limit: 1,
        cursor,
      });
      ids.push(...result.ids);
      cursor = result.cursor;
      if (cursor) {
        const values = parseWindowedPostsCursor(cursor, now);
        assert.equal(values.readCount, [8, 7, 7][page]);
        assert.equal('viewCount' in values, false);
      }
    }
    assert.deepEqual(ids, ['a', 'b', 'c', 'd']);
    assert.equal(cursor, null);
  });

  it('retains visibility filters for ranking and empty-week jumps', async () => {
    const { reader } = createReader([
      { ...post('blocked', 0, 99), authorId: 'blocked' },
      { ...post('draft', 0, 99), status: 'DRAFT' },
      { ...post('other-channel', 0, 99), channelId: 'other' },
      post('allowed', 100, 1),
    ]);
    assert.deepEqual(
      (await selectWindowedPostIds({ reader, where: baseWhere, now })).ids,
      ['allowed'],
    );
  });

  it('can continue after the cursor post is deleted and returns null at the end', async () => {
    const rows = [post('a', 0, 3), post('b', 1, 2), post('c', 8, 1)];
    const { reader } = createReader(rows);
    const first = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 1,
    });
    rows.shift();
    const next = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      cursor: first.cursor,
      limit: 2,
    });
    assert.deepEqual(next.ids, ['b', 'c']);
    assert.equal(next.cursor, null);
  });

  it('aborts between reads without returning partial results', async () => {
    const signal = new AbortController();
    const { reader, queries } = createReader([post('a', 1)]);
    const original = reader.findMany;
    reader.findMany = async (args) => {
      const rows = await original(args);
      signal.abort(new Error('cancelled'));
      return rows;
    };
    await assert.rejects(
      selectWindowedPostIds({ reader, where: baseWhere, now, signal: signal.signal }),
      /cancelled/,
    );
    assert.equal(queries.length, 1);
  });

  it('rejects malformed anchors, incompatible cursors, and invalid counts', () => {
    const row = post('valid', 1);
    const {
      channelId: _channelId,
      status: _status,
      authorId: _authorId,
      viewCount: _viewCount,
      ...values
    } = row;
    const valid = { ...values, asOf: now };
    assert.doesNotThrow(() => parseWindowedPostsCursor(toCursor(valid), now));
    const { asOf: _asOf, ...noAnchor } = valid;
    const { readCount: _readCount, ...legacyValues } = valid;
    for (const cursor of [
      '',
      'bad',
      toCursor(noAnchor),
      toCursor({ ...valid, asOf: new Date(now.getTime() + day) }),
      toCursor({ ...valid, publishedAt: new Date(now.getTime() + day) }),
      toCursor({ ...valid, readCount: -1 }),
      toCursor({ ...valid, readCount: '20' }),
      toCursor({ ...legacyValues, viewCount: 20 }),
      toCursor({ ...valid, commentCount: 0.5 }),
      toCursor({ ...valid, reactionCount: 2147483648 }),
      toCursor({ ...valid, createdAt: now }),
    ])
      assert.throws(
        () => parseWindowedPostsCursor(cursor, now),
        /Invalid windowed posts cursor/,
      );
  });
});

describe('rolling three-day post ranking', () => {
  it('groups the full history into three-day windows and uses the same engagement tie-breakers', async () => {
    const { reader } = createReader([
      post('old-popular', 4, 99999, 99999, 99999),
      post('recent-zero', 0),
      post('reaction-wins', 2.5, 11),
      post('read-wins', 2, 10, 5, 0, 0),
      post('comment-wins', 1.5, 10, 4, 9, 0),
      post('newer-tie', 0.5, 10, 4, 8, 0),
      post('b-tie', 1, 10, 4, 8, 999999),
      post('a-tie', 1, 10, 4, 8, 1),
      post('exact-three-day-boundary', 3, 100000),
      post('exact-six-day-boundary', 6, 1000000),
      post('distant', 300, 2000000),
      post('future', -1, 999999),
      { ...post('blocked', 0, 999999), authorId: 'blocked' },
      { ...post('draft', 0, 999999), status: 'DRAFT' },
      { ...post('other-channel', 0, 999999), channelId: 'other' },
    ]);
    const result = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 20,
      windowDays: 3,
    });
    assert.deepEqual(result.ids, [
      'reaction-wins',
      'read-wins',
      'comment-wins',
      'newer-tie',
      'a-tie',
      'b-tie',
      'recent-zero',
      'exact-three-day-boundary',
      'old-popular',
      'exact-six-day-boundary',
      'distant',
    ]);
    assert.equal(result.cursor, null);
    const weekly = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 1,
    });
    assert.deepEqual(weekly.ids, ['exact-six-day-boundary']);
  });

  it('keeps the three-day boundary fixed across pages and skips empty windows', async () => {
    const rows = [
      post('new', 0, 5),
      post('tie-a', 1, 4),
      post('tie-b', 1, 4),
      post('boundary', 3, 30),
      post('older', 6, 40),
      post('distant', 300, 100),
    ];
    const { reader, queries } = createReader(rows);
    const first = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 2,
      windowDays: 3,
    });
    assert.deepEqual(first.ids, ['new', 'tie-a']);
    assert.ok(first.cursor);
    rows.push(post('arrived-later', -1, 999));
    let cursor = first.cursor;
    const ids = [...first.ids];
    for (let page = 0; cursor && page < 5; page++) {
      const later = new Date(now.getTime() + 4 * day);
      const values = parseWindowedPostsCursor(cursor, later, 3);
      assert.deepEqual(values.asOf, now);
      assert.equal(values.windowDays, 3);
      assert.equal('viewCount' in values, false);
      const next = await selectWindowedPostIds({
        reader,
        where: baseWhere,
        now: later,
        limit: 2,
        cursor,
        windowDays: 3,
      });
      ids.push(...next.ids);
      cursor = next.cursor;
    }
    assert.equal(cursor, null);
    assert.deepEqual(ids, ['new', 'tie-a', 'tie-b', 'boundary', 'older', 'distant']);
    assert.ok(queries.length < 15, 'Empty three-day windows must be skipped');
  });

  it('finds a highlight even when the newest post is older than three days', async () => {
    const { reader } = createReader([
      post('older-popular', 15, 99999),
      post('newest', 10, 1),
      post('top', 11, 10),
    ]);
    const result = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 1,
      windowDays: 3,
    });
    assert.deepEqual(result.ids, ['top']);
  });

  it('rejects cursors from a different window size and malformed three-day cursors', async () => {
    const { reader } = createReader([post('a', 1, 3), post('b', 1, 2)]);
    const weekly = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 1,
    });
    const threeDay = await selectWindowedPostIds({
      reader,
      where: baseWhere,
      now,
      limit: 1,
      windowDays: 3,
    });
    assert.ok(weekly.cursor);
    assert.ok(threeDay.cursor);
    const values = parseWindowedPostsCursor(threeDay.cursor, now, 3);
    assert.throws(
      () => parseWindowedPostsCursor(threeDay.cursor!, now, 7),
      /Invalid windowed posts cursor/,
    );
    for (const cursor of [
      weekly.cursor,
      toCursor({ ...values, windowDays: 7 }),
      toCursor({ ...values, windowDays: '3' }),
      toCursor({ ...values, readCount: -1 }),
      toCursor({ ...values, asOf: new Date(now.getTime() + day) }),
    ]) {
      await assert.rejects(
        selectWindowedPostIds({ reader, where: baseWhere, now, cursor, windowDays: 3 }),
        /Invalid windowed posts cursor/,
      );
    }
  });
});
