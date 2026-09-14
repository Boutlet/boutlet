/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import type { SafePost } from '~/common/types/data.types';
import { resetListSession, setListSession } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import {
  homePostsKey,
  type HomePostsResources,
  type HomePostsScope,
} from '~/lib/posts/home-posts.types';
import { createHomePostsActions } from '~/lib/posts/home-posts-cache';
import { createQueryClient } from '~/lib/query-client';

import { getPostReactionsStore } from './post-reactions-cache';
import type { ReactionSummary } from './reaction-summary';

const scope: HomePostsScope = { viewerId: 'viewer', language: 'ko', theme: 'dark' };
const empty: ReactionSummary = { total: 0, byKind: {}, myKinds: [] };
const liked: ReactionSummary = { total: 1, byKind: { LIKE: 1 }, myKinds: ['LIKE'] };
type Data = InfiniteListData<SafePost, HomePostsResources>;
function setup(t: TestContext) {
  const client = createQueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  const key = homePostsKey(scope);
  const data: Data = {
    pages: [
      {
        items: [
          {
            id: 'post',
            title: 'original',
            commentCount: 3,
            reactionCount: 0,
            reactionSummary: empty,
          } as SafePost,
        ],
        resources: {
          filesById: {},
          linkPreviewsById: {},
          codeHtmlsByPostId: {},
          paywallsByPostId: {},
          lockedPaywallsByPostId: {},
        },
        nextCursor: null,
        fetchedAt: 0,
      },
    ],
    pageParams: [null],
  };
  client.setQueryData(key, data);
  const requests: { resolve: (value: Response) => void; options?: RequestInit }[] = [];
  t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, options?: RequestInit) =>
      new Promise<Response>((resolve) => {
        requests.push({ resolve, options });
      }),
  );
  return {
    client,
    key,
    data,
    requests,
    store: getPostReactionsStore(client, scope),
    read: () => client.getQueryData<Data>(key)!.pages[0].items[0],
    answer: (index: number, summary: ReactionSummary) =>
      requests[index].resolve(
        Response.json({ postId: 'post', viewerId: 'viewer', summary }),
      ),
  };
}

describe('reaction list-cache integration', () => {
  it('updates all matching cached filters immediately while serializing requests', async (t) => {
    const { client, store, data, requests, read, answer } = setup(t);
    const secondKey = ['lists', 'posts', scope, { orderBy: 'popular' }];
    const otherKey = homePostsKey({ ...scope, viewerId: 'someone' });
    client.setQueryData(secondKey, data);
    client.setQueryData(otherKey, data);
    store.toggle('post', empty, 'LIKE');
    await setImmediate();
    assert.equal(read().reactionCount, 1);
    assert.equal(
      client.getQueryData<Data>(secondKey)!.pages[0].items[0].reactionCount,
      1,
    );
    assert.equal(client.getQueryData<Data>(otherKey)!.pages[0].items[0].reactionCount, 0);
    store.toggle('post', empty, 'LIKE');
    await setImmediate();
    assert.equal(read().reactionCount, 0);
    assert.equal(requests.length, 1);
    answer(0, liked);
    await setImmediate();
    assert.equal(requests.length, 2);
    assert.equal(
      read().reactionCount,
      0,
      'older add acknowledgement cannot undo newer remove intent',
    );
    answer(1, empty);
    await setImmediate();
    assert.equal(read().reactionCount, 0);
  });

  it('shares mutation ordering and cache updates across presentation changes', async (t) => {
    const { client, store, data, read, answer, requests } = setup(t);
    const alternateScope = { ...scope, language: 'en', theme: 'light' as const };
    const alternateKey = homePostsKey(alternateScope);
    client.setQueryData(alternateKey, data);
    const alternateStore = getPostReactionsStore(client, alternateScope);
    assert.equal(alternateStore, store);
    store.toggle('post', empty, 'LIKE');
    alternateStore.toggle('post', empty, 'LOVE');
    await setImmediate();
    assert.equal(requests.length, 1);
    assert.equal(read().reactionCount, 2);
    assert.equal(
      client.getQueryData<Data>(alternateKey)!.pages[0].items[0].reactionCount,
      2,
    );
    answer(0, liked);
    await setImmediate();
    assert.equal(requests.length, 2);
    answer(1, { total: 2, byKind: { LIKE: 1, LOVE: 1 }, myKinds: ['LIKE', 'LOVE'] });
    await setImmediate();
    assert.equal(
      client.getQueryData<Data>(alternateKey)!.pages[0].items[0].reactionCount,
      2,
    );
  });

  it('rejects only the failed reaction layer without reverting unrelated post changes', async (t) => {
    const { client, store, requests, read, answer } = setup(t);
    store.toggle('post', empty, 'LIKE');
    store.toggle('post', empty, 'LOVE');
    await createHomePostsActions(client, scope).update('post', {
      title: 'edited',
      commentCount: 4,
    });
    await setImmediate();
    requests[0].resolve(Response.json({ message: 'failed' }, { status: 503 }));
    await setImmediate();
    assert.equal(read().title, 'edited');
    assert.equal(read().commentCount, 4);
    assert.deepEqual(read().reactionSummary, {
      total: 1,
      byKind: { LOVE: 1 },
      myKinds: ['LOVE'],
    });
    answer(1, { total: 1, byKind: { LOVE: 1 }, myKinds: ['LOVE'] });
    await setImmediate();
    assert.equal(read().title, 'edited');
    assert.equal(read().reactionCount, 1);
  });

  it('does not overwrite a newly seeded same-key cache after a session reset', async (t) => {
    const { client, key, data, store, requests, read, answer } = setup(t);
    store.toggle('post', empty, 'LIKE');
    await setImmediate();
    resetListSession(client, false);
    setListSession(client, scope);
    client.setQueryData(key, data);
    assert.equal(requests[0].options?.signal?.aborted, true);
    answer(0, liked);
    await setImmediate();
    assert.deepEqual(read().reactionSummary, empty);
    assert.notEqual(getPostReactionsStore(client, scope), store);
  });

  it('drops a mismatched-viewer acknowledgement and rolls back only the mutation', async (t) => {
    const { store, requests, read } = setup(t);
    store.toggle('post', empty, 'LIKE');
    await setImmediate();
    requests[0].resolve(
      Response.json({ postId: 'post', viewerId: 'other-account', summary: liked }),
    );
    await setImmediate();
    assert.deepEqual(read().reactionSummary, empty);
    assert.match(store.getSnapshot('post', empty).error!, /계정 정보/);
  });
});
