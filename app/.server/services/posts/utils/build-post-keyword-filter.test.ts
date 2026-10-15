import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildPostKeywordFilter } from './build-post-keyword-filter';

test('an inferred category is searchable even when it is absent from the source language text', () => {
  const filter = buildPostKeywordFilter('Bitcoin') as any;
  const labels = filter.OR.find((item: any) => item.categories)?.categories.hasSome;
  assert.ok(labels.includes('bitcoin'));
  assert.deepEqual(filter.OR.slice(0, 2), [
    { title: { contains: 'Bitcoin', mode: 'insensitive' } },
    { contentText: { contains: 'Bitcoin', mode: 'insensitive' } },
  ]);
});

test('hashtag search covers stored labels with or without a hash while preserving text search', () => {
  const filter = buildPostKeywordFilter('  #비트코인  ') as any;
  assert.deepEqual(filter.OR.find((item: any) => item.tags)?.tags.hasSome, [
    '#비트코인',
    '비트코인',
  ]);
  assert.equal(filter.OR[0].title.contains, '#비트코인');
  assert.deepEqual((buildPostKeywordFilter('#AI') as any).OR[3].tags.hasSome, [
    '#AI',
    'AI',
    '#ai',
    'ai',
  ]);
});

test('normal labels and category slugs stay exact and do not introduce wildcard matches', () => {
  for (const text of ['market-analysis', '孫正義', '이재용', '005930']) {
    const filter = buildPostKeywordFilter(text) as any;
    assert.deepEqual(filter.OR[2].categories.hasSome, [text]);
    assert.deepEqual(filter.OR[3].tags.hasSome, [text]);
  }
  assert.deepEqual((buildPostKeywordFilter('  #  ') as any).OR[3].tags.hasSome, ['#']);
});

test('empty search does not add an OR clause or empty array match to the access filter', () => {
  for (const keyword of [undefined, '', '  '])
    assert.deepEqual(buildPostKeywordFilter(keyword), {});
});
