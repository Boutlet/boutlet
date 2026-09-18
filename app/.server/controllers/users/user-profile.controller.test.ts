import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { data } from 'react-router';
import ts from 'typescript';

function load(relative: string, mocks: Record<string, unknown>) {
  const source = readFileSync(new URL(relative, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} as Record<string, any> };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}
function fixture(viewer: string | null = 'owner') {
  let reads = 0;
  const profiles = load('../../services/users/user-profile-route.service.ts', {
    './user.service': {
      findUserPostsDataByHandle: async (handle: string) => {
        reads++;
        return handle === 'missing' ? null : { id: 'owner', handle };
      },
    },
  });
  const loaders = load('./user-profile.controller.ts', {
    'react-router': { data },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({
        getUser: async () => (viewer ? { id: viewer } : null),
      }),
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_: unknown, handler: unknown) => handler,
    },
    '~/.server/services/posts/home-posts.dto': {
      PRIVATE_LIST_HEADERS: { 'Cache-Control': 'private, no-store' },
    },
    '~/.server/services/users/user-profile-route.service': profiles,
  });
  const args = {
    request: new Request('https://boutlet.test/@owner/block-users'),
    params: { handle: '@owner' },
    context: {},
  };
  return { profiles, loaders, args, reads: () => reads };
}
it('allows only the owner and returns a private login prompt for guests', async () => {
  const owner = fixture();
  const result = await owner.loaders.userBlockedUsersLoader(owner.args);
  assert.equal(result.data.viewerId, 'owner');
  assert.equal(result.init.headers['Cache-Control'], 'private, no-store');
  const other = fixture('other');
  await assert.rejects(
    other.loaders.userBlockedUsersLoader(other.args),
    (error: Response) => error.status === 403,
  );
  const guest = fixture(null);
  assert.equal(
    (await guest.loaders.userBlockedUsersLoader(guest.args)).data.viewerId,
    null,
  );
  assert.equal(guest.reads(), 0);
});
it('loads the shared profile once per request and never fetches post lists for management', async () => {
  const { loaders, args, reads } = fixture();
  const [parent, child] = await Promise.all([
    loaders.userProfileLoader(args),
    loaders.userBlockedUsersLoader(args),
  ]);
  assert.equal(reads(), 1);
  assert.equal(parent.data.author.id, child.data.viewerId);
  assert.deepEqual(Object.keys(parent.data), ['author']);
  assert.deepEqual(Object.keys(child.data), ['viewerId']);
  await loaders.userProfileLoader({ ...args, request: new Request(args.request.url) });
  assert.equal(reads(), 2);
});
it('preserves handle validation and missing-profile 404s', async () => {
  const { loaders, args } = fixture();
  for (const handle of ['owner', '@invalid/handle', '@missing'])
    await assert.rejects(
      loaders.userProfileLoader({ ...args, params: { handle } }),
      (error: Response) => error.status === 404,
    );
});
