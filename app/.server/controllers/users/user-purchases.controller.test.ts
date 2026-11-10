import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { data } from 'react-router';
import ts from 'typescript';

function fixture(viewerId: string | null) {
  const reads: unknown[] = [];
  const purchasePage = { items: [{ id: 'purchase-1' }], cursor: 'next-page' };
  const modules: Record<string, unknown> = {
    'react-router': { data },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({
        getUser: async () => (viewerId ? { id: viewerId } : null),
      }),
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_: unknown, handler: unknown) => handler,
    },
    '~/.server/services/users/user-profile-route.service': {
      loadUserProfile: async () => ({ id: 'profile-owner' }),
    },
    '~/.server/services/users/paywall-purchases-list.service': {
      searchPaywallPurchasesList: async (args: unknown) => {
        reads.push(args);
        return purchasePage;
      },
    },
  };
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./user-purchases.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const exports: Record<string, unknown> = {};
  new Function('require', 'exports', outputText)(
    (name: string) => modules[name],
    exports,
  );
  const load =
    exports.userPurchasesLoader as typeof import('./user-purchases.controller').userPurchasesLoader;
  const url = new URL(
    'https://www.boutlet.io/@owner/purchases?cursor=page-1&userId=other',
  );
  return {
    reads,
    purchasePage,
    call: () =>
      load({
        context: {} as Parameters<typeof load>[0]['context'],
        params: { handle: '@owner' },
        request: new Request(url),
        url,
        pattern: '/:handle/purchases',
      }),
  };
}

test('purchase history reads the authenticated owner and preserves the page cursor', async () => {
  const fixtureData = fixture('profile-owner');
  const result = await fixtureData.call();
  assert.deepEqual(fixtureData.reads, [{ userId: 'profile-owner', cursor: 'page-1' }]);
  assert.deepEqual(result.data, {
    viewerId: 'profile-owner',
    purchases: fixtureData.purchasePage,
  });
  const headers = new Headers(result.init?.headers);
  assert.equal(headers.get('Cache-Control'), 'private, no-store');
  assert.equal(headers.get('Vary'), 'Cookie');
  assert.equal(headers.get('X-Robots-Tag'), 'noindex, nofollow');
});

test('a signed-out request receives no purchase records', async () => {
  const fixtureData = fixture(null);
  const result = await fixtureData.call();
  assert.deepEqual(fixtureData.reads, []);
  assert.deepEqual(result.data, {
    viewerId: null,
    purchases: { items: [], cursor: null },
  });
  assert.equal(
    new Headers(result.init?.headers).get('Cache-Control'),
    'private, no-store',
  );
});

test('another signed-in account cannot load the profile owner’s receipts', async () => {
  const fixtureData = fixture('another-user');
  await assert.rejects(
    () => fixtureData.call(),
    (error: unknown) =>
      error instanceof Response &&
      error.status === 403 &&
      error.headers.get('Cache-Control') === 'private, no-store',
  );
  assert.deepEqual(fixtureData.reads, []);
});
