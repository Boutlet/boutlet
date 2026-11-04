import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { data } from 'react-router';
import ts from 'typescript';

import { ActivityTargetNotFoundError } from '~/.server/services/activity/activity-focus';
import { parseActivityQuery } from '~/lib/activity/queries';

class ActivitySeasonNotFoundError extends Error {}
function fixture(viewerId: string | null = 'current-user', failure?: Error) {
  const scope = { viewerId, language: 'ja' };
  const calls: any[] = [];
  const result = { scope, entries: [], myEntry: null, season: null };
  const mocks: Record<string, unknown> = {
    'react-router': { data },
    '~/.server/services/activity/activity-focus': { ActivityTargetNotFoundError },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({ session: 'trusted' }),
    },
    '~/.server/services/activity/activity.service': {
      ActivitySeasonNotFoundError,
      loadActivityData: async (args: any) => {
        calls.push(args);
        if (failure) throw failure;
        return result;
      },
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_: unknown, handler: unknown) => handler,
    },
    '~/.server/services/posts/home-posts.dto': {
      PRIVATE_LIST_HEADERS: { 'Cache-Control': 'private, no-store' },
    },
    '~/.server/services/posts/home-posts.service': {
      getHomePostsScope: async (context: unknown) => {
        assert.deepEqual(context, { session: 'trusted' });
        return scope;
      },
    },
    '~/lib/activity/queries': { parseActivityQuery },
  };
  const module = { exports: {} as Record<string, any> };
  const source = ts.transpileModule(
    readFileSync(new URL('./activity.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      assert(Object.hasOwn(mocks, name), name);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return {
    calls,
    result,
    load: (query = '', signal?: AbortSignal) =>
      module.exports.activityLoader({
        context: {},
        params: {},
        request: new Request(`https://boutlet.test/activity${query}`, { signal }),
      }),
  };
}

test('uses trusted session identity and locale with private no-store caching', async () => {
  for (const viewer of ['current-user']) {
    const f = fixture(viewer);
    const response = await f.load(
      '?season=season-0&tab=rewards&userId=someone-else&page=8',
    );
    assert.strictEqual(response.data, f.result);
    assert.deepEqual(f.calls[0].scope, { viewerId: viewer, language: 'ja' });
    assert.deepEqual(f.calls[0].query, {
      season: 'season-0',
      tab: 'rewards',
      status: 'all',
      page: 8,
    });
    assert.equal(response.init.headers['Cache-Control'], 'private, no-store');
    assert.match(response.init.headers.Vary, /Cookie/);
    assert.match(response.init.headers.Vary, /Accept-Language/);
  }
});

test('rejects malformed query input before the ranking query starts', async () => {
  for (const query of [
    '?season=private%27',
    '?page=-4',
    '?tab=admin',
    '?season=a&season=b',
  ]) {
    const f = fixture();
    await assert.rejects(
      f.load(query),
      (error: unknown) => error instanceof Response && error.status === 400,
    );
    assert.equal(f.calls.length, 0);
  }
});

test('does not expose or substitute an unavailable season and keeps error responses private', async () => {
  const f = fixture('current-user', new ActivitySeasonNotFoundError());
  await assert.rejects(f.load('?season=draft-season'), (error: unknown) => {
    assert(error instanceof Response);
    assert.equal(error.status, 404);
    assert.equal(error.headers.get('Cache-Control'), 'private, no-store');
    return true;
  });
});

test('propagates service errors instead of presenting a false empty activity', async () => {
  const failure = new Error('database unavailable');
  const f = fixture('current-user', failure);
  await assert.rejects(f.load(), (error) => error === failure);
});

test('canceled navigation never starts a ranking request', async () => {
  const f = fixture();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(f.load('', controller.signal), { name: 'AbortError' });
  assert.equal(f.calls.length, 0);
});

test('anonymous requests never query activity records', async () => {
  const f = fixture(null);
  await assert.rejects(
    f.load(),
    (error: unknown) => error instanceof Response && error.status === 401,
  );
  assert.equal(f.calls.length, 0);
});

test('unknown and other-user notification targets return the same private 404', async () => {
  const f = fixture('current-user', new ActivityTargetNotFoundError());
  await assert.rejects(
    f.load('?submissionId=other-user-submission'),
    (error: unknown) =>
      error instanceof Response &&
      error.status === 404 &&
      error.headers.get('Cache-Control') === 'private, no-store',
  );
  assert.equal(f.calls[0].scope.viewerId, 'current-user');
  assert.equal(f.calls[0].query.submissionId, 'other-user-submission');
});
