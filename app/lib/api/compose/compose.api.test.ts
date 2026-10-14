/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  ComposeRequestError,
  getPostEditData,
  listComposeChannels,
  publishComposeDraft,
  saveComposeDraft,
  updatePostContent,
} from './compose.api';

const bundle = {
  filesById: {},
  linkPreviewsById: {},
  paywallsByKey: {},
  attachments: [],
};

it('uses existing cookie-authenticated draft/publish contracts without dropping block metadata', async (t) => {
  const responses = [
    {
      ...bundle,
      post: { id: 'post/id', type: 'ARTICLE' },
      draft: { id: 'post/id', type: 'ARTICLE', updatedAt: '2026-09-16' },
    },
    { ...bundle, post: { id: 'post/id' } },
  ];
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(responses.shift()),
  );
  const input = {
    postId: 'post/id',
    channelId: 'channel/id',
    accessMode: 'FREE' as const,
    editorDocument: [
      { type: 'image', props: { fileId: 'file', url: 'https://example.test/image' } },
    ],
    categories: ['category'],
    tags: ['tag'],
    relatedAssets: ['BTC'],
  };
  const saved = await saveComposeDraft(input);
  assert.equal(saved.post.type, 'ARTICLE');
  await publishComposeDraft('post/id', 'channel/id');
  const first = fetch.mock.calls[0].arguments as unknown as [string, RequestInit];
  const second = fetch.mock.calls[1].arguments as unknown as [string, RequestInit];
  assert.equal(first[0], '/api/posts/draft');
  assert.equal(first[1].body, JSON.stringify(input));
  assert.equal(first[1].credentials, 'include');
  assert.equal(first[1].cache, 'no-store');
  assert.equal(second[0], '/api/posts/post%2Fid?channelId=channel%2Fid');
  assert.equal(second[1].method, 'POST');
});

it('lists only writable channels and retains pagination', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ items: [{ id: 'channel', name: 'Name' }], cursor: 'next' }),
  );
  const page = await listComposeChannels('after/+');
  const args = fetch.mock.calls[0].arguments as unknown as [string, RequestInit];
  const query = new URL(args[0], 'https://example.test').searchParams;
  assert.equal(query.get('onlyWritable'), 'true');
  assert.equal(query.get('cursor'), 'after/+');
  assert.equal(page.cursor, 'next');
});

it('rejects foreign draft identities and late responses after cancellation', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...bundle,
      post: { id: 'other', type: 'NOTE' },
      draft: { id: 'other', type: 'NOTE', updatedAt: 'today' },
    }),
  );
  await assert.rejects(
    saveComposeDraft({ postId: 'draft', editorDocument: [] }),
    TypeError,
  );
  const controller = new AbortController();
  fetch.mock.mockImplementation(async () => {
    controller.abort();
    return Response.json({
      ...bundle,
      post: { id: 'draft', type: 'NOTE' },
      draft: { id: 'draft', type: 'NOTE', updatedAt: 'today' },
    });
  });
  await assert.rejects(saveComposeDraft({ editorDocument: [] }, controller.signal), {
    name: 'AbortError',
  });
});

it('exposes status for authentication recovery and preserves useful server errors', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({}, { status: 401 }),
  );
  await assert.rejects(
    saveComposeDraft({ editorDocument: [] }),
    (error: unknown) => error instanceof ComposeRequestError && error.status === 401,
  );
  fetch.mock.mockImplementation(async () =>
    Response.json({ error: { message: 'No channel permission' } }, { status: 403 }),
  );
  await assert.rejects(publishComposeDraft('draft', 'channel'), /No channel permission/);
});

