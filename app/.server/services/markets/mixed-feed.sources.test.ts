import assert from 'node:assert/strict';
import { it } from 'node:test';

import { newsArticleFixture } from '../../../../tests/fixtures/warehouse-news';
import { loadModule } from '../../../../tests/helpers/load-module';
import { createMixedFeedCache } from './mixed-feed-cache';
import type { MixedSourceArgs } from './mixed-feed-core';
import { toMixedNewsListItem } from './mixed-feed-news.dto';

function fixture() {
  const postQueries: any[] = [];
  const newsQueries: any[] = [];
  const hydrations: any[] = [];
  const detailQueries: string[] = [];
  const hiddenNews = new Set<string>();
  let time = Date.parse('2026-11-05T01:00:30Z');
  let activeDetails = 0;
  let maxActiveDetails = 0;
  let detailFailure = false;
  const policies: any[] = [];
  const policy = {
    status: 'PUBLISHED',
    type: { not: 'PORTFOLIO' },
    relatedAssets: { hasSome: ['BTC'] },
    AND: [{ blockedAuthorPolicy: true }, { channelMembershipPolicy: true }],
  };
  const article = newsArticleFixture({
    content: 'full private-size body',
    structure: { blocks: ['full body'] },
  });
  const sourceModule = loadModule<typeof import('./mixed-feed.sources')>(
    new URL('./mixed-feed.sources.ts', import.meta.url),
    {
      '~/.server/db/prisma/prisma': { prisma: { post: {} } },
      '~/.server/db/prisma/search/search': {
        searchPrisma: async (_reader: unknown, query: unknown) => {
          postQueries.push(query);
          return {
            items: [{ id: 'p', publishedAt: new Date(article.publishedAt) }],
            cursor: 'post-cursor',
          };
        },
      },
      '../posts/home-posts.dto': { toHomePostsPage: (value: unknown) => value },
      '../posts/posts-list.service': {
        searchPostsList: async (query: unknown) => {
          hydrations.push(query);
          return { items: [{ id: 'p' }], resources: {} };
        },
      },
      './mixed-feed-news.dto': { toMixedNewsListItem },
      './posts.service': {
        accessibleMarketPostWhere: async (...args: unknown[]) => {
          policies.push(args);
          return policy;
        },
      },
      './warehouse.service': {
        loadMarketNews: async (query: unknown) => {
          newsQueries.push(query);
          return {
            items: [
              article,
              newsArticleFixture({ id: 'hidden', visibility: false }),
              newsArticleFixture({ id: 'draft', status: 'draft' }),
            ],
            cursor: 'news-cursor',
          };
        },
        loadMarketNewsById: async (id: string) => {
          detailQueries.push(id);
          activeDetails++;
          maxActiveDetails = Math.max(maxActiveDetails, activeDetails);
          await Promise.resolve();
          activeDetails--;
          if (detailFailure) throw new Error('news detail unavailable');
          if (id === 'gone') return null;
          return newsArticleFixture({
            id,
            visibility: !hiddenNews.has(id),
            status: id === 'archived' ? 'archived' : 'published',
          });
        },
      },
    },
  );
  const sources = sourceModule.createMixedSources(
    createMixedFeedCache({ redis: null, now: () => time }),
    () => time,
  );
  const args: MixedSourceArgs = {
    scope: { viewerId: 'viewer', language: 'ja-JP' },
    symbol: 'BTC',
    cursor: null,
    range: { from: null, to: Date.parse('2026-11-05T01:00:30Z') },
    asOf: Date.parse('2026-11-05T01:00:30Z'),
    signal: new AbortController().signal,
  };
  return {
    sources,
    args,
    policy,
    policies,
    postQueries,
    newsQueries,
    hydrations,
    article,
    detailQueries,
    hiddenNews,
    advance: (milliseconds: number) => {
      time += milliseconds;
    },
    now: () => time,
    maxActiveDetails: () => maxActiveDetails,
    failDetails: () => {
      detailFailure = true;
    },
  };
}

it('post candidates select only IDs and timestamps under the existing publication/block/channel policy', async () => {
  const f = fixture();
  const page = await f.sources.posts(f.args);
  assert.deepEqual(f.postQueries[0].select, { id: true, publishedAt: true });
  assert.deepEqual(f.postQueries[0].where.AND[0], f.policy);
  assert.deepEqual(f.postQueries[0].orderBy, [{ publishedAt: 'desc' }, { id: 'asc' }]);
  assert.equal(f.postQueries[0].limit, 40);
  assert.deepEqual(page.items, [
    { kind: 'post', id: 'p', publishedAt: f.article.publishedAt },
  ]);
  assert.equal(f.hydrations.length, 0);
  await f.sources.posts(f.args);
  assert.equal(f.postQueries.length, 1);
  await f.sources.posts({
    ...f.args,
    scope: { ...f.args.scope, viewerId: 'another-viewer' },
  });
  assert.equal(
    f.postQueries.length,
    2,
    'membership-scoped IDs never cross viewer cache keys',
  );
});

