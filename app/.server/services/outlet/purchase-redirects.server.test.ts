import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { redirect } from 'react-router';
import ts from 'typescript';

function fixture(viewerId: string | null) {
  const modules: Record<string, unknown> = {
    'react-router': { redirect },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({ getUser: async () => viewerId && { id: viewerId } }),
    },
    '~/.server/services/paid-services/service-api.server': {
      SERVICE_PRIVATE_HEADERS: { 'Cache-Control': 'private, no-store' },
    },
    '~/.server/services/users/user-profile-route.service': {
      loadUserProfile: async () => ({ id: 'owner' }),
    },
  };
  const compiled = ts.transpileModule(
    readFileSync(new URL('./purchase-redirects.server.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const exports: Record<string, any> = {};
  new Function('require', 'exports', compiled.outputText)((name: string) => {
    assert.ok(name in modules, name);
    return modules[name];
  }, exports);
  return (params: Record<string, string> = {}) =>
    exports.legacyPurchasesRedirect({
      params,
      context: {},
      request: new Request('https://www.boutlet.io/services/orders?cursor=old-cursor'),
    }) as Promise<Response>;
}

test('legacy purchase URLs redirect without forwarding incompatible cursors', async () => {
  const load = fixture('owner');
  for (const [params, location] of [
    [{}, '/outlet/purchases'],
    [{ handle: '@owner' }, '/outlet/purchases'],
    [{ orderId: 'order-1' }, '/outlet/purchases/services/order-1'],
  ] as const) {
    const response = await load(params);
    assert.equal(response.headers.get('Location'), location);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  }
});

test('legacy redirects still enforce authenticated ownership and valid IDs', async () => {
  await assert.rejects(
    () => fixture(null)(),
    (error: unknown) => error instanceof Response && error.status === 401,
  );
  await assert.rejects(
    () => fixture('other')({ handle: '@owner' }),
    (error: unknown) => error instanceof Response && error.status === 403,
  );
  await assert.rejects(
    () => fixture('owner')({ orderId: '../users' }),
    (error: unknown) => error instanceof Response && error.status === 404,
  );
});
