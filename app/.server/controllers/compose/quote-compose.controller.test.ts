import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import * as cookie from 'cookie';
import { data } from 'react-router';
import ts from 'typescript';

import { isQuoteComposeContext } from '~/lib/api/compose/quote-compose.api';
const quote = {
  kind: 'POST',
  id: 'parent',
  title: 'Request',
  previewText: 'Summary',
  lang: 'KO',
  publishedAt: null,
  author: null,
  thumbnail: null,
  publicationOrigin: 'PLATFORM_PREPARED',
  authorPresentation: 'NONE',
};
const bundle = {
  draft: null,
  filesById: {},
  linkPreviewsById: {},
  paywallsByKey: {},
  attachments: [],
};
const contextResult = {
  quotePostId: 'parent',
  quote,
  initialChannel: null,
  bundle,
  slot: { id: null, revision: 0, postId: null },
};
function fixture(viewer: string | null = 'viewer', signed = true) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./quote-compose.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const channelCalls: any[] = [];
  const mocks: Record<string, any> = {
    cookie,
    'react-router': { data },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({
        getUser: async () => (viewer ? { id: viewer } : null),
      }),
    },
    '~/.server/services/channels/compose-channel.service': {
      findWritableComposeChannel: async (...args: any[]) => {
        channelCalls.push(args);
        return { id: 'channel', slug: 'chosen', visibility: 'PUBLIC' };
      },
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_: any, handler: any) => handler,
    },
    '~/lib/api/compose/quote-compose.api': { isQuoteComposeContext },
  };
  const module = { exports: {} as any };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, name);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return {
    ...module.exports,
    channelCalls,
    run: (query = '?quotePostId=parent') =>
      module.exports.quoteComposeLoader({
        request: new Request(`https://untrusted.example/compose/quote${query}`, {
          headers: {
            Cookie: signed
              ? 'user=signed-session; language=signed-ko; sensitive=excluded'
              : 'language=signed-ko',
          },
        }),
        context: {},
      }),
  };
}
it('only forwards signed session/language to a fixed trusted endpoint and restores scoped draft', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(contextResult),
  );
  const f = fixture();
  const result = await f.run();
  const args = fetch.mock.calls[0].arguments as [URL, RequestInit];
  assert.equal(args[0].origin, f.quoteComposeApiEndpoint(process.env).origin);
  assert.equal(args[0].pathname, '/api/posts/quote-compose/context');
  assert.equal(args[0].searchParams.get('quotePostId'), 'parent');
  assert.equal(
    new Headers(args[1].headers).get('Cookie'),
    'user=signed-session; language=signed-ko',
  );
  assert.equal(args[1].redirect, 'error');
  assert.equal(result.data.context.slot.revision, 0);
});
it('rechecks chosen channels as public and treats an explicit empty destination as profile', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(contextResult));
  const f = fixture();
  const selected = await f.run('?quotePostId=parent&channelSlug=chosen');
  assert.equal(selected.data.channel.id, 'channel');
  assert.equal(f.channelCalls[0][3], true);
  const profile = await f.run('?quotePostId=parent&channelSlug=');
  assert.equal(profile.data.channel, null);
  assert.equal(f.channelCalls.length, 1);
});
it('does not read private drafts for guests and rejects mismatched upstream context', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...contextResult, quotePostId: 'foreign' }),
  );
  const guest = await fixture(null).run();
  assert.equal(guest.data.viewerId, null);
  assert.equal(fetch.mock.calls.length, 0);
  await assert.rejects(
    fixture().run(),
    (error: unknown) => error instanceof Response && error.status === 502,
  );
});
it('rejects unsafe upstream origins and malformed context shapes', () => {
  const f = fixture();
  for (const origin of [
    'http://external.example',
    'https://user:password@example.test',
    'https://example.test/path',
    'https://example.test/?q=1',
  ])
    assert.throws(() =>
      f.quoteComposeApiEndpoint({
        NODE_ENV: 'development',
        BOUTLET_PUBLIC_API_ORIGIN: origin,
      }),
    );
  assert.equal(
    isQuoteComposeContext({
      ...contextResult,
      initialChannel: { id: 'private', slug: 'private', visibility: 'PRIVATE' },
    }),
    false,
  );
  assert.equal(
    isQuoteComposeContext({ ...contextResult, quote: { ...quote, id: 'foreign' } }),
    false,
  );
  assert.equal(
    isQuoteComposeContext({ ...contextResult, slot: { revision: -1, postId: null } }),
    false,
  );
});

