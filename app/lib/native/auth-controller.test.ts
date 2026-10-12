import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AuthError } from '~/lib/auth/auth.api';
import type { mobileAuthApi } from '~/lib/auth/mobile-auth.api';

import { NativeAuthController } from './auth-controller';

function deferred<T>() {
  let resolve: (value: T) => void;
  let reject: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve: resolve!, reject: reject! };
}
function fixture(api?: Partial<typeof mobileAuthApi>) {
  const sent: any[] = [];
  const calls: { action: string; payload: unknown; signal: AbortSignal }[] = [];
  let completed = 0;
  let revoked = 0;
  let sequence = 0;
  let transport = true;
  const controller = new NativeAuthController({
    api: {
      prepare: async (payload, signal) => {
        calls.push({ action: 'prepare', payload, signal });
        return api?.prepare
          ? api.prepare(payload, signal)
          : { transactionId: 't'.repeat(43), nonce: 'a'.repeat(64) };
      },
      complete: async (payload, signal) => {
        calls.push({ action: 'complete', payload, signal });
        return api?.complete ? api.complete(payload, signal) : { redirect: '/posts/p' };
      },
      revokeAppleSession: async (payload, signal) => {
        calls.push({ action: 'apple-revoked', payload, signal });
        return api?.revokeAppleSession
          ? api.revokeAppleSession(payload, signal)
          : { revoked: false };
      },
    },
    send: (message) => {
      sent.push(message);
      return transport;
    },
    uuid: () => `${++sequence}`,
    origin: () => 'https://www.boutlet.io',
    errorText: (error) =>
      error instanceof AuthError ? error.code : 'AUTH_REQUEST_FAILED',
    onCompleted: () => {
      completed++;
    },
    onSessionRevoked: () => {
      revoked++;
    },
  });
  return {
    controller,
    sent,
    calls,
    get completed() {
      return completed;
    },
    get revoked() {
      return revoked;
    },
    failTransport() {
      transport = false;
    },
  };
}
const prepare = {
  id: 'auth-1',
  action: 'prepare',
  payload: { provider: 'google', challenge: 'a'.repeat(64), returnPath: '/posts/p' },
};
const complete = {
  id: 'auth-2',
  action: 'complete',
  payload: {
    transactionId: 't'.repeat(43),
    verifier: 'b'.repeat(64),
    code: 'c'.repeat(43),
  },
};

test('readiness is restored on activation/sync, with malformed requests rejected before network', async () => {
  const f = fixture();
  await f.controller.receiveRequest(prepare);
  assert.equal(f.calls.length, 0);
  f.controller.activate(true, true);
  f.controller.sync();
  assert.equal(
    f.sent.filter((m) => m.type === 'boutlet:auth:ready' && m.ready).length,
    2,
  );
  await f.controller.receiveRequest({
    ...prepare,
    payload: { ...prepare.payload, returnPath: '//evil.test' },
  });
  assert.equal(f.calls.length, 0);
  await f.controller.receiveRequest(prepare);
  assert.deepEqual(f.calls[0].payload, prepare.payload);
  assert.deepEqual(f.sent.at(-1), {
    type: 'boutlet:auth:response',
    id: prepare.id,
    data: { transactionId: 't'.repeat(43), nonce: 'a'.repeat(64) },
  });
  f.controller.dispose();
});

test('duplicate pending/completed requests execute once and completion remains correlated', async () => {
  const pending = deferred<{ redirect: string }>();
  const f = fixture({ complete: async () => pending.promise });
  f.controller.activate(true, true);
  const first = f.controller.receiveRequest(complete);
  await f.controller.receiveRequest(complete);
  await f.controller.receiveRequest({
    ...complete,
    payload: { ...complete.payload, code: 'd'.repeat(43) },
  });
  assert.equal(f.calls.length, 1);
  pending.resolve({ redirect: '/posts/p' });
  await first;
  assert.equal(f.completed, 1);
  await f.controller.receiveRequest(complete);
  assert.equal(f.calls.length, 1);
  assert.equal(f.completed, 1);
  assert.deepEqual(f.sent.at(-1), {
    type: 'boutlet:auth:response',
    id: complete.id,
    data: { redirect: '/posts/p' },
  });
  f.controller.dispose();
});

test('server failures are localized and completion cannot reset a session on failure', async () => {
  const f = fixture({
    complete: async () => {
      throw new AuthError('AUTH_ACCOUNT_LINK_REQUIRED');
    },
  });
  f.controller.activate(true, true);
  await f.controller.receiveRequest(complete);
  assert.equal(f.completed, 0);
  assert.deepEqual(f.sent.at(-1), {
    type: 'boutlet:auth:response',
    id: complete.id,
    error: 'AUTH_ACCOUNT_LINK_REQUIRED',
  });
  f.controller.dispose();
});

test('document disposal aborts pending completion and ignores a late response after reactivation', async () => {
  const pending = deferred<{ redirect: string }>();
  const f = fixture({ complete: async () => pending.promise });
  f.controller.activate(true, true);
  const request = f.controller.receiveRequest(complete);
  f.controller.dispose();
  assert.equal(f.calls[0].signal.aborted, true);
  f.controller.activate(true, true);
  pending.resolve({ redirect: '/posts/p' });
  await request;
  assert.equal(f.completed, 0);
  assert.equal(
    f.sent.some((m) => m.type === 'boutlet:auth:response'),
    false,
  );
  f.controller.dispose();
});

