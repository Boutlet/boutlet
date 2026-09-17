import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { serializeListValue, toHomePostsPage } from './home-posts.dto';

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
});

it('preserves bookmark totals independently of page size and rejects invalid totals', () => {
  for (const totalCount of [0, 42]) {
    assert.equal(
      toHomePostsPage({ items: [], cursor: null, totalCount }).totalCount,
      totalCount,
    );
  }
  assert.equal(toHomePostsPage({ items: [], cursor: null }).totalCount, undefined);
  for (const totalCount of [-1, 0.5, '42', null]) {
    assert.throws(
      () => toHomePostsPage({ items: [], cursor: null, totalCount }),
      TypeError,
    );
  }
});
