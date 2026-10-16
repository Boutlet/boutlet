/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  fetchHomePostsPage,
  ListScopeChangedError,
  refreshHomePostFiles,
} from './home-posts.api';
import { toHomePostsPage } from './home-posts.dto';
import { homePostsFilter } from './home-posts.types';

const scope = { viewerId: null, language: 'ko' } as const;
const meta = { scope, fetchedAt: 123 };

describe('Fastify home list transport', () => {
  it('requests latest posts and keeps ordinary, Bout, Mission and Signal entries in response order', async (t) => {
    const topic = {
      id: 'bout-1',
      title: 'Compare first-use experiences',
      summary: 'Discover what helps new users.',
      publicationOrigin: 'PLATFORM_PREPARED',
      authorPresentation: 'NONE',
      post: { id: 'post-bout', title: 'Discover', lang: 'EN' },
    };
    const mission = {
      id: 'mission-1',
      title: 'Record a signing screen',
      description: 'Compare the permissions shown.',
      publicationOrigin: 'COMMUNITY_PROMOTED',
      authorPresentation: 'NONE',
      post: { id: 'post-mission', title: 'Request', lang: 'EN' },
    };
    const baseContext = {
      topic,
      mission: null,
      season: { id: 'season-0', ordinal: 0, name: 'Season 0' },
      round: {
        id: 'round-1',
        title: 'First-use contributions',
        status: 'OPEN',
        submissionsCloseAt: '2026-10-31T14:59:00.000Z',
        budgetUnits: '900719925474099312345678',
        maxAwardUnits: '100000000000000000000',
        unitSymbol: 'R',
        unitDecimals: 18,
      },
      signalCount: 1,
      contributionDelta: null,
      evidenceCount: null,
      references: [],
    };
    const raw = {
      items: [
        {
          id: 'post-signal',
          type: 'ARTICLE',
          publishedAt: '2026-10-13T04:00:00.000Z',
          boutContext: {
            ...baseContext,
            role: 'SIGNAL',
            authorPresentation: 'PROFILE',
            mission,
            round: null,
            contributionDelta: 'Compared two signing screens.',
            evidenceCount: 2,
          },
        },
        {
          id: 'post-ordinary',
          type: 'NOTE',
          publishedAt: '2026-10-13T03:00:00.000Z',
          boutContext: null,
        },
        {
          id: 'post-mission',
          type: 'NOTE',
          publishedAt: '2026-10-13T02:00:00.000Z',
          boutContext: {
            ...baseContext,
            role: 'MISSION',
            publicationOrigin: mission.publicationOrigin,
            authorPresentation: 'NONE',
            mission,
          },
        },
        {
          id: 'post-bout',
          type: 'ARTICLE',
          publishedAt: '2026-10-13T01:00:00.000Z',
          boutContext: {
            ...baseContext,
            role: 'BOUT',
            publicationOrigin: topic.publicationOrigin,
            authorPresentation: 'NONE',
          },
        },
      ],
      cursor: 'next+latest/post=cursor',
      filesById: {},
      meta,
    };
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(raw));
    const page = await fetchHomePostsPage(
      scope,
      null,
      new AbortController().signal,
      homePostsFilter('latest'),
    );
    const [url] = fetch.mock.calls[0].arguments;
    const parsed = new URL(String(url), 'https://boutlet.test');
    assert.equal(parsed.pathname, '/api/posts/discovery');
    assert.equal(parsed.searchParams.get('sort'), 'latest');
    assert.equal(parsed.searchParams.get('surface'), 'home');
    assert.equal(parsed.searchParams.get('limit'), '20');
    assert.equal(parsed.searchParams.get('type'), 'all');
    assert.deepEqual(page.items, raw.items);
    assert.deepEqual(
      page.items.map((post) => post.boutContext?.role ?? 'POST'),
      ['SIGNAL', 'POST', 'MISSION', 'BOUT'],
    );
    assert.equal(page.nextCursor, raw.cursor);
    assert.equal(page.fetchedAt, meta.fetchedAt);
  });

  it('normalizes the flat REST payload with the same adapter as the loader', async (t) => {
    const cursor = 'opaque+cursor/with=encoding';
    const raw = { items: [{ id: 'first' }], cursor, filesById: {}, meta };
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) => Response.json(raw),
    );
    const page = await fetchHomePostsPage(scope, cursor, new AbortController().signal);
    assert.deepEqual(page, toHomePostsPage(raw, meta.fetchedAt));
    const [url, options] = fetch.mock.calls[0].arguments;
    const parsed = new URL(String(url), 'https://boutlet.test');
    assert.equal(parsed.pathname, '/api/posts');
    assert.equal(parsed.searchParams.get('cursor'), cursor);
    assert.equal(parsed.searchParams.get('limit'), '20');
    assert.equal(parsed.searchParams.get('excludeBlockedUsers'), 'true');
    assert.equal(options?.method, 'GET');
    assert.equal(options?.cache, 'no-store');
    assert.equal(options?.credentials, 'include');
    assert.equal(
      new Headers(options?.headers).get('X-Boutlet-List-Scope'),
      JSON.stringify(scope),
    );
    assert.equal(new Headers(options?.headers).get('X-Boutlet-Language'), scope.language);
    assert.deepEqual(Object.keys(page.resources).sort(), [
      'codeHtmlsByPostId',
      'filesById',
      'linkPreviewsById',
      'lockedPaywallsByPostId',
      'paywallsByPostId',
    ]);
  });

  it('sends public post file refresh to Fastify without requiring a logged-in viewer', async (t) => {
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) =>
        Response.json({ filesById: {}, meta }),
    );
    assert.deepEqual(
      await refreshHomePostFiles(scope, 'post-1', new AbortController().signal),
      { scope, filesById: {} },
    );
    const [url, options] = fetch.mock.calls[0].arguments;
    assert.equal(url, '/api/posts/files/refresh');
    assert.equal(options?.method, 'POST');
    assert.deepEqual(JSON.parse(String(options?.body)), { postIds: ['post-1'] });
  });

  it('rejects malformed JSON contracts and mismatching scope before caching data', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
    for (const payload of [
      null,
      {},
      { items: [], meta: { scope } },
      { items: null, meta },
      { items: [{ id: 1 }], meta },
      { items: [], cursor: {}, meta },
      { items: [], filesById: [], meta },
    ]) {
      fetch.mock.mockImplementation(async () => Response.json(payload));
      await assert.rejects(
        fetchHomePostsPage(scope, null, new AbortController().signal),
        TypeError,
      );
    }
    fetch.mock.mockImplementation(async () =>
      Response.json({
        items: [],
        meta: { ...meta, scope: { ...scope, viewerId: 'other' } },
      }),
    );
    await assert.rejects(
      fetchHomePostsPage(scope, null, new AbortController().signal),
      ListScopeChangedError,
    );
  });

  it('accepts changed theme metadata for later pages and signed-file refresh', async (t) => {
    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({
        items: [{ id: 'next-post' }],
        cursor: 'next-cursor',
        filesById: {},
        meta: { ...meta, scope: { ...scope, theme: 'light' } },
      }),
    );
    const signal = new AbortController().signal;
    const page = await fetchHomePostsPage(scope, 'previous-cursor', signal);
    assert.equal(page.items[0].id, 'next-post');
    assert.equal(page.nextCursor, 'next-cursor');
    assert.deepEqual(await refreshHomePostFiles(scope, 'post', signal), {
      scope,
      filesById: {},
    });
  });

  it('preserves cancellation and never starts an already aborted request', async (t) => {
    const controller = new AbortController();
    controller.abort();
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ items: [], meta }),
    );
    await assert.rejects(fetchHomePostsPage(scope, null, controller.signal), {
      name: 'AbortError',
    });
    assert.equal(fetch.mock.callCount(), 0);
  });

  it('aborts a running REST request through the query signal', async (t) => {
    const controller = new AbortController();
    t.mock.method(
      globalThis,
      'fetch',
      (_url: unknown, options?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener(
            'abort',
            () => reject(options.signal?.reason),
            { once: true },
          );
        }),
    );
    const pending = fetchHomePostsPage(scope, null, controller.signal);
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
  });

  it('turns HTTP failures into a retryable error rather than an empty success page', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ error: { message: 'temporary' } }, { status: 503 }),
    );
    await assert.rejects(
      fetchHomePostsPage(scope, null, new AbortController().signal),
      /503/,
    );
    assert.equal(
      fetch.mock.callCount(),
      1,
      'retries must be explicit, not an unbounded transport loop',
    );
  });
});