it('does not read upstream for malformed source identifiers or missing signed sessions', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(contextResult),
  );
  for (const query of [
    '?quotePostId=',
    '?quotePostId=bad/id',
    '?quotePostId=' + 'x'.repeat(33),
  ])
    await assert.rejects(
      fixture().run(query),
      (error: unknown) => error instanceof Response && error.status === 400,
    );
  await assert.rejects(
    fixture('viewer', false).run(),
    (error: unknown) => error instanceof Response && error.status === 401,
  );
  assert.equal(fetch.mock.calls.length, 0);
});

it('preserves only safe upstream error codes and does not expose private error details', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { error: { message: 'quote-compose-target-unavailable' } },
      { status: 404 },
    ),
  );
  const f = fixture();
  try {
    await f.run();
    assert.fail('Expected route error');
  } catch (error) {
    assert.ok(error instanceof Response);
    assert.equal(error.status, 404);
    assert.equal(await error.text(), 'quote-compose-target-unavailable');
  }
  for (const status of [403, 503]) {
    fetch.mock.mockImplementation(async () =>
      Response.json({ message: 'private title or internal details' }, { status }),
    );
    try {
      await f.run();
      assert.fail('Expected route error');
    } catch (error) {
      assert.ok(error instanceof Response);
      assert.equal(error.status, status);
      assert.equal(
        await error.text(),
        status === 503 ? 'quote-compose-unavailable' : 'quote-compose-action-failed',
      );
    }
  }
});

it('restores a server-selected profile fallback without requesting the source as a posting destination', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...contextResult,
      destinationFallback: 'SOURCE_CHANNEL_UNWRITABLE',
    }),
  );
  const f = fixture();
  const result = await f.run();
  assert.equal(result.data.channel, null);
  assert.equal(result.data.context.destinationFallback, 'SOURCE_CHANNEL_UNWRITABLE');
  assert.equal(f.channelCalls.length, 0);
});

it('locks private quotes to the trusted original channel without a general channel lookup', async (t) => {
  const initialChannel = { id: 'private', slug: 'private-group', visibility: 'PRIVATE' };
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...contextResult, requiredChannelId: 'private', initialChannel }),
  );
  const f = fixture();
  for (const query of [
    '?quotePostId=parent',
    '?quotePostId=parent&channelSlug=private-group',
  ]) {
    const result = await f.run(query);
    assert.equal(result.data.channel.id, 'private');
  }
  for (const query of [
    '?quotePostId=parent&channelSlug=',
    '?quotePostId=parent&channelSlug=other-public',
    '?quotePostId=parent&channelSlug=other-private',
  ]) {
    try {
      await f.run(query);
      assert.fail('Expected locked private destination error');
    } catch (error) {
      assert.ok(error instanceof Response);
      assert.equal(error.status, 403);
      assert.equal(await error.text(), 'quote-compose-private-channel-required');
    }
  }
  assert.equal(f.channelCalls.length, 0);
});

it('preserves private quote permission failures without exposing upstream details', async () => {
  const f = fixture();
  for (const code of [
    'quote-compose-private-channel-required',
    'quote-compose-private-channel-unwritable',
  ]) {
    const response = await f.quoteComposeFailure(
      Response.json({ error: { message: code, sourceTitle: 'Secret' } }, { status: 403 }),
    );
    assert.equal(response.status, 403);
    assert.equal(await response.text(), code);
  }
});
