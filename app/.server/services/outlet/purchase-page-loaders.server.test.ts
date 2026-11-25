import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { data } from 'react-router';
import ts from 'typescript';

function fixture(viewerId: string | null) {
  const calls: string[] = [];
  const modules: Record<string, unknown> = {
    'react-router': { data },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({
        getUser: async () => viewerId && { id: viewerId },
        getLanguage: () => 'ko',
      }),
    },
    '~/.server/services/paid-services/service-api.server': {
      SERVICE_PRIVATE_HEADERS: {
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
      serviceApi: async (_request: Request, path: string) => {
        calls.push(path);
        return Response.json({ id: 'receipt' });
      },
    },
  };
  const compiled = ts.transpileModule(
    readFileSync(new URL('./purchase-page-loaders.server.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const exports: Record<string, any> = {};
  new Function('require', 'exports', compiled.outputText)((name: string) => {
    assert.ok(name in modules, name);
    return modules[name];
  }, exports);
  return {
    calls,
    load: (params: Record<string, string> = {}, detail = false) =>
      exports.purchasePageLoader(
        {
          params,
          context: {},
          request: new Request('https://www.boutlet.io/outlet/purchases'),
        },
        detail,
      ),
  };
}
test('purchase loaders authenticate before fetching private receipts', async () => {
  const f = fixture(null);
  await assert.rejects(
    () => f.load(),
    (error: unknown) => error instanceof Response && error.status === 401,
  );
  assert.deepEqual(f.calls, []);
});
test('detail loader rejects invalid receipt types and paths before forwarding', async () => {
  const f = fixture('owner');
  for (const params of [
    { purchaseKind: 'users', purchaseId: 'user' },
    { purchaseKind: 'services', purchaseId: '../users' },
    {},
  ])
    await assert.rejects(
      () => f.load(params, true),
      (error: unknown) => error instanceof Response && error.status === 404,
    );
  assert.deepEqual(f.calls, []);
});
test('list and both receipt types use the private unified endpoint', async () => {
  const f = fixture('owner');
  for (const [params, detail] of [
    [{}, false],
    [{ purchaseKind: 'sections', purchaseId: 'same' }, true],
    [{ purchaseKind: 'services', purchaseId: 'same' }, true],
  ] as const) {
    const result = await f.load(params, detail);
    assert.equal(result.data.viewerId, 'owner');
    assert.equal(result.data.language, 'ko');
    assert.equal(result.init.headers['Cache-Control'], 'private, no-store');
  }
  assert.deepEqual(f.calls, [
    'outlet/purchases',
    'outlet/purchases/sections/same',
    'outlet/purchases/services/same',
  ]);
});
