import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { data, redirect } from 'react-router';
import ts from 'typescript';

import { NotFoundException } from '~/.server/lib/exceptions';
import {
  PRIVATE_LIST_HEADERS,
  serializeListValue,
} from '~/.server/services/posts/home-posts.dto';
import * as connections from '~/lib/posts/post-connections';
import { toPostDetailPage } from '~/lib/posts/post-detail';

function fixture({ hidden = false, role = 'BOUT' } = {}) {
  const calls: Array<{ kind: string; args?: any }> = [];
  const scope = { viewerId: 'reader', language: 'ja' };
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./post-connections.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const mocks: Record<string, unknown> = {
    'react-router': { data, redirect },
    '~/.server/lib/exceptions': { NotFoundException },
    '~/.server/lib/request-context': { getRequestContext: (context: unknown) => context },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_info: unknown, loader: unknown) => loader,
    },
    '~/.server/services/posts/home-posts.dto': {
      PRIVATE_LIST_HEADERS,
      serializeListValue,
    },
    '~/.server/services/posts/home-posts.service': {
      getHomePostsScope: async () => scope,
      loadHomePostsPage: async (args: unknown) => {
        calls.push({ kind: 'list', args });
        if (hidden) throw new NotFoundException('Post not found');
        return { items: [], nextCursor: null, fetchedAt: 100, resources: {} };
      },
    },
    '~/.server/services/posts/post-details.service': {
      findPostDetails: async (args: unknown) => {
        calls.push({ kind: 'detail', args });
        return {
          post: {
            id: 'source',
            status: 'PUBLISHED',
            publishedAt: new Date('2026-10-01'),
            deletedAt: null,
            boutContext: { role },
          },
        };
      },
    },
    '~/lib/posts/post-connections': connections,
    '~/lib/posts/post-detail': { toPostDetailPage },
  };
  const module = {
    exports: {} as { postConnectionsLoader: (args: unknown) => Promise<any> },
  };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unexpected import ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return {
    calls,
    load: (signal = new AbortController().signal, type = 'signal') =>
      module.exports.postConnectionsLoader({
        request: new Request(
          `https://test.invalid/posts/source/connections?type=${type}&sort=oldest`,
          { signal },
        ),
        params: { postId: 'source' },
        context: {},
      }),
  };
}

test('loader uses scoped direct list and original source without changing detail navigation', async () => {
  const current = fixture();
  const result = await current.load();
  assert.deepEqual(
    current.calls.map(({ kind }) => kind),
    ['list', 'detail'],
  );
  assert.equal(current.calls[0].args.scope.viewerId, 'reader');
  assert.equal(current.calls[0].args.filters.connectedToPostId, 'source');
  assert.equal(current.calls[0].args.filters.connectedPostType, 'signal');
  assert.equal(current.calls[0].args.filters.orderBy, 'asc');
  assert.equal(current.calls[1].args.userId, 'reader');
  assert.equal(result.data.source.id, 'source');
  assert.equal(result.data.scope.language, 'ja');
  assert.equal(
    new Headers(result.init.headers).get('Cache-Control'),
    'private, no-store',
  );
  assert.equal(new Headers(result.init.headers).get('Vary'), 'Cookie, Accept-Language');
});

test('an inaccessible source is a 404 before loading its detail content', async () => {
  const current = fixture({ hidden: true });
  await assert.rejects(
    current.load(),
    (error: unknown) => error instanceof Response && error.status === 404,
  );
  assert.deepEqual(
    current.calls.map(({ kind }) => kind),
    ['list'],
  );
});

test('unsupported source roles and cancelled navigation do not render a connected list', async () => {
  await assert.rejects(
    fixture({ role: 'SIGNAL' }).load(),
    (error: unknown) => error instanceof Response && error.status === 404,
  );
  const controller = new AbortController();
  controller.abort();
  const current = fixture();
  await assert.rejects(current.load(controller.signal), { name: 'AbortError' });
  assert.deepEqual(current.calls, []);
});

test('Mission source removes an unsupported Mission filter while keeping the chosen sort', async () => {
  await assert.rejects(
    fixture({ role: 'MISSION' }).load(undefined, 'mission'),
    (error: unknown) =>
      error instanceof Response &&
      error.status === 302 &&
      error.headers.get('Location') === '/posts/source/connections?sort=oldest',
  );
});
