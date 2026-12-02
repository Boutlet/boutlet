import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Prisma } from '@prisma/client';

import { selectMarketRowStories } from './select-market-row-stories';

type Reader = Parameters<typeof selectMarketRowStories>[0]['reader'];
type Row = Awaited<ReturnType<Reader['findMany']>>[number];
type Fixture = Row & { authorId: string; status: string };
const accessWhere: Prisma.PostWhereInput = {
  status: 'PUBLISHED',
  publishedAt: { not: null },
  authorId: { not: 'blocked' },
};
const post = (id: string, minutesAgo: number, relatedAssets: string[]): Fixture => ({
  id,
  title: id,
  previewText: 'Public preview',
  accessMode: 'FREE',
  lang: 'KO',
  i18n: { title: { en: id }, content: { en: 'Private document' } },
  relatedAssets,
  publishedAt: new Date(Date.parse('2026-09-21T12:00:00Z') - minutesAgo * 60_000),
  authorId: 'allowed',
  status: 'PUBLISHED',
});

function createReader(rows: Fixture[]) {
  const queries: Parameters<Reader['findMany']>[0][] = [];
  const reader: Reader = {
    async findMany(args) {
      queries.push(args);
      assert.ok(Array.isArray(args.where.AND));
      const [access, symbols] = args.where.AND;
      assert.deepEqual(access, accessWhere, 'Every batch keeps the access predicate');
      const requested = (symbols.relatedAssets as { hasSome: string[] }).hasSome;
      assert.deepEqual(args.orderBy, [{ publishedAt: 'desc' }, { id: 'asc' }]);
      assert.deepEqual(Object.keys(args.select).sort(), [
        'accessMode',
        'i18n',
        'id',
        'lang',
        'previewText',
        'publishedAt',
        'relatedAssets',
        'title',
      ]);
      return rows
        .filter(
          (row) =>
            row.status === access.status &&
            row.authorId !== 'blocked' &&
            row.publishedAt !== null &&
            row.relatedAssets.some((symbol) => requested.includes(symbol)),
        )
        .sort(
          (a, b) =>
            Number(b.publishedAt) - Number(a.publishedAt) || a.id.localeCompare(b.id),
        )
        .slice(0, args.take);
    },
  };
  return { reader, queries };
}

const load = (reader: Reader, symbols: string[], signal = new AbortController().signal) =>
  selectMarketRowStories({ reader, where: accessWhere, symbols, signal });
const ids = (stories: Awaited<ReturnType<typeof load>>) =>
  Object.fromEntries(
    Object.entries(stories).map(([symbol, rows]) => [symbol, rows.map((row) => row.id)]),
  );

describe('market directory story selection', () => {
  it('returns two newest distinct previews per symbol with stable ties and shared posts', async () => {
    const { reader, queries } = createReader([
      post('older', 3, ['BTC']),
      post('b-tie', 2, ['BTC']),
      post('a-tie', 2, ['BTC']),
      post('shared', 1, ['BTC', 'BTC', 'ETH', 'UNREQUESTED']),
      post('unrelated', 0, ['UNREQUESTED']),
      { ...post('blocked', 0, ['BTC', 'ETH']), authorId: 'blocked' },
      { ...post('draft', 0, ['BTC', 'ETH']), status: 'DRAFT' },
    ]);
    const result = await load(reader, ['BTC', 'ETH', 'BTC', 'EMPTY']);
    assert.deepEqual(ids(result), { BTC: ['shared', 'a-tie'], ETH: ['shared'] });
    assert.deepEqual(result.BTC[0].i18n, { title: { en: 'shared' }, previewText: {} });
    assert.equal(JSON.stringify(result).includes('Private'), false);
    assert.equal(queries.length, 1);
  });

  it('finds quiet symbols beyond busy batches without repeating a partial result', async () => {
    const { reader, queries } = createReader([
      post('quiet-new', 0, ['QUIET']),
      ...Array.from({ length: 220 }, (_, i) => post(`btc-${i}`, i + 1, ['BTC'])),
      ...Array.from({ length: 220 }, (_, i) => post(`eth-${i}`, i + 300, ['ETH'])),
      post('quiet-old', 600, ['QUIET']),
    ]);
    const result = await load(reader, ['BTC', 'ETH', 'QUIET', 'EMPTY']);
    assert.deepEqual(ids(result), {
      BTC: ['btc-0', 'btc-1'],
      ETH: ['eth-0', 'eth-1'],
      QUIET: ['quiet-new', 'quiet-old'],
    });
    assert.equal(queries.length, 3);
    assert.deepEqual(
      queries.map((query) => (query.where.AND as Prisma.PostWhereInput[])[1]),
      [
        { relatedAssets: { hasSome: ['BTC', 'ETH', 'QUIET', 'EMPTY'] } },
        { relatedAssets: { hasSome: ['ETH', 'QUIET', 'EMPTY'] } },
        { relatedAssets: { hasSome: ['QUIET', 'EMPTY'] } },
      ],
    );
  });

  it('finishes a large sparse directory without repeating a saturated batch', async () => {
    const symbols = Array.from({ length: 200 }, (_, i) => `SYMBOL-${i}`);
    const { reader, queries } = createReader(
      symbols.map((symbol, i) => post(symbol, i, [symbol])),
    );
    const result = await load(reader, symbols);
    assert.equal(Object.keys(result).length, symbols.length);
    assert.equal(queries.length, 1);
  });

  it('skips empty requests and aborts between batches', async () => {
    const { reader, queries } = createReader([post('a', 0, ['BTC'])]);
    assert.deepEqual(await load(reader, []), {});
    assert.equal(queries.length, 0);
    const controller = new AbortController();
    const original = reader.findMany;
    reader.findMany = async (args) => {
      const result = await original(args);
      controller.abort(new Error('cancelled'));
      return result;
    };
    await assert.rejects(load(reader, ['BTC'], controller.signal), /cancelled/);
    assert.equal(queries.length, 1);
    await assert.rejects(load(reader, ['BTC'], controller.signal), /cancelled/);
    assert.equal(queries.length, 1);
  });
});
