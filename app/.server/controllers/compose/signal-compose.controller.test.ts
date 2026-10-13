import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import * as cookie from 'cookie';
import { data } from 'react-router';
import ts from 'typescript';

import { isSignalComposeContext } from '~/lib/api/compose/signal-compose.api';
const quote = {
  kind: 'MISSION',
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
  boutId: 'bout',
  missionId: 'mission',
  quote,
  reward: { status: 'NONE', bounty: null },
  initialChannel: null,
  bundle,
  slot: { id: null, revision: 0, postId: null },
};
function fixture(viewer: string | null = 'viewer') {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./signal-compose.controller.ts', import.meta.url), 'utf8'),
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
    '~/lib/api/compose/signal-compose.api': { isSignalComposeContext },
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
    run: (query = '?boutId=bout&missionId=mission') =>
      module.exports.signalComposeLoader({
        request: new Request(`https://untrusted.example/compose/signal${query}`, {
          headers: {
            Cookie: 'user=signed-session; language=signed-ko; sensitive=excluded',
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
  assert.equal(args[0].origin, 'http://localhost:3000');
  assert.equal(args[0].pathname, '/api/signals/compose/context');
  assert.equal(args[0].searchParams.get('missionId'), 'mission');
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
  const selected = await f.run('?boutId=bout&missionId=mission&channelSlug=chosen');
  assert.equal(selected.data.channel.id, 'channel');
  assert.equal(f.channelCalls[0][3], true);
  const profile = await f.run('?boutId=bout&missionId=mission&channelSlug=');
  assert.equal(profile.data.channel, null);
  assert.equal(f.channelCalls.length, 1);
});
it('does not read private drafts for guests and rejects mismatched upstream context', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...contextResult, missionId: 'foreign' }),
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
      f.signalComposeApiEndpoint({
        NODE_ENV: 'development',
        BOUTLET_PUBLIC_API_ORIGIN: origin,
      }),
    );
  assert.equal(
    isSignalComposeContext({
      ...contextResult,
      initialChannel: { id: 'private', slug: 'private', visibility: 'PRIVATE' },
    }),
    false,
  );
  assert.equal(
    isSignalComposeContext({ ...contextResult, quote: { ...quote, kind: 'BOUT' } }),
    false,
  );
  assert.equal(
    isSignalComposeContext({ ...contextResult, slot: { revision: -1, postId: null } }),
    false,
  );
});

it('does not restore an upstream context with an absent or impossible reward status', async (t) => {
  const malformed = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...contextResult, reward: undefined }),
  );
  await assert.rejects(
    fixture().run(),
    (error: unknown) => error instanceof Response && error.status === 502,
  );
  malformed.mock.mockImplementation(async () =>
    Response.json({ ...contextResult, reward: { status: 'AVAILABLE', bounty: null } }),
  );
  await assert.rejects(
    fixture().run(),
    (error: unknown) => error instanceof Response && error.status === 502,
  );
});
