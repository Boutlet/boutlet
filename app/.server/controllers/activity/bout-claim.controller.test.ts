import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { data } from 'react-router';
import ts from 'typescript';

function fixture(viewerId: string | null) {
  let read = 0;
  const mocks: Record<string, unknown> = {
    'react-router': { data },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({
        getUser: async () => {
          read++;
          return viewerId ? { id: viewerId } : null;
        },
      }),
    },
  };
  const module = { exports: {} as typeof import('./bout-claim.controller') };
  const source = ts.transpileModule(
    readFileSync(new URL('./bout-claim.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), name);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return {
    load: (signal?: AbortSignal) =>
      module.exports.boutClaimLoader({
        request: new Request(
          'https://boutlet.test/activity/claim/bout/giwa-sepolia?userId=other',
          { signal },
        ),
        context: {},
        params: {},
      } as never),
    reads: () => read,
  };
}
test('claim document uses trusted session only and private no-store headers', async () => {
  const result = await fixture('viewer-one').load();
  assert.deepEqual(result.data, { viewerId: 'viewer-one' });
  assert.equal(
    result.init?.headers && new Headers(result.init.headers).get('Cache-Control'),
    'private, no-store',
  );
  assert.deepEqual((await fixture(null).load()).data, { viewerId: null });
});
test('aborted claim documents do not look up user or perform claim/chain work', async () => {
  const f = fixture('viewer');
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(f.load(controller.signal));
  assert.equal(f.reads(), 0);
});
