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

  it('preserves feed Bout context through SSR and list normalization', () => {
    const boutContext = {
      role: 'BOUT',
      topic: {
        id: 'bout-1',
        title: 'A shared research topic',
        summary: 'Compare the same source period.',
        lang: 'KO',
        post: null,
      },
      quote: {
        kind: 'POST',
        id: 'source-post',
        title: 'Original title',
        previewText: 'Original preview',
        lang: 'KO',
        publishedAt: new Date('2026-10-11T23:00:00.000Z'),
        author: { displayName: 'Writer', handle: 'writer', avatarUrl: null },
        thumbnail: {
          url: 'https://cdn.boutlet.io/public/cover.png',
          width: 72,
          height: 78,
        },
      },
      mission: null,
      season: { id: 'season-0', ordinal: 0, name: 'Season 0' },
      round: {
        id: 'round-1',
        title: 'First round',
        status: 'OPEN',
        submissionsCloseAt: '2026-10-31T14:59:00.000Z',
        budgetUnits: '900719925474099312345678',
        maxAwardUnits: '100000000000000000000',
        unitSymbol: 'R',
        unitDecimals: 18,
      },
      signalCount: 3,
      contributionDelta: null,
      evidenceCount: null,
      references: [],
    };

    const page = toHomePostsPage({
      items: [{ id: 'bout-post', boutContext }, { id: 'ordinary-post' }],
      cursor: 'next-post',
    });

    assert.deepEqual(page.items[0].boutContext, {
      ...boutContext,
      quote: {
        ...boutContext.quote,
        publishedAt: '2026-10-11T23:00:00.000Z',
      },
    });
    assert.equal(
      page.items[0].boutContext?.round?.budgetUnits,
      '900719925474099312345678',
    );
    assert.equal(page.items[1].boutContext, undefined);
    assert.equal(page.nextCursor, 'next-post');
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
