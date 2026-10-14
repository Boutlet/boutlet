import assert from 'node:assert/strict';
import { it } from 'node:test';

import { ComposeDraftController } from '~/lib/posts/compose/compose-draft-controller';

import {
  createQuoteComposePersistence,
  isQuoteComposeContext,
  QuoteComposeRequestError,
  quoteComposeRouteErrorKey,
} from './quote-compose.api';
const bundle = {
  filesById: {},
  linkPreviewsById: {},
  paywallsByKey: {},
  attachments: [],
};

it('distinguishes unreadable sources, destination permissions, conflicts and temporary outages', () => {
  assert.equal(
    quoteComposeRouteErrorKey(404, 'quote-compose-target-unavailable'),
    'editor.quoteTargetUnavailable',
  );
  assert.equal(
    quoteComposeRouteErrorKey(403, 'quote-compose-channel-unavailable'),
    'editor.quoteChannelUnavailable',
  );
  assert.equal(
    quoteComposeRouteErrorKey(409, 'quote-compose-conflict'),
    'editor.quoteDraftConflict',
  );
  assert.equal(
    quoteComposeRouteErrorKey(503, 'quote-compose-target-unavailable'),
    'editor.quoteComposeUnavailable',
  );
  assert.equal(
    quoteComposeRouteErrorKey(401, undefined),
    'editor.pleaseLogInAndTryAgain_52c3a',
  );
  assert.equal(quoteComposeRouteErrorKey(400, 'anything'), 'editor.quoteActionFailed');
  assert.equal(
    quoteComposeRouteErrorKey(403, 'quote-compose-private-channel-required'),
    'editor.quotePrivateChannelRequired',
  );
  assert.equal(
    quoteComposeRouteErrorKey(403, 'quote-compose-private-channel-unwritable'),
    'editor.quotePrivateChannelUnwritable',
  );
});
function saved(revision: number, postId = 'draft') {
  return {
    ...bundle,
    post: { id: postId, type: 'NOTE' },
    draft: { id: postId, type: 'NOTE', updatedAt: '2026-10-13' },
    slot: { revision, postId },
  };
}
it('scopes autosaves to target, advances server revision and keeps profile destination explicit', async (t) => {
  const bodies: any[] = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    bodies.push(body);
    return Response.json(saved(body.expectedRevision + 1));
  });
  const adapter = createQuoteComposePersistence('source', 5);
  const controller = new ComposeDraftController({
    initialPostId: 'draft',
    initialValue: { editorDocument: [] },
    dependencies: adapter,
  });
  t.after(controller.deactivate);
  controller.update({
    channelId: 'other-public',
    editorDocument: [{ type: 'paragraph', content: 'one' }],
  });
  await controller.flush();
  controller.update({ editorDocument: [{ type: 'paragraph', content: 'two' }] });
  await controller.flush();
  assert.deepEqual(
    bodies.map((x) => [x.quotePostId, x.postId, x.expectedRevision, x.channelId]),
    [
      ['source', 'draft', 5, 'other-public'],
      ['source', 'draft', 6, null],
    ],
  );
  assert.equal(controller.getSnapshot().postId, 'draft');
  assert.equal(Object.hasOwn(bodies[0], 'accessMode'), false);
});
it('retries an uncertain publication with the same command key and preserves draft on server rejection', async (t) => {
  const requests: any[] = [];
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return ++attempts === 1
      ? Response.json({ error: { message: 'quote-compose-conflict' } }, { status: 409 })
      : Response.json({ ...bundle, post: { id: 'draft' } });
  });
  const adapter = createQuoteComposePersistence('source', 2);
  await assert.rejects(adapter.publish('draft', undefined), /draft|초안|下書き/i);
  await adapter.publish('draft', undefined);
  assert.equal(requests[0].idempotencyKey, requests[1].idempotencyKey);
  assert.equal(requests[1].expectedRevision, 2);
});
it('rejects foreign draft identities and nonadvancing revision responses', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(saved(4, 'foreign')),
  );
  const adapter = createQuoteComposePersistence('source', 4);
  await assert.rejects(adapter.save({ postId: 'draft', editorDocument: [] }), TypeError);
  mock.mock.mockImplementation(async () => Response.json(saved(4)));
  await assert.rejects(adapter.save({ postId: 'draft', editorDocument: [] }), TypeError);
});
it('discards only the matching context slot and seeds the next draft with the returned revision', async (t) => {
  const requests: any[] = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(String(init?.body));
    requests.push(body);
    return Response.json(
      String(url).endsWith('/discard')
        ? { slot: { revision: 8, postId: null } }
        : saved(9, 'next'),
    );
  });
  const adapter = createQuoteComposePersistence('source', 7);
  await adapter.remove('draft');
  await adapter.save({ editorDocument: [] });
  assert.equal(requests[0].postId, 'draft');
  assert.equal(requests[0].quotePostId, 'source');
  assert.equal(requests[1].expectedRevision, 8);
  assert.equal(requests[1].postId, undefined);
});

