import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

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
const createdAt = new Date('2026-10-05T01:00:00.000Z');
const account = {
  id: 'account',
  caip: 'eip155:1',
  address: '0x' + '1'.repeat(40),
  kind: 'EOA',
  isPrimary: true,
  label: null,
  walletProvider: 'metamask',
  verifiedAt: null,
  createdAt,
  updatedAt: createdAt,
};
function fixture(viewer: string | null = 'owner', query = '') {
  let profileReads = 0;
  const accountReads: Array<Record<string, unknown>> = [];
  const profiles = load('../../services/users/user-profile-route.service.ts', {
    './user.service': {
      findUserPostsDataByHandle: async (handle: string) => {
        profileReads++;
        return handle === 'missing' ? null : { id: 'owner', handle };
      },
    },
  });
  const loaders = load('./user-accounts.controller.ts', {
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
      serializeListValue: (value: unknown) => JSON.parse(JSON.stringify(value)),
    },
    '~/.server/services/users/user-profile-route.service': profiles,
    '~/.server/services/users/user-accounts-list.service': {
      searchUserAccountsList: async (args: Record<string, unknown>) => {
        accountReads.push(args);
        return { items: [account], cursor: 'next-page' };
      },
    },
  });
  const args = {
    request: new Request('https://boutlet.test/@owner/accounts' + query),
    params: { handle: '@owner' },
    context: {},
  };
  return { loaders, profiles, args, accountReads, profileReads: () => profileReads };
}
describe('owner-only linked wallet SSR', () => {
  it('hydrates wallet providers and the first active account page with private no-store headers and API-compatible JSON dates/nulls', async () => {
    const f = fixture();
    const result = await f.loaders.userAccountsLoader(f.args);
    assert.equal(result.data.viewerId, 'owner');
    assert.equal(result.data.kind, null);
    assert.deepEqual(result.data.accounts, {
      cursor: 'next-page',
      items: [
        {
          ...account,
          createdAt: createdAt.toISOString(),
          updatedAt: createdAt.toISOString(),
        },
      ],
    });
    assert.deepEqual(f.accountReads, [{ userId: 'owner', limit: 40 }]);
    assert.equal(result.init.headers['Cache-Control'], 'private, no-store');
    assert.equal(result.init.headers.Vary, 'Cookie');
  });

  it('filters both wallet kinds and never lets URL user IDs, cursors or sorting replace client pagination defaults', async () => {
    for (const kind of ['EOA', 'SMART_ACCOUNT', 'unknown', '']) {
      const f = fixture(
        'owner',
        `?kind=${kind}&userId=other&cursor=malformed&limit=100&orderBy=asc&keyword=hidden`,
      );
      const result = await f.loaders.userAccountsLoader(f.args);
      const expectedKind = kind === 'EOA' || kind === 'SMART_ACCOUNT' ? kind : null;
      assert.equal(result.data.kind, expectedKind);
      assert.deepEqual(f.accountReads, [
        { userId: 'owner', limit: 40, ...(expectedKind && { kind: expectedKind }) },
      ]);
    }
  });

  it('shows guests a private login state without reading profiles or addresses and forbids another signed-in viewer', async () => {
    const guest = fixture(null, '?kind=SMART_ACCOUNT');
    const result = await guest.loaders.userAccountsLoader(guest.args);
    assert.deepEqual(result.data, {
      viewerId: null,
      accounts: { items: [], cursor: null },
      kind: 'SMART_ACCOUNT',
    });
    assert.equal(result.init.headers['Cache-Control'], 'private, no-store');
    assert.equal(guest.profileReads(), 0);
    assert.equal(guest.accountReads.length, 0);
    const other = fixture('other');
    await assert.rejects(
      other.loaders.userAccountsLoader(other.args),
      (error: Response) => {
        assert.equal(error.status, 403);
        assert.equal(error.headers.get('Cache-Control'), 'private, no-store');
        return true;
      },
    );
    assert.equal(other.accountReads.length, 0);
  });

  it('preserves missing/invalid profile 404s and does no address query for an aborted request', async () => {
    for (const handle of ['owner', '@invalid/handle', '@missing']) {
      const f = fixture();
      await assert.rejects(
        f.loaders.userAccountsLoader({ ...f.args, params: { handle } }),
        (error: Response) => error.status === 404,
      );
      assert.equal(f.accountReads.length, 0);
    }
    const f = fixture();
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      f.loaders.userAccountsLoader({
        ...f.args,
        request: new Request(f.args.request.url, { signal: controller.signal }),
      }),
      (error: Error) => error.name === 'AbortError',
    );
    assert.equal(f.profileReads(), 0);
    assert.equal(f.accountReads.length, 0);
  });
});
