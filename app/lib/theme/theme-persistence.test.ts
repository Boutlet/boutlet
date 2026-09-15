import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Theme } from '~/hooks/use-theme';

import { createThemePersistence } from './theme-persistence';

test('initializing the preference does not submit; explicit changes only write the cookie', async () => {
  const calls: Array<{ url: unknown; options?: RequestInit }> = [];
  const save = createThemePersistence('/api/theme', async (url, options) => {
    calls.push({ url, options });
    return new Response(null, { status: 204 });
  });
  assert.equal(calls.length, 0);
  await save(Theme.light);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/api/theme');
  assert.equal(calls[0].options?.method, 'POST');
  assert.equal(calls[0].options?.credentials, 'same-origin');
  assert.deepEqual(JSON.parse(String(calls[0].options?.body)), { theme: 'light' });
});

test('a rapid second selection waits for the earlier cookie response', async () => {
  const calls: string[] = [];
  let finishFirst!: (response: Response) => void;
  const firstResponse = new Promise<Response>((resolve) => {
    finishFirst = resolve;
  });
  const save = createThemePersistence('/api/theme', async (_url, options) => {
    calls.push(JSON.parse(String(options?.body)).theme);
    return calls.length === 1 ? firstResponse : new Response(null, { status: 204 });
  });
  const first = save(Theme.light);
  const second = save(Theme.dark);
  await Promise.resolve();
  assert.deepEqual(calls, ['light']);
  finishFirst(new Response(null, { status: 204 }));
  await Promise.all([first, second]);
  assert.deepEqual(calls, ['light', 'dark']);
});

test('failed saves reject without preventing the next preference from being saved', async () => {
  let calls = 0;
  const save = createThemePersistence(
    '/api/theme',
    async () => new Response(null, { status: ++calls === 1 ? 503 : 204 }),
  );
  await assert.rejects(save(Theme.light), /503/);
  await save(Theme.dark);
  assert.equal(calls, 2);
});
