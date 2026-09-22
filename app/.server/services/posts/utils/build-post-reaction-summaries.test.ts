import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Prisma } from '@prisma/client';

import { buildPostReactionSummaries } from './build-post-reaction-summaries';

type Reader = Parameters<typeof buildPostReactionSummaries>[0];

function database(
  postReaction: unknown,
  onTransaction?: (options: unknown) => void,
): Reader {
  return {
    $transaction: async (
      callback: (tx: Pick<Prisma.TransactionClient, 'postReaction'>) => unknown,
      options: unknown,
    ) => {
      onTransaction?.(options);
      return callback({ postReaction } as Pick<Prisma.TransactionClient, 'postReaction'>);
    },
  } as unknown as Reader;
}

describe('feed reaction aggregation', () => {
  it('batches a page into aggregate and viewer-only queries without exposing participant IDs', async () => {
    const calls: { name: string; args: unknown }[] = [];
    const db = database({
      groupBy: async (args: unknown) => {
        calls.push({ name: 'groupBy', args });
        return [
          { postId: 'a', kind: 'LIKE', _count: { _all: 3 } },
          { postId: 'a', kind: 'INSIGHTFUL', _count: { _all: 2 } },
          { postId: 'b', kind: 'THINKING', _count: { _all: 1 } },
        ];
      },
      findMany: async (args: unknown) => {
        calls.push({ name: 'findMany', args });
        return [
          { postId: 'a', kind: 'INSIGHTFUL' },
          { postId: 'a', kind: 'LIKE' },
        ];
      },
    });
    const result = await buildPostReactionSummaries(db, ['a', 'b', 'a', 'empty'], 'me');
    assert.deepEqual(calls, [
      {
        name: 'groupBy',
        args: {
          by: ['postId', 'kind'],
          where: { postId: { in: ['a', 'b', 'empty'] } },
          _count: { _all: true },
        },
      },
      {
        name: 'findMany',
        args: {
          where: { postId: { in: ['a', 'b', 'empty'] }, userId: 'me' },
          select: { postId: true, kind: true },
        },
      },
    ]);
    assert.deepEqual(result.get('a'), {
      total: 5,
      byKind: { LIKE: 3, INSIGHTFUL: 2 },
      myKinds: ['LIKE', 'INSIGHTFUL'],
    });
    assert.deepEqual(result.get('b'), { total: 1, byKind: { THINKING: 1 }, myKinds: [] });
    assert.deepEqual(result.get('empty'), { total: 0, byKind: {}, myKinds: [] });
  });

  it('skips the user query for anonymous visitors and all DB work for an empty page', async () => {
    let aggregates = 0;
    const db = database(
      {
        groupBy: async () => {
          aggregates += 1;
          return [];
        },
        findMany: async () => {
          throw new Error('must not fetch reactors');
        },
      },
      (options) => assert.deepEqual(options, { isolationLevel: 'RepeatableRead' }),
    );
    assert.deepEqual(await buildPostReactionSummaries(db, []), new Map());
    assert.equal(aggregates, 0);
    assert.deepEqual(
      await buildPostReactionSummaries(db, ['a']),
      new Map([['a', { total: 0, byKind: {}, myKinds: [] }]]),
    );
    assert.equal(aggregates, 1);
  });

  it('requests a stable snapshot and propagates DB failures instead of publishing partial state', async () => {
    const failure = new Error('database connection unavailable');
    let transactionCount = 0;
    const db = database(
      {
        groupBy: async () => {
          throw failure;
        },
        findMany: async () => [{ postId: 'a', kind: 'LIKE' }],
      },
      (options) => {
        transactionCount += 1;
        assert.deepEqual(options, { isolationLevel: 'RepeatableRead' });
      },
    );
    await assert.rejects(buildPostReactionSummaries(db, ['a'], 'me'), failure);
    assert.equal(transactionCount, 1);
  });
});
