import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import type { ProtectedPaywallContentResponse } from '~/hooks/use-web3/types/protected.types';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';
import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import { resetListSession, setListSession } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';

import { toHomePostsPage } from './home-posts.dto';
import { homePostsKey, type HomePostsResources } from './home-posts.types';
import {
  createPaywallContentActions,
  createPublicPaywallContentActions,
  PaywallContentUnavailableError,
} from './paywall-content';
import { postDetailKey, toPostDetailPage } from './post-detail';

type Data = InfiniteListData<SafePost, HomePostsResources>;
const scope = { viewerId: 'buyer', language: 'ko' };
const target = { postId: 'post/id', key: 'chapter-one' };
const cacheKey = postDetailKey(scope, target.postId);
function wall(
  key = target.key,
  extra: Partial<DraftBundlePaywall> = {},
): DraftBundlePaywall {
  // Only fields consumed by the resource merger are needed for these fixtures.
  return {
    id: key,
    postId: target.postId,
    key,
    structure: { version: 1, blocks: [] },
    ...extra,
  } as DraftBundlePaywall;
}
function content(
  extra: Partial<DraftBundlePaywall> = {},
): ProtectedPaywallContentResponse {
  return {
    paywallsByKey: { [target.key]: wall(target.key, extra) },
    filesById: {
      paid: {
        id: 'paid',
        publicUrl: null,
        mimeType: 'image/png',
        renderCache: { original: { url: 'https://example.test/signed?new' } },
      },
    },
    codeHtmlsById: { protectedCode: '<code>paid</code>' },
  };
}
function initialData(): Data {
  return {
    pages: [
      toHomePostsPage(
        {
          items: [{ id: target.postId, commentCount: 7, reactionCount: 3 }],
          cursor: 'next',
          codeHtmlsByPostId: { [target.postId]: { publicCode: 'original' } },
          paywallsByPostId: { [target.postId]: { previous: wall('previous') } },
          lockedPaywallsByPostId: {
            [target.postId]: {
              [target.key]: {
                id: target.key,
                postId: target.postId,
                key: target.key,
              } as LockedPaywall,
              next: { id: 'next', postId: target.postId, key: 'next' } as LockedPaywall,
            },
          },
        },
        123,
      ),
      toHomePostsPage({ items: [{ id: 'another-post' }], cursor: null }, 124),
    ],
    pageParams: [null, 'next'],
  };
}
function setup(t: TestContext) {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  const before = initialData();
  client.setQueryData(cacheKey, before);
  return {
    client,
    before,
    actions: createPaywallContentActions(client, scope, target),
    read: () => client.getQueryData<Data>(cacheKey)!,
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}

test('paid resources update existing same-viewer lists without changing entities, cursors or other paywalls', async (t) => {
  const { client, before, actions, read } = setup(t);
  const englishKey = homePostsKey({ ...scope, language: 'en' });
  const otherKey = postDetailKey({ ...scope, viewerId: 'other-user' }, target.postId);
  client.setQueryData(englishKey, before);
  client.setQueryData(otherKey, before);
  const otherBefore = client.getQueryData(otherKey);
  assert.equal(await actions.merge(content()), true);
  const after = read();
  assert.equal(after.pageParams, before.pageParams);
  assert.equal(after.pages[0].items, before.pages[0].items);
  assert.equal(after.pages[0].nextCursor, 'next');
  assert.equal(after.pages[0].fetchedAt, 123);
  assert.equal(after.pages[1], before.pages[1]);
  const resources = after.pages[0].resources;
  assert.equal(resources.paywallsByPostId[target.postId].previous.id, 'previous');
  assert.equal(resources.paywallsByPostId[target.postId][target.key].id, target.key);
  assert.equal(resources.lockedPaywallsByPostId[target.postId][target.key], undefined);
  assert.equal(resources.lockedPaywallsByPostId[target.postId].next.id, 'next');
  assert.equal(resources.codeHtmlsByPostId[target.postId].publicCode, 'original');
  assert.equal(
    resources.codeHtmlsByPostId[target.postId].protectedCode,
    '<code>paid</code>',
  );
  assert.equal(
    resources.filesById.paid.renderCache?.original?.url,
    'https://example.test/signed?new',
  );
  assert.ok(
    client.getQueryData<Data>(englishKey)!.pages[0].resources.paywallsByPostId[
      target.postId
    ][target.key],
  );
  assert.equal(client.getQueryData(otherKey), otherBefore);
});

test('resources on a quoted target page also receive the unlocked target, but unrelated pages do not', async (t) => {
  const { client, actions } = setup(t);
  const quotedKey = homePostsKey(scope);
  const quoted = initialData();
  quoted.pages[0].items = [{ id: 'quote-source' } as SafePost];
  client.setQueryData(quotedKey, quoted);
  await actions.merge(content());
  assert.ok(
    client.getQueryData<Data>(quotedKey)!.pages[0].resources.paywallsByPostId[
      target.postId
    ][target.key],
  );
  assert.equal(client.getQueryData<Data>(quotedKey)!.pages[1], quoted.pages[1]);
});

test('only the requested paywall key is unlocked even when a response contains another key', async (t) => {
  const { actions, read } = setup(t);
  const response = content();
  response.paywallsByKey.next = wall('next');
  await actions.merge(response);
  assert.equal(read().pages[0].resources.paywallsByPostId[target.postId].next, undefined);
  assert.ok(read().pages[0].resources.lockedPaywallsByPostId[target.postId].next);
});

test('legacy unlock bundles retain matching public translations without reusing edited fields or replaced paywalls', async (t) => {
  const { client, actions, read } = setup(t);
  const current = initialData();
  const title = '유료 구간';
  const description = '새 설명';
  const translatedTitle = { en: 'Paid section' };
  Object.assign(
    current.pages[0].resources.lockedPaywallsByPostId[target.postId][target.key],
    {
      title,
      description: '이전 설명',
      publicI18n: {
        title: translatedTitle,
        description: { en: 'Old description' },
      },
    },
  );
  client.setQueryData(cacheKey, current);
  const readPublicI18n = () =>
    read().pages[0].resources.paywallsByPostId[target.postId][target.key].publicI18n;

  for (let i = 0; i < 2; i++) {
    await actions.merge(content({ title, description }));
    assert.deepEqual(readPublicI18n(), { title: translatedTitle });
  }
  const publicI18n = { description: { en: 'New description' } };
  await actions.merge(content({ title, description, publicI18n }));
  assert.deepEqual(readPublicI18n(), publicI18n);
  await actions.merge(content({ id: 'replacement', title, description }));
  assert.equal(readPublicI18n(), undefined);
});

test('missing or mismatched authorized targets do not unlock the card', async (t) => {
  const { actions, read, before } = setup(t);
  for (const response of [
    { ...content(), paywallsByKey: {} },
    content({ postId: 'some-other-post' }),
    content({ key: 'some-other-key' }),
  ])
    await assert.rejects(actions.merge(response), PaywallContentUnavailableError);
  assert.equal(read(), before);
});

test('removed caches and old account generations cannot be recreated by late purchase results', async (t) => {
  const { client, actions } = setup(t);
  client.removeQueries({ queryKey: cacheKey, exact: true });
  assert.equal(await actions.merge(content()), false);
  assert.equal(client.getQueryData(cacheKey), undefined);
  resetListSession(client, false);
  setListSession(client, scope);
  client.setQueryData(cacheKey, initialData());
  const current = client.getQueryData(cacheKey);
  assert.equal(actions.isCurrent(), false);
  assert.equal(await actions.merge(content()), false);
  assert.equal(client.getQueryData(cacheKey), current);
});

test('canonical refresh merges protected translations, links and media without replacing concurrent reactions', async (t) => {
  const { client, actions, read } = setup(t);
  await actions.merge(content());
  const response = deferred<Response>();
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (..._args: Parameters<typeof globalThis.fetch>) => response.promise,
  );
  const refresh = actions.refresh();
  const current = read();
  client.setQueryData(cacheKey, {
    ...current,
    pages: [
      {
        ...current.pages[0],
        items: [{ ...current.pages[0].items[0], reactionCount: 4 }],
      },
      current.pages[1],
    ],
  });
  const translated = { paragraph: { ko: { text: '구매한 한국어 콘텐츠' } } };
  response.resolve(
    Response.json({
      post: { id: target.postId, reactionCount: 3 },
      ...content({ i18nByBlockId: translated }),
      linkPreviewsById: {
        paidLink: {
          url: 'https://example.test',
          normalizedUrl: 'https://example.test',
          status: 'READY',
        },
      },
    }),
  );
  assert.equal(await refresh, true);
  assert.equal(read().pages[0].items[0].reactionCount, 4);
  assert.deepEqual(
    read().pages[0].resources.paywallsByPostId[target.postId][target.key].i18nByBlockId,
    translated,
  );
  assert.equal(
    read().pages[0].resources.linkPreviewsById.paidLink.url,
    'https://example.test',
  );
  assert.equal(fetch.mock.calls[0].arguments[0], '/api/posts/post%2Fid');
  const options = fetch.mock.calls[0].arguments[1]!;
  assert.equal(options.cache, 'no-store');
  assert.equal(
    new Headers(options.headers).get('X-Boutlet-Comment-Viewer'),
    scope.viewerId,
  );
  assert.equal(new Headers(options.headers).get(UI_LANGUAGE_HEADER), scope.language);

  // A simultaneous older x402 bundle without translations must not erase them.
  await actions.merge(content());
  assert.deepEqual(
    read().pages[0].resources.paywallsByPostId[target.postId][target.key].i18nByBlockId,
    translated,
  );
});