it('public light news candidates share language/symbol/minute caches across viewers while keeping exact chart query bounds', async () => {
  const f = fixture();
  const page = await f.sources.news(f.args);
  await f.sources.news({
    ...f.args,
    asOf: f.args.asOf + 100,
    scope: { viewerId: 'another-viewer', language: 'ja-JP' },
  });
  assert.equal(f.newsQueries.length, 1);
  assert.equal(f.newsQueries[0].language, 'ja');
  assert.equal(f.newsQueries[0].range.to, Date.parse('2026-11-05T01:01:00Z'));
  assert.equal(
    page.items.length,
    1,
    'hidden and draft articles do not enter the public cache',
  );
  const item = page.items[0];
  assert.equal(item.kind, 'news');
  if (item.kind !== 'news') return;
  assert.equal('content' in item.news, false);
  assert.equal('structure' in item.news, false);
  assert.deepEqual(item.news.crypto, []);
  assert.equal(item.news.summaryJa, f.article.summaryJa);
  assert.equal(item.news.sourceLink, f.article.sourceLink);
  const range = {
    from: Date.parse('2026-11-05T00:00:00Z'),
    to: Date.parse('2026-11-05T00:45:00Z'),
  };
  await f.sources.news({ ...f.args, range, requestedRange: range });
  assert.deepEqual(f.newsQueries.at(-1).range, range);
});

it('hydration requests only selected manifest IDs with current viewer and interval policy, and never uses candidate cache resources', async () => {
  const f = fixture();
  await f.sources.hydrate(['p', 'p2'], { ...f.args, theme: 'light' });
  assert.deepEqual(f.hydrations[0].additionalWhere.id, { in: ['p', 'p2'] });
  assert.equal(f.hydrations[0].additionalWhere.publishedAt.lt.getTime(), f.args.asOf);
  assert.equal(f.hydrations[0].userId, 'viewer');
  assert.equal(f.hydrations[0].limit, 2);
  assert.equal(f.hydrations[0].theme, 'light');
  await f.sources.hydrate(['p'], {
    ...f.args,
    scope: { viewerId: null, language: 'en' },
  });
  assert.equal(f.hydrations.length, 2);
  assert.equal(f.hydrations[1].userId, undefined);
  const empty = await f.sources.hydrate([], f.args);
  assert.equal(f.hydrations.length, 2);
  assert.deepEqual(empty.items, []);
});

it('the public list DTO requires its provider contract and strips nested excess payload', () => {
  assert.throws(
    () => toMixedNewsListItem(newsArticleFixture({ provider: undefined })),
    /provider/,
  );
  const item = toMixedNewsListItem(
    newsArticleFixture({
      thumbnail: {
        smallUrl: 'https://example.test/image.jpg',
        secret: 'not-a-list-field',
      },
    }),
  );
  assert.deepEqual(item.thumbnail, { smallUrl: 'https://example.test/image.jpg' });
  assert.equal('baseUrl' in item.provider, false);
});

it('news visibility is reused for only 60 seconds, then hidden, archived and missing stories are omitted with cached negative results', async () => {
  const f = fixture();
  const page = await f.sources.news(f.args);
  const item = page.items[0];
  assert.equal(item.kind, 'news');
  if (item.kind !== 'news') return;
  assert.equal((await f.sources.hydrateNews([item], f.args)).length, 1);
  assert.equal(f.detailQueries.length, 0, 'a fresh list page has no detail N+1');
  f.advance(60_001);
  f.hiddenNews.add(item.id);
  const stale = [item, { ...item, id: 'archived' }, { ...item, id: 'gone' }];
  assert.deepEqual(await f.sources.hydrateNews(stale, f.args), []);
  assert.equal(f.detailQueries.length, 3);
  assert.deepEqual(await f.sources.hydrateNews(stale, f.args), []);
  assert.equal(
    f.detailQueries.length,
    3,
    'hidden and missing public IDs are negatively cached for 60 seconds',
  );
});

it('stale news revalidation has at most four concurrent reads and source errors propagate', async () => {
  const f = fixture();
  const page = await f.sources.news(f.args);
  const item = page.items[0];
  if (item.kind !== 'news') return assert.fail('missing fixture news');
  f.advance(60_001);
  const stale = Array.from({ length: 11 }, (_, index) => ({
    ...item,
    id: `id-${index}`,
  }));
  const visible = await f.sources.hydrateNews(stale, f.args);
  assert.equal(visible.length, 11);
  assert.equal(f.maxActiveDetails(), 4);
  assert.equal(
    visible.every((entry) => entry.verifiedAt === f.now()),
    true,
  );
  assert.equal(
    visible.every(
      (entry) => !('content' in entry.news) && entry.news.crypto.length === 0,
    ),
    true,
  );
  f.failDetails();
  await assert.rejects(
    f.sources.hydrateNews([{ ...item, id: 'failing' }], f.args),
    /unavailable/,
  );
});
