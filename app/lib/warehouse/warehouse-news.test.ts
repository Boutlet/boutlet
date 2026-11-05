import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  newsArticleFixture,
  newsCursorFixture,
} from '../../../tests/fixtures/warehouse-news';
import { loadModule } from '../../../tests/helpers/load-module';
import { formatNewsQuery, formatPostsNewsQuery } from './warehouse-news-query';

/** Mirrors Server's querystringParser for news scalar and repeated-array filters:
 * qs.parse first decodes query values; decodeAll then decodes every string again. */
function parsePostsNewsQuery(query: URLSearchParams) {
  const parsed = Object.fromEntries(
    [...new Set(query.keys())].map((key) => {
      const values = query.getAll(key);
      return [key, values.length === 1 ? values[0] : values];
    }),
  );
  const decodeAll = (value: any): any =>
    typeof value === 'string'
      ? decodeURIComponent(value)
      : Array.isArray(value)
        ? value.map(decodeAll)
        : value && typeof value === 'object'
          ? Object.fromEntries(
              Object.entries(value).map(([key, item]) => [key, decodeAll(item)]),
            )
          : value;
  return decodeAll(parsed);
}

it('Warehouse list/detail clients preserve flat response and supported direction query without decoding cursors', async () => {
  const calls: [string, RequestInit][] = [];
  const article = newsArticleFixture();
  const payload = { items: [article], cursor: newsCursorFixture };
  const client = loadModule<typeof import('./warehouse-news')>(
    new URL('./warehouse-news.ts', import.meta.url),
    {
      '../fetch': {
        safeFetch: async (url: string, init: RequestInit) => {
          calls.push([url, init]);
          return { ok: true, data: url.includes('?') ? payload : article };
        },
      },
      './warehouse-news-query': { formatNewsQuery },
      './warehouse-utils': {
        WAREHOUSE_API_URL: 'https://warehouse.test',
        WAREHOUSE_HEADERS: { 'X-API-Key': 'fixture-key' },
      },
    },
  );
  const result = await client.fetchNewsList({
    direction: 'neutral',
    orderBy: 'top',
    keyword: '日本語 + %',
    cursor: newsCursorFixture,
    tags: ['news', 'crypto'],
    urgency: 0,
  });
  assert.equal(result, payload);
  const url = new URL(calls[0][0]);
  assert.equal(url.pathname, '/v1/socials/news');
  assert.equal(url.searchParams.get('cursor'), newsCursorFixture);
  assert.equal(url.searchParams.get('keyword'), '日本語 + %');
  assert.equal(url.searchParams.get('direction'), 'neutral');
  assert.deepEqual(url.searchParams.getAll('tags'), ['news', 'crypto']);
  assert.equal(await client.fetchNews('article/id?x=1'), article);
  assert.equal(new URL(calls[1][0]).pathname, '/v1/socials/news/article%2Fid%3Fx%3D1');
});

it('same-origin posts news client accepts the complete Warehouse filters with no null cursor', async () => {
  let request: [string, RequestInit];
  const response = {
    ok: true,
    data: { items: [newsArticleFixture()], cursor: newsCursorFixture },
  };
  const client = loadModule<typeof import('../api/posts/news-list.api')>(
    new URL('../api/posts/news-list.api.ts', import.meta.url),
    {
      '~/lib/fetch': {
        safeFetch: async (url: string, init: RequestInit) => {
          request = [url, init];
          return response;
        },
      },
      '~/lib/warehouse/warehouse-news-query': { formatPostsNewsQuery },
    },
  );
  assert.equal(
    await client.newsList({
      direction: 'down',
      lang: 'ko',
      categories: ['badNews'],
      tags: ['crypto'],
      orderBy: 'top',
      keyword: '한글 & BTC',
      from: 0,
      to: 1,
      cursor: null,
    }),
    response,
  );
  const url = new URL(request[0], 'https://boutlet.test');
  assert.equal(url.pathname, '/api/posts/news');
  assert.equal(url.searchParams.get('direction'), 'down');
  assert.equal(parsePostsNewsQuery(url.searchParams).keyword, '한글 & BTC');
  assert.equal(url.searchParams.has('cursor'), false);
  assert.equal(request[1].credentials, 'include');
});

it('preserves percent literals, encoded-looking text and opaque cursors through the legacy proxy parser', async () => {
  let request: string;
  const client = loadModule<typeof import('../api/posts/news-list.api')>(
    new URL('../api/posts/news-list.api.ts', import.meta.url),
    {
      '~/lib/fetch': {
        safeFetch: async (url: string) => {
          request = url;
          return { ok: true, data: { items: [] } };
        },
      },
      '~/lib/warehouse/warehouse-news-query': { formatPostsNewsQuery },
    },
  );
  const cursor = `${newsCursorFixture}%/+=`;
  for (const keyword of ['%', '%20', '한국어 % & +']) {
    await client.newsList({
      keyword,
      cursor,
      symbols: ['BTC', 'TOKEN%20+USD'],
      tags: ['news%', '한글 & +'],
      direction: 'neutral',
      urgency: 0,
    });
    const query = new URL(request, 'https://boutlet.test').searchParams;
    assert.equal(query.get('keyword'), encodeURIComponent(keyword));
    assert.deepEqual(parsePostsNewsQuery(query), {
      keyword,
      cursor,
      symbols: ['BTC', 'TOKEN%20+USD'],
      tags: ['news%', '한글 & +'],
      direction: 'neutral',
      urgency: '0',
    });
    const warehouseQuery = new URLSearchParams(formatNewsQuery({ keyword, cursor }));
    assert.equal(warehouseQuery.get('keyword'), keyword);
    assert.equal(warehouseQuery.get('cursor'), cursor);
  }
});
