import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { data } from 'react-router';
import ts from 'typescript';

import { parseLeaderboardQuery } from '~/lib/leaderboard/queries';

class LeaderboardSeasonNotFoundError extends Error {}
function fixture(viewerId: string | null = 'current-user', failure?: Error) {
  const scope = { viewerId, language: 'ja' };
  const calls: any[] = [];
  const result = { scope, entries: [], myEntry: null, season: null };
  const mocks: Record<string, unknown> = {
    'react-router': { data },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({ session: 'trusted' }),
    },
    '~/.server/services/leaderboard/leaderboard.service': {
      LeaderboardSeasonNotFoundError,
      loadLeaderboardData: async (args: any) => {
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
    '~/lib/leaderboard/queries': { parseLeaderboardQuery },
  };
  const module = { exports: {} as Record<string, any> };
  const source = ts.transpileModule(
    readFileSync(new URL('./leaderboard.controller.ts', import.meta.url), 'utf8'),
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
      module.exports.leaderboardLoader({
        context: {},
        params: {},
        request: new Request(`https://boutlet.test/leaderboard${query}`, { signal }),
      }),
  };
}

test('uses session identity and request locale while normalizing legacy nearby links with private no-store caching', async () => {
  for (const viewer of ['current-user', null]) {
    const f = fixture(viewer);
    const response = await f.load(
      '?season=season-0&view=nearby&userId=someone-else&page=8',
    );
    assert.strictEqual(response.data, f.result);
    assert.deepEqual(f.calls[0].scope, { viewerId: viewer, language: 'ja' });
    assert.deepEqual(f.calls[0].query, { season: 'season-0', view: 'all', page: 1 });
    assert.equal(response.init.headers['Cache-Control'], 'private, no-store');
    assert.match(response.init.headers.Vary, /Cookie/);
    assert.match(response.init.headers.Vary, /Accept-Language/);
  }
});

test('rejects malformed query input before the ranking query starts', async () => {
  for (const query of [
    '?season=private%27',
    '?page=-4',
    '?view=admin',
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
  const f = fixture('current-user', new LeaderboardSeasonNotFoundError());
  await assert.rejects(f.load('?season=draft-season'), (error: unknown) => {
    assert(error instanceof Response);
    assert.equal(error.status, 404);
    assert.equal(error.headers.get('Cache-Control'), 'private, no-store');
    return true;
  });
});

test('propagates service errors instead of presenting a false empty leaderboard', async () => {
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
