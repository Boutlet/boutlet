import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import { throwIfAborted, TimeoutError, withTimeoutSignal } from './fetch';

function hideProperty(t: TestContext, object: object, key: string) {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  Reflect.deleteProperty(object, key);
  t.after(() => {
    if (descriptor) Object.defineProperty(object, key, descriptor);
  });
}

function legacyAbortSignal(t: TestContext, withoutReason = false) {
  hideProperty(t, AbortSignal, 'any');
  hideProperty(t, AbortSignal, 'timeout');
  hideProperty(t, AbortSignal.prototype, 'throwIfAborted');
  if (withoutReason) hideProperty(t, AbortSignal.prototype, 'reason');
}

test('manual deadline works without modern AbortSignal methods and detaches the caller', (t) => {
  legacyAbortSignal(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const caller = new AbortController();
  const remove = t.mock.method(caller.signal, 'removeEventListener');
  const deadline = withTimeoutSignal(100, caller.signal);
  t.mock.timers.tick(99);
  assert.equal(deadline.signal!.aborted, false);
  assert.equal(deadline.timedOut, false);
  t.mock.timers.tick(1);
  assert.equal(deadline.signal!.aborted, true);
  assert.equal(deadline.timedOut, true);
  assert.ok(deadline.signal!.reason instanceof TimeoutError);
  assert.equal(remove.mock.callCount(), 1);
});

test('timeout classification remains available on WebViews without AbortSignal.reason', (t) => {
  legacyAbortSignal(t, true);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const deadline = withTimeoutSignal(100);
  t.mock.timers.tick(100);
  assert.equal(deadline.signal!.aborted, true);
  assert.equal(deadline.signal!.reason, undefined);
  assert.equal(deadline.timedOut, true);
});

test('caller abort forwards the exact reason and cancels its pending deadline', (t) => {
  legacyAbortSignal(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const caller = new AbortController();
  const remove = t.mock.method(caller.signal, 'removeEventListener');
  const reason = new Error('Login dialog closed');
  const deadline = withTimeoutSignal(100, caller.signal);
  caller.abort(reason);
  assert.equal(deadline.signal!.aborted, true);
  assert.equal(deadline.signal!.reason, reason);
  assert.equal(remove.mock.callCount(), 1);
  t.mock.timers.tick(100);
  assert.equal(deadline.timedOut, false);
  assert.equal(deadline.signal!.reason, reason);
});

test('already aborted callers cannot become a later timeout', (t) => {
  legacyAbortSignal(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const caller = new AbortController();
  const reason = new Error('Obsolete request');
  caller.abort(reason);
  const deadline = withTimeoutSignal(100, caller.signal);
  assert.equal(deadline.signal!.aborted, true);
  assert.equal(deadline.signal!.reason, reason);
  t.mock.timers.tick(100);
  assert.equal(deadline.timedOut, false);
});

test('cancel is idempotent and removes both the timer and caller subscription', (t) => {
  legacyAbortSignal(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const caller = new AbortController();
  const remove = t.mock.method(caller.signal, 'removeEventListener');
  const deadline = withTimeoutSignal(100, caller.signal);
  deadline.cancel();
  const removed = remove.mock.callCount();
  deadline.cancel();
  assert.equal(removed, 1);
  assert.ok(remove.mock.callCount() >= removed);
  caller.abort();
  t.mock.timers.tick(100);
  assert.equal(deadline.signal!.aborted, false);
  assert.equal(deadline.timedOut, false);
});

test('throwIfAborted works without the instance method and preserves even null reasons', (t) => {
  legacyAbortSignal(t);
  assert.doesNotThrow(() => throwIfAborted());
  assert.doesNotThrow(() => throwIfAborted(new AbortController().signal));
  for (const reason of [new Error('Cancelled'), null]) {
    const caller = new AbortController();
    caller.abort(reason);
    assert.throws(
      () => throwIfAborted(caller.signal),
      (error) => error === reason,
    );
  }
});

test('old signals without a reason retain AbortError cancellation semantics', (t) => {
  legacyAbortSignal(t, true);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const caller = new AbortController();
  const deadline = withTimeoutSignal(100, caller.signal);
  caller.abort();
  assert.throws(
    () => throwIfAborted(caller.signal),
    (error: unknown) => error instanceof Error && error.name === 'AbortError',
  );
  assert.throws(
    () => throwIfAborted(deadline.signal),
    (error: unknown) => error instanceof Error && error.name === 'AbortError',
  );
  t.mock.timers.tick(100);
  assert.equal(deadline.timedOut, false);
});