test('Google starts only on capable apps; exact terminal results release busy state for retries', async () => {
  const f = fixture();
  await assert.rejects(f.controller.startGoogle('/'), /AUTH_REQUEST_FAILED/);
  f.controller.activate(true, false);
  await assert.rejects(f.controller.startGoogle('/'), /AUTH_REQUEST_FAILED/);
  f.controller.activate(true, true);
  for (const status of ['cancelled', 'failed', 'completed']) {
    const pending = f.controller.startGoogle('/posts/p?tab=comments');
    const message = f.sent.at(-1);
    assert.equal(message.type, 'boutlet:auth:start');
    assert.equal(message.provider, 'google');
    assert.equal(f.controller.getSnapshot().busy, true);
    f.controller.receiveResult({ requestId: 'other', status });
    assert.equal(f.controller.getSnapshot().busy, true);
    await assert.rejects(f.controller.startGoogle('/'), /AUTH_REQUEST_FAILED/);
    f.controller.receiveResult({ requestId: message.requestId, status });
    await pending;
    assert.equal(f.controller.getSnapshot().busy, false);
  }
  f.controller.dispose();
});

test('closing the login UI cancels its waiter without cancelling cookie completion', async () => {
  const f = fixture();
  f.controller.activate(true, true);
  const abort = new AbortController();
  const pending = f.controller.startGoogle('/posts/p', abort.signal);
  const message = f.sent.at(-1);
  const rejected = assert.rejects(pending, /abort/i);
  abort.abort();
  await rejected;
  assert.equal(f.controller.getSnapshot().busy, true);
  await f.controller.receiveRequest(complete);
  assert.equal(f.completed, 1);
  f.controller.receiveResult({ requestId: message.requestId, status: 'completed' });
  assert.equal(f.controller.getSnapshot().busy, false);
  f.controller.dispose();
});

test('unavailable native transport and login deadline release the operation without implicit retry', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture();
  f.controller.activate(true, true);
  const pending = f.controller.startGoogle('/');
  const rejected = assert.rejects(pending, /AUTH_REQUEST_TIMEOUT/);
  t.mock.timers.tick(600_000);
  await rejected;
  assert.equal(f.controller.getSnapshot().busy, false);
  assert.equal(f.sent.filter((m) => m.type === 'boutlet:auth:start').length, 1);
  f.failTransport();
  await assert.rejects(f.controller.startGoogle('/'), /AUTH_REQUEST_FAILED/);
  assert.equal(f.controller.getSnapshot().busy, false);
  f.controller.dispose();
});

test('Apple starts only with its capability and shares the correlated busy state with Google', async () => {
  const f = fixture();
  f.controller.activate(true, true, false);
  await assert.rejects(f.controller.startApple('/'), /AUTH_REQUEST_FAILED/);
  f.controller.activate(true, true, true);
  for (const status of ['cancelled', 'failed', 'completed']) {
    const pending = f.controller.startApple('/posts/p');
    const message = f.sent.at(-1);
    assert.equal(message.provider, 'apple');
    await assert.rejects(f.controller.startGoogle('/'), /AUTH_REQUEST_FAILED/);
    f.controller.receiveResult({ requestId: 'other', status });
    assert.equal(f.controller.getSnapshot().busy, true);
    f.controller.receiveResult({ requestId: message.requestId, status });
    await pending;
    assert.equal(f.controller.getSnapshot().busy, false);
  }
  f.controller.dispose();
});

test('Apple revocation is deduplicated and invalidates session UI only on an affirmative response', async () => {
  for (const revoked of [false, true]) {
    const f = fixture({ revokeAppleSession: async () => ({ revoked }) });
    f.controller.activate(true, false, true);
    const request = {
      id: 'revoke-1',
      action: 'apple-revoked',
      payload: { identifier: '000123.abcdef.456' },
    };
    await f.controller.receiveRequest(request);
    await f.controller.receiveRequest(request);
    assert.equal(f.calls.length, 1);
    assert.equal(f.revoked, revoked ? 1 : 0);
    assert.equal(f.completed, 0);
    assert.deepEqual(f.sent.at(-1), {
      type: 'boutlet:auth:response',
      id: request.id,
      data: { revoked },
    });
    f.controller.dispose();
  }
});

test('failed Apple revocation does not reset the current session', async () => {
  const f = fixture({
    revokeAppleSession: async () => {
      throw new AuthError('AUTH_REQUEST_FAILED');
    },
  });
  f.controller.activate(true, false, true);
  await f.controller.receiveRequest({
    id: 'revoke-1',
    action: 'apple-revoked',
    payload: { identifier: '000123.abcdef.456' },
  });
  assert.equal(f.revoked, 0);
  assert.equal(f.completed, 0);
  assert.equal(f.sent.at(-1).error, 'AUTH_REQUEST_FAILED');
  f.controller.dispose();
});
