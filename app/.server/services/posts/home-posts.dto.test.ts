import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HOME_POSTS_SCOPE_HEADER } from '~/lib/posts/home-posts.types';

import { toCursor } from '../../db/prisma/search/cursor';
import {
  assertHomePostsScope,
  readHomePostsCursor,
  readRefreshPostIds,
  serializeListValue,
  toHomePostsPage,
} from './home-posts.dto';

const scope = { viewerId: 'alice', language: 'ko', theme: 'dark' } as const;

describe('home posts transport', () => {
  it('serializes dates, monetary integers and Decimal toJSON values without precision loss', () => {
    assert.deepEqual(
      serializeListValue({
        createdAt: new Date('2026-09-13T00:00:00.000Z'),
        priceAtomic: 900719925474099312345678n,
        decimal: { toJSON: () => '123456789.123456789' },
      }),
      {
        createdAt: '2026-09-13T00:00:00.000Z',
        priceAtomic: '900719925474099312345678',
        decimal: '123456789.123456789',
      },
    );
  });

  it('makes an empty or inaccessible page a successful terminal collection', () => {
    const page = toHomePostsPage({ items: [], cursor: 'NOT_ACCESSIBLE' });
    assert.deepEqual(page.items, []);
    assert.equal(page.nextCursor, null);
    assert.deepEqual(page.resources, {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    });
    assert.ok(Number.isFinite(page.fetchedAt));
  });

  it('rejects an invalid query result instead of leaving consumers loading indefinitely', () => {
    assert.throws(() => toHomePostsPage({ items: null }), TypeError);
    assert.throws(() => toHomePostsPage({ items: [{ id: 123 }] }), TypeError);
    assert.throws(() => toHomePostsPage({ items: [], cursor: {} }), TypeError);
  });

  it('round-trips the actual search service compound cursor', () => {
    const cursor = toCursor({
      id: 'post-1',
      publishedAt: new Date(),
      createdAt: new Date(),
    });
    assert.equal(
      readHomePostsCursor(`https://boutlet.test/api/home/posts?cursor=${cursor}`),
      cursor,
    );
    assert.equal(readHomePostsCursor('https://boutlet.test/api/home/posts'), null);
  });

  it('rejects oversized, malformed and Prisma-operator-shaped cursors before database access', () => {
    const malicious = toCursor({
      id: { not: null },
      publishedAt: new Date(),
      createdAt: new Date(),
    });
    for (const query of [
      'cursor=broken',
      `cursor=${'a'.repeat(2049)}`,
      `cursor=${malicious}`,
      'cursor=a&cursor=b',
      'userId=someone-else',
    ]) {
      assert.throws(
        () => readHomePostsCursor(`https://boutlet.test/api/home/posts?${query}`),
        { status: 400 },
      );
    }
  });

  it('rejects a stale viewer or setting scope instead of serving data under the wrong key', () => {
    const request = (expected: unknown) =>
      new Request('https://boutlet.test/api/home/posts', {
        headers: { [HOME_POSTS_SCOPE_HEADER]: JSON.stringify(expected) },
      });
    assert.doesNotThrow(() => assertHomePostsScope(request(scope), scope));
    for (const expected of [
      { ...scope, viewerId: 'bob' },
      { ...scope, language: 'en' },
      { ...scope, theme: 'light' },
    ]) {
      assert.throws(
        () => assertHomePostsScope(request(expected), scope),
        (error) => error instanceof Response && error.status === 409,
      );
    }
    assert.throws(() => assertHomePostsScope(request(null), scope), { status: 400 });
  });

  it('accepts only a bounded post-ID list for authorized file refresh', () => {
    assert.deepEqual(readRefreshPostIds({ postIds: ['a', 'a', 'b'] }), ['a', 'b']);
    for (const body of [
      { fileIds: ['secret-file'] },
      { postIds: [] },
      { postIds: Array(21).fill('a') },
      { postIds: ['../file'] },
    ]) {
      assert.throws(() => readRefreshPostIds(body), { status: 400 });
    }
  });
});
