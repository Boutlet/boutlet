import assert from 'node:assert/strict';
import test from 'node:test';

import {
  saveNativeShellPreference,
  waitForNativePreference,
} from './native-shell-settings';

test('native settings reuse the cookie-only API and resolve only after a successful verified save', async () => {
  const signal = new AbortController().signal;
  let finish!: (value: Response) => void;
  let done = false;
  const request: typeof fetch = async (url, options) => {
    assert.equal(url, '/api/language');
    assert.equal(options?.credentials, 'same-origin');
    assert.equal(options?.method, 'POST');
    assert.equal(options?.signal, signal);
    assert.equal(String(options?.body), 'language=ja');
    return new Promise<Response>((resolve) => {
      finish = resolve;
    });
  };
  const pending = saveNativeShellPreference('language', 'ja', signal, request).then(
    () => {
      done = true;
    },
  );
  await Promise.resolve();
  assert.equal(done, false);
  finish(Response.json({ language: 'ja' }));
  await pending;
  assert.equal(done, true);
});

test('failed, malformed and rejected preference saves cannot produce a success acknowledgement', async () => {
  const signal = new AbortController().signal;
  for (const response of [
    new Response('Unavailable', { status: 503 }),
    Response.json({ currency: 'JPY' }),
    Response.json({ currency: 'KRW', error: 'failed' }, { status: 400 }),
    new Response('not json'),
  ]) {
    await assert.rejects(
      saveNativeShellPreference('currency', 'USD', signal, async () => response),
    );
  }
  await assert.rejects(
    saveNativeShellPreference('language', 'zh', signal, async () => {
      throw new Error('should not request unsupported language');
    }),
    /INVALID_PREFERENCE/,
  );
  await assert.rejects(
    saveNativeShellPreference('currency', 'EUR', signal, async () => {
      throw new Error('should not request unsupported currency');
    }),
    /INVALID_PREFERENCE/,
  );
  await assert.rejects(
    saveNativeShellPreference('language', 'en', signal, async () => {
      throw new TypeError('Failed to fetch');
    }),
    /Failed to fetch/,
  );
});

test('cancelling an unresolved or queued save releases the native settings request', async () => {
  const controller = new AbortController();
  const pending = waitForNativePreference(new Promise<void>(() => {}), controller.signal);
  controller.abort();
  await assert.rejects(pending, /PREFERENCE_CANCELLED/);
  await assert.rejects(
    waitForNativePreference(Promise.resolve(), controller.signal),
    /PREFERENCE_CANCELLED/,
  );
});