test('failed or still-locked canonical detail does not undo confirmed access', async (t) => {
  const { actions, read } = setup(t);
  await actions.merge(content());
  const responses = [
    new Response(null, { status: 503 }),
    Response.json({
      post: { id: target.postId },
      paywallsByKey: {},
      lockedPaywallsByKey: { [target.key]: { id: target.key } },
    }),
  ];
  t.mock.method(globalThis, 'fetch', async () => responses.shift()!);
  const before = read();
  await assert.rejects(actions.refresh(), PaywallContentUnavailableError);
  await assert.rejects(actions.refresh(), PaywallContentUnavailableError);
  assert.equal(read(), before);
});

test('an unlock response cannot reuse private translations after source edits or replacement', async (t) => {
  const translated = { paragraph: { content: { en: 'Private English' } } };
  const { actions, read } = setup(t);
  const current = () =>
    read().pages[0].resources.paywallsByPostId[target.postId][target.key];
  for (const replacement of [
    { contentHash: 'new-source' },
    {
      structure: {
        version: 1 as const,
        blocks: [{ id: 'new', type: 'paragraph' as const, content: [] }],
      },
    },
    { id: 'replacement' },
  ]) {
    await actions.merge(content({ contentHash: 'source', i18nByBlockId: translated }));
    await actions.merge(content({ contentHash: 'source', ...replacement }));
    assert.equal(current().i18nByBlockId, undefined);
  }
  await actions.merge(content({ i18nByBlockId: translated }));
  await actions.merge(content({ i18nByBlockId: null }));
  assert.equal(current().i18nByBlockId, null);
});