it('localizes private quote restrictions returned by ordinary save and legacy publication', async (t) => {
  const codes = [
    'quote-compose-private-channel-required',
    'quote-compose-private-channel-unwritable',
  ];
  let currentCode = codes[0];
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: currentCode } }, { status: 403 }),
  );
  for (const code of codes) {
    currentCode = code;
    for (const action of [
      () => saveComposeDraft({ editorDocument: [] }),
      () => publishComposeDraft('draft', 'channel'),
    ]) {
      await assert.rejects(
        action,
        (error: unknown) =>
          error instanceof ComposeRequestError &&
          error.status === 403 &&
          error.message.length > 0 &&
          error.message !== code,
      );
    }
  }
});

it('rejects a missing or invalid classification instead of replacing the displayed type', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...bundle,
      post: { id: 'draft' },
      draft: { id: 'draft', updatedAt: 'today' },
    }),
  );
  await assert.rejects(saveComposeDraft({ editorDocument: [] }), TypeError);
  fetch.mock.mockImplementation(async () =>
    Response.json({
      ...bundle,
      post: { id: 'draft', type: 'WRONG' },
      draft: { id: 'draft', updatedAt: 'today' },
    }),
  );
  await assert.rejects(saveComposeDraft({ editorDocument: [] }), TypeError);
});

it('loads private edit-data without requiring a type absent from the existing endpoint', async (t) => {
  const result = {
    ...bundle,
    post: {
      id: 'published',
      authorId: 'author',
      document: { structure: { version: 1, blocks: [] } },
    },
  };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(result));
  const data = await getPostEditData('published');
  assert.equal(data.post?.authorId, 'author');
  assert.equal(data.post?.type, undefined);
  const [url, init] = fetch.mock.calls[0].arguments as unknown as [string, RequestInit];
  assert.equal(url, '/api/posts/published/edit-data');
  assert.equal(init.method, 'GET');
  assert.equal(init.credentials, 'include');
  assert.equal(init.cache, 'no-store');
  fetch.mock.mockImplementation(async () => Response.json({ ...bundle, post: null }));
  await assert.rejects(
    getPostEditData('published'),
    (error: unknown) => error instanceof ComposeRequestError && error.status === 404,
  );
  fetch.mock.mockImplementation(async () =>
    Response.json({ ...bundle, post: { ...result.post, document: null } }),
  );
  await assert.rejects(getPostEditData('published'), TypeError);
});

it('updates only published content via PUT, leaving channel, taxonomy and payment settings unchanged', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...bundle,
      post: { id: 'published', type: 'ARTICLE' },
      draft: { id: 'published', updatedAt: 'today' },
    }),
  );
  const editorDocument = [
    {
      type: 'paywall',
      props: { key: 'paid', optionsJson: '[{"id":"option"}]' },
      children: [{ type: 'image', props: { fileId: 'original-file' } }],
    },
  ];
  await updatePostContent({
    postId: 'published',
    title: 'old title',
    editorDocument,
    accessMode: 'FREE',
    channelId: 'different',
    categories: [],
    tags: [],
  });
  const [url, init] = fetch.mock.calls[0].arguments as unknown as [string, RequestInit];
  assert.equal(url, '/api/posts/published');
  assert.equal(init.method, 'PUT');
  assert.deepEqual(JSON.parse(init.body as string), { title: '', editorDocument });
  assert.equal(init.credentials, 'include');
  const aborted = new AbortController();
  fetch.mock.mockImplementation(async () => {
    aborted.abort();
    return Response.json({
      ...bundle,
      post: { id: 'published', type: 'NOTE' },
      draft: { id: 'published', updatedAt: 'today' },
    });
  });
  await assert.rejects(
    updatePostContent({ postId: 'published', editorDocument }, aborted.signal),
    { name: 'AbortError' },
  );
  fetch.mock.mockImplementation(async () =>
    Response.json({
      ...bundle,
      post: { id: 'wrong', type: 'NOTE' },
      draft: { id: 'wrong', updatedAt: 'today' },
    }),
  );
  await assert.rejects(
    updatePostContent({ postId: 'published', editorDocument }),
    TypeError,
  );
});