it('isolates drafts and publication keys between different sources', async (t) => {
  const requests: any[] = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const input = JSON.parse(String(init?.body));
    requests.push(input);
    return Response.json({ ...bundle, post: { id: input.postId } });
  });
  await createQuoteComposePersistence('source-a', 1).publish('draft-a');
  await createQuoteComposePersistence('source-b', 1).publish('draft-b');
  assert.deepEqual(
    requests.map((x) => [x.quotePostId, x.postId]),
    [
      ['source-a', 'draft-a'],
      ['source-b', 'draft-b'],
    ],
  );
  assert.notEqual(requests[0].idempotencyKey, requests[1].idempotencyKey);
});
it('validates ordinary and Signal quotes while rejecting foreign or incomplete private context', () => {
  const context = {
    quotePostId: 'source',
    quote: {
      kind: 'POST',
      id: 'source',
      lang: 'KO',
      title: null,
      previewText: 'Quote',
      publishedAt: null,
      author: null,
      thumbnail: null,
    },
    initialChannel: null,
    bundle: { ...bundle, draft: null },
    slot: { revision: 0, postId: null },
  };
  assert.equal(isQuoteComposeContext(context), true);
  assert.equal(
    isQuoteComposeContext({ ...context, quote: { ...context.quote, kind: 'SIGNAL' } }),
    true,
  );
  for (const invalid of [
    { ...context, quote: { ...context.quote, id: 'foreign' } },
    { ...context, slot: { revision: 0, postId: 'unrestored' } },
    {
      ...context,
      bundle: { ...bundle, draft: { id: 'foreign', document: {} } },
      slot: { revision: 1, postId: 'draft' },
    },
    {
      ...context,
      initialChannel: { id: 'channel', slug: 'private', visibility: 'PRIVATE' },
    },
  ])
    assert.equal(isQuoteComposeContext(invalid), false);
});
it('does not save or publish an aborted editor session', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(saved(1)));
  const abort = new AbortController();
  abort.abort();
  const adapter = createQuoteComposePersistence('source', 0);
  await assert.rejects(adapter.save({ editorDocument: [] }, abort.signal), {
    name: 'AbortError',
  });
  await assert.rejects(adapter.publish('draft', undefined, abort.signal), {
    name: 'AbortError',
  });
  assert.equal(fetch.mock.calls.length, 0);
});

it('validates private compose contexts only with the exact locked source channel', () => {
  const context = {
    quotePostId: 'source',
    quote: {
      kind: 'POST',
      id: 'source',
      accessStatus: 'AVAILABLE',
      lang: 'KO',
      title: null,
      previewText: 'Public teaser',
      publishedAt: null,
      author: null,
      thumbnail: null,
    },
    requiredChannelId: 'private',
    initialChannel: { id: 'private', slug: 'private-group', visibility: 'PRIVATE' },
    bundle: { ...bundle, draft: null },
    slot: { revision: 0, postId: null },
  };
  assert.equal(isQuoteComposeContext(context), true);
  for (const invalid of [
    { ...context, requiredChannelId: null },
    { ...context, requiredChannelId: 'other' },
    { ...context, requiredChannelId: 'invalid/id' },
    { ...context, initialChannel: null },
    { ...context, initialChannel: { ...context.initialChannel, visibility: 'PUBLIC' } },
    { ...context, quote: { ...context.quote, accessStatus: 'UNAVAILABLE' } },
    { ...context, quote: { ...context.quote, accessStatus: 'unknown' } },
  ])
    assert.equal(isQuoteComposeContext(invalid), false);
});

it('does not send private quotes to profiles or other channels and preserves the required destination', async (t) => {
  const requests: any[] = [];
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    const input = JSON.parse(String(init?.body));
    requests.push(input);
    return Response.json(
      String(url).endsWith('/publish')
        ? { ...bundle, post: { id: 'draft' } }
        : saved(input.expectedRevision + 1),
    );
  });
  const adapter = createQuoteComposePersistence('source', 0, 'private');
  const isLockedError = (error: unknown) =>
    error instanceof QuoteComposeRequestError &&
    error.code === 'quote-compose-private-channel-required';
  for (const channelId of [undefined, 'other']) {
    await assert.rejects(adapter.save({ channelId, editorDocument: [] }), isLockedError);
    await assert.rejects(adapter.publish('draft', channelId), isLockedError);
  }
  assert.equal(fetch.mock.calls.length, 0);
  await adapter.save({ channelId: 'private', editorDocument: [] });
  await adapter.publish('draft', 'private');
  assert.deepEqual(
    requests.map((x) => x.channelId),
    ['private', 'private'],
  );
});

it('rechecks refreshed visibility constraints without resetting draft revision or publication retry keys', async (t) => {
  const requests: any[] = [];
  let publicationAttempts = 0;
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    const input = JSON.parse(String(init?.body));
    requests.push(input);
    if (String(url).endsWith('/publish')) {
      publicationAttempts++;
      return publicationAttempts === 1
        ? Response.json({ message: 'quote-compose-conflict' }, { status: 409 })
        : Response.json({ ...bundle, post: { id: 'draft' } });
    }
    return Response.json(saved(input.expectedRevision + 1));
  });
  const adapter = createQuoteComposePersistence('source', 4);
  await adapter.save({ channelId: undefined, editorDocument: [] });
  adapter.setRequiredChannelId('private');
  await assert.rejects(adapter.save({ editorDocument: [] }), QuoteComposeRequestError);
  await assert.rejects(adapter.publish('draft', undefined), QuoteComposeRequestError);
  assert.equal(fetch.mock.calls.length, 1);
  await adapter.save({ channelId: 'private', editorDocument: [] });
  await assert.rejects(adapter.publish('draft', 'private'), QuoteComposeRequestError);
  adapter.setRequiredChannelId(null);
  // The uncertain publication keeps its retry identity when the lock is removed.
  await adapter.publish('draft', 'private');
  assert.equal(requests[0].expectedRevision, 4);
  assert.equal(requests[1].expectedRevision, 5);
  assert.equal(requests[2].expectedRevision, 6);
  assert.equal(requests[3].expectedRevision, 6);
  assert.equal(requests[2].idempotencyKey, requests[3].idempotencyKey);
  assert.equal(requests[3].channelId, 'private');
  await adapter.save({ channelId: undefined, editorDocument: [] });
  assert.equal(requests[4].expectedRevision, 6);
  assert.equal(requests[4].channelId, null);
});