test('canonical response arriving after logout is discarded even after the same user logs back in', async (t) => {
  const { client, actions } = setup(t);
  const response = deferred<Response>();
  t.mock.method(globalThis, 'fetch', async () => response.promise);
  const pending = actions.refresh();
  resetListSession(client, false);
  setListSession(client, scope);
  const newData = initialData();
  client.setQueryData(cacheKey, newData);
  response.resolve(Response.json({ post: { id: target.postId }, ...content() }));
  assert.equal(await pending, false);
  assert.equal(client.getQueryData(cacheKey), newData);
});

test('cancelled pre-purchase requests cannot later overwrite the unlocked resources', async (t) => {
  const { client, actions, read } = setup(t);
  const oldResponse = deferred<ReturnType<typeof toPostDetailPage>>();
  let started = false;
  const request = client
    .fetchInfiniteQuery({
      queryKey: cacheKey,
      initialPageParam: null,
      queryFn: async () => {
        started = true;
        return oldResponse.promise;
      },
      getNextPageParam: () => undefined,
    })
    .catch(() => undefined);
  assert.equal(started, true);
  await actions.merge(content());
  oldResponse.resolve(
    toPostDetailPage({ post: { id: target.postId }, paywallsByKey: {} }, target.postId),
  );
  await request;
  assert.ok(read().pages[0].resources.paywallsByPostId[target.postId][target.key]);
});

