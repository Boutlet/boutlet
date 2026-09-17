import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Prisma } from '@prisma/client';

import { selectEngagementPostIds } from './select-engagement-posts';

type Reader = Parameters<typeof selectEngagementPostIds>[0]['reader'];
type Row = Awaited<ReturnType<Reader['findMany']>>[number];
const publishedAt = new Date('2026-09-17T00:00:00.000Z');
const post = (id: string, reactions = 0, comments = 0, date = publishedAt): Row => ({
  id,
  reactionCount: reactions,
  commentCount: comments,
  publishedAt: date,
});

const authorizedWhere = {
  channelId: 'selected-channel',
  status: 'PUBLISHED',
  publishedAt: {
    gte: new Date('2026-09-10T00:00:00.000Z'),
    lte: publishedAt,
  },
  AND: [{ author: { blockedBy: { none: { blockerId: 'viewer' } } } }],
} satisfies Prisma.PostWhereInput;

function reader(rows: Row[], onRead?: (args: Parameters<Reader['findMany']>[0]) => void) {
  let offset = 0;
  return {
    findMany: async (args) => {
      onRead?.(args);
      const batch = rows.slice(offset, offset + args.take);
      offset += batch.length;
      return batch;
    },
  } satisfies Reader;
}

describe('curated channel engagement ranking', () => {
  it('uses the reaction/comment sum and stable date/ID tie breakers', async () => {
    const ids = await selectEngagementPostIds({
      reader: reader([
        post('a-reactions', 9),
        post('b-balanced', 6, 6),
        post('c-older', 10, 2, new Date('2026-09-16T00:00:00.000Z')),
        post('d-comments', 0, 13),
        post('e-tie', 6, 6),
      ]),
      where: authorizedWhere,
      limit: 4,
    });
    assert.deepEqual(ids, ['d-comments', 'b-balanced', 'e-tie', 'c-older']);
  });

  it('finds winners beyond the first two pages and retains access/window filters on every batch', async () => {
    const rows = Array.from({ length: 1_100 }, (_, index) =>
      post(`p-${String(index).padStart(4, '0')}`, 0, index),
    );
    const calls: Parameters<Reader['findMany']>[0][] = [];
    const ids = await selectEngagementPostIds({
      reader: reader(rows, (args) => calls.push(args)),
      where: authorizedWhere,
      limit: 6,
    });
    assert.deepEqual(
      ids,
      Array.from({ length: 6 }, (_, index) => `p-${1099 - index}`),
    );
    assert.equal(calls.length, 3);
    assert.deepEqual(
      calls.map((call) => call.take),
      [500, 500, 500],
    );
    assert.deepEqual(calls[0].where, authorizedWhere);
    assert.deepEqual(calls[1].where, {
      AND: [authorizedWhere, { id: { gt: 'p-0499' } }],
    });
    assert.deepEqual(calls[2].where, {
      AND: [authorizedWhere, { id: { gt: 'p-0999' } }],
    });
    assert.deepEqual(Object.keys(calls[0].select).sort(), [
      'commentCount',
      'id',
      'publishedAt',
      'reactionCount',
    ]);
  });

  it('discards a late batch and stops scanning when the request is aborted', async () => {
    const controller = new AbortController();
    const reason = new Error('navigation aborted');
    let reads = 0;
    await assert.rejects(
      selectEngagementPostIds({
        reader: reader([post('a')], () => {
          reads += 1;
          controller.abort(reason);
        }),
        where: authorizedWhere,
        limit: 6,
        signal: controller.signal,
      }),
      reason,
    );
    assert.equal(reads, 1);
  });

  it('returns an empty page and propagates failures without partial ranking', async () => {
    assert.deepEqual(
      await selectEngagementPostIds({
        reader: reader([]),
        where: authorizedWhere,
        limit: 6,
      }),
      [],
    );
    const failure = new Error('database unavailable');
    await assert.rejects(
      selectEngagementPostIds({
        reader: {
          findMany: async () => {
            throw failure;
          },
        },
        where: authorizedWhere,
        limit: 6,
      }),
      failure,
    );
  });
});
