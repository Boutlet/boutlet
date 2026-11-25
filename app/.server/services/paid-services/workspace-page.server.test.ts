import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { LoaderFunctionArgs } from 'react-router';

import { workspacePageLoader } from './workspace-page.server';

test('server rendering loads the published document through the workspace boundary, using the same signed session', async (t) => {
  const req = new Request('https://www.boutlet.io/services/workspaces/run', {
    headers: { Cookie: 'user=signed-session; extra=ignored' },
  });
  const args = {
    request: req,
    params: { runId: 'run' },
    context: {
      get: () => ({ getUser: async () => ({ id: 'reader' }), getLanguage: () => 'ko' }),
    },
  } as unknown as LoaderFunctionArgs;
  let status = 'PUBLISHED',
    authorized = true;
  const paths: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const path = new URL(String(input)).pathname;
    paths.push(path);
    assert.equal(new Headers(init?.headers).get('cookie'), 'user=signed-session');
    if (!authorized)
      return Response.json({ error: { code: 'WORKSPACE_NOT_FOUND' } }, { status: 404 });
    if (path.endsWith('/result'))
      return Response.json({
        id: 'result',
        runId: 'run',
        document: { version: 1, blocks: [] },
        markdown: 'Finished',
      });
    return Response.json({ runId: 'run', status, run: { resultId: 'result' } });
  });
  const response = await workspacePageLoader(args);
  assert.equal(response.data.result?.markdown, 'Finished');
  assert.deepEqual(paths, [
    '/api/service-workspaces/run',
    '/api/service-workspaces/run/result',
  ]);
  paths.length = 0;
  status = 'WORKING';
  assert.equal((await workspacePageLoader(args)).data.result, null);
  assert.deepEqual(paths, ['/api/service-workspaces/run']);
  authorized = false;
  await assert.rejects(
    workspacePageLoader(args),
    (e: unknown) => e instanceof Response && e.status === 404,
  );
  assert.equal(paths.filter((path) => path.endsWith('/result')).length, 0);
});