test('anonymous publication refresh is canonical, deduplicated and scoped to guest caches', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  const guest = { viewerId: null, language: 'ko' };
  setListSession(client, guest);
  const key = postDetailKey(guest, target.postId);
  client.setQueryData(key, initialData());
  const response = deferred<Response>();
  const fetch = t.mock.method(globalThis, 'fetch', async () => response.promise);
  const first = createPublicPaywallContentActions(client, guest, target);
  const second = createPublicPaywallContentActions(client, guest, target);
  const pending = first.refresh();
  assert.equal(second.refresh(), pending);
  assert.equal(fetch.mock.calls.length, 1);
  response.resolve(
    Response.json({
      post: { id: target.postId },
      ...content({
        freeUnlockEnabled: true,
        freeUnlockAt: '2020-01-01T00:00:00Z',
      }),
    }),
  );
  assert.equal(await pending, true);
  const cached = client.getQueryData<Data>(key)!;
  assert.ok(cached.pages[0].resources.paywallsByPostId[target.postId][target.key]);
  assert.equal(
    cached.pages[0].resources.lockedPaywallsByPostId[target.postId][target.key],
    undefined,
  );
  assert.equal(
    new Headers(fetch.mock.calls[0].arguments[1]!.headers).get(
      'X-Boutlet-Comment-Viewer',
    ),
    'anonymous',
  );
  assert.equal(createPaywallContentActions(client, guest, target).isCurrent(), false);
});

test('guest publication refresh rejects an unmarked private bundle and can retry', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  const guest = { viewerId: null, language: 'en' };
  setListSession(client, guest);
  const key = postDetailKey(guest, target.postId);
  client.setQueryData(key, initialData());
  const before = client.getQueryData(key);
  const responses = [
    Response.json({ post: { id: target.postId }, ...content() }),
    Response.json({
      post: { id: target.postId },
      ...content({ freeUnlockEnabled: true, freeUnlockAt: '2020-01-01' }),
    }),
  ];
  t.mock.method(globalThis, 'fetch', async () => responses.shift()!);
  const actions = createPublicPaywallContentActions(client, guest, target);
  await assert.rejects(actions.refresh(), PaywallContentUnavailableError);
  assert.equal(client.getQueryData(key), before);
  assert.equal(await actions.refresh(), true);
});

test('guest publication arriving after login cannot write into the next session', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  const guest = { viewerId: null, language: 'ko' };
  setListSession(client, guest);
  const guestKey = postDetailKey(guest, target.postId);
  client.setQueryData(guestKey, initialData());
  const response = deferred<Response>();
  t.mock.method(globalThis, 'fetch', async () => response.promise);
  const pending = createPublicPaywallContentActions(client, guest, target).refresh();
  resetListSession(client, false);
  setListSession(client, scope);
  const buyerData = initialData();
  client.setQueryData(cacheKey, buyerData);
  response.resolve(
    Response.json({
      post: { id: target.postId },
      ...content({ freeUnlockEnabled: true, freeUnlockAt: '2020-01-01' }),
    }),
  );
  assert.equal(await pending, false);
  assert.equal(client.getQueryData(guestKey), undefined);
  assert.equal(client.getQueryData(cacheKey), buyerData);
});

test('whole-post access restores the body from an authorized canonical response only', async (t) => {
  const { client, actions, read } = setup(t);
  const initial = initialData();
  Object.assign(initial.pages[0].items[0], { accessMode: 'PREMIUM', document: null });
  client.setQueryData(cacheKey, initial);
  const otherKey = postDetailKey({ ...scope, viewerId: 'another' }, target.postId);
  client.setQueryData(otherKey, initial);

  const premiumBundle = content({ scope: 'POST', structure: null });
  const document = { structure: { version: 1, blocks: [{ id: 'protected' }] } };
  const responses = [
    Response.json({
      ...premiumBundle,
      post: { id: target.postId, accessMode: 'PREMIUM', document: null },
    }),
    Response.json({
      ...premiumBundle,
      post: {
        id: target.postId,
        accessMode: 'PREMIUM',
        document,
        reactionCount: 1,
        previewText: 'Authorized preview',
      },
    }),
  ];
  t.mock.method(globalThis, 'fetch', async () => responses.shift()!);
  assert.equal(await actions.merge(premiumBundle), false);
  await assert.rejects(actions.refresh(), PaywallContentUnavailableError);
  assert.ok(read().pages[0].resources.lockedPaywallsByPostId[target.postId][target.key]);
  assert.equal(read().pages[0].items[0].document, null);

  assert.equal(await actions.refresh(), true);
  assert.deepEqual(read().pages[0].items[0].document, document);
  assert.equal(read().pages[0].items[0].reactionCount, 3);
  assert.equal(read().pages[0].items[0].previewText, 'Authorized preview');
  assert.equal(
    read().pages[0].resources.lockedPaywallsByPostId[target.postId][target.key],
    undefined,
  );
  assert.equal(
    read().pages[0].resources.paywallsByPostId[target.postId][target.key].scope,
    'POST',
  );
  assert.equal(client.getQueryData<Data>(otherKey)?.pages[0].items[0].document, null);
});
