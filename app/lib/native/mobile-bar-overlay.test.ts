import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

function harness({ bridge = true, protocol = 1, fail = false } = {}) {
  const window = new EventTarget() as EventTarget & {
    __boutletNativeBarLayout: { overlayProtocol: unknown };
    ReactNativeWebView: { postMessage: (message: string) => void };
  };
  const messages: { id: string; active: boolean; type: string }[] = [];
  const timers = new Map<number, () => void>();
  const delays: number[] = [];
  let timerId = 0;
  window.__boutletNativeBarLayout = { overlayProtocol: protocol };
  window.ReactNativeWebView = {
    postMessage(message) {
      const parsed = JSON.parse(message);
      messages.push(parsed);
      if (fail && parsed.active) throw new Error('Document closed');
    },
  };
  const exports = {} as typeof import('./mobile-bar-overlay');
  const source = ts.transpileModule(
    readFileSync(new URL('./mobile-bar-overlay.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    window,
    CustomEvent,
    require: (id: string) => {
      if (id === './mobile-navigation') return { hasNativeMobileBarBridge: () => bridge };
      throw new Error(`Unexpected import ${id}`);
    },
    setTimeout: (callback: () => void, delay: number) => {
      timers.set(++timerId, callback);
      delays.push(delay);
      return timerId;
    },
    clearTimeout: (id: number) => timers.delete(id),
  });
  const event = (name: string, id: unknown) =>
    window.dispatchEvent(new CustomEvent(name, { detail: { id } }));
  return {
    api: exports,
    messages,
    timers,
    delays,
    ack: (id: unknown) => event(exports.NATIVE_MOBILE_BAR_OVERLAY_HIDDEN_EVENT, id),
    dismiss: (id: unknown) => event(exports.NATIVE_MOBILE_BAR_OVERLAY_DISMISS_EVENT, id),
    expire: () => {
      for (const callback of [...timers.values()]) callback();
    },
  };
}

test('browser and old native apps preserve their immediate behavior without a lease', () => {
  for (const options of [{ bridge: false }, { protocol: 0 }, { protocol: 2 }]) {
    const app = harness(options);
    assert.equal(app.api.hasNativeMobileBarOverlayProtocol(), false);
    assert.equal(app.api.acquireNativeMobileBarOverlayLease(), null);
    assert.equal(app.api.activeNativeMobileBarOverlayCount(), 0);
    assert.deepEqual(app.messages, []);
    assert.equal(app.timers.size, 0);
  }
});

test('only a matching native ACK resolves hidden, and release is idempotent', async () => {
  const app = harness();
  const counts: number[] = [];
  const unsubscribe = app.api.subscribeNativeMobileBarOverlays(() =>
    counts.push(app.api.activeNativeMobileBarOverlayCount()),
  );
  const lease = app.api.acquireNativeMobileBarOverlayLease()!;
  assert.match(lease.id, /^[A-Za-z0-9:_-]{1,128}$/);
  assert.equal(app.messages[0].type, 'boutlet:mobile-bar-overlay');
  assert.equal(app.messages[0].active, true);
  let resolved = false;
  void lease.hidden.then(() => {
    resolved = true;
  });
  app.ack('different');
  app.ack(null);
  await Promise.resolve();
  assert.equal(resolved, false);
  app.ack(lease.id);
  assert.equal(await lease.hidden, true);
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 1);
  assert.equal(app.timers.size, 0);
  lease.release();
  lease.release();
  assert.deepEqual(counts, [1, 0]);
  assert.deepEqual(
    app.messages.map(({ active }) => active),
    [true, false],
  );
  unsubscribe();
});

test('pending cancellation ignores late ACKs and a new attempt has a unique ID', async () => {
  const app = harness();
  const first = app.api.acquireNativeMobileBarOverlayLease()!;
  first.release();
  app.ack(first.id);
  assert.equal(await first.hidden, false);
  const second = app.api.acquireNativeMobileBarOverlayLease()!;
  assert.notEqual(first.id, second.id);
  let acknowledged = false;
  void second.hidden.then((value) => {
    acknowledged = value;
  });
  app.ack(first.id);
  await Promise.resolve();
  assert.equal(acknowledged, false);
  app.ack(second.id);
  assert.equal(await second.hidden, true);
  second.release();
});

test('the ACK deadline cancels and releases rather than opening after a guessed delay', async () => {
  const app = harness();
  let cancelled = 0;
  const lease = app.api.acquireNativeMobileBarOverlayLease(() => cancelled++)!;
  assert.deepEqual(app.delays, [5000]);
  app.expire();
  app.expire();
  app.ack(lease.id);
  assert.equal(await lease.hidden, false);
  assert.equal(cancelled, 1);
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 0);
  assert.deepEqual(
    app.messages.map(({ active }) => active),
    [true, false],
  );
});

test('native Back cancels waiting immediately but holds an acknowledged lease through closing', async () => {
  const app = harness();
  let cancelled = 0;
  const waiting = app.api.acquireNativeMobileBarOverlayLease(() => cancelled++)!;
  app.dismiss(waiting.id);
  app.dismiss(waiting.id);
  assert.equal(await waiting.hidden, false);
  assert.equal(cancelled, 1);
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 0);
  const open = app.api.acquireNativeMobileBarOverlayLease(() => cancelled++)!;
  app.ack(open.id);
  assert.equal(await open.hidden, true);
  app.dismiss(open.id);
  app.dismiss(open.id);
  assert.equal(cancelled, 2);
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 1);
  open.release();
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 0);
});

test('overlapping leases stay locked until the last independent owner closes', async () => {
  const app = harness();
  const first = app.api.acquireNativeMobileBarOverlayLease()!;
  const second = app.api.acquireNativeMobileBarOverlayLease()!;
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 2);
  app.ack(second.id);
  app.ack(first.id);
  assert.equal(await first.hidden, true);
  assert.equal(await second.hidden, true);
  first.release();
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 1);
  second.release();
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 0);
});

test('a failed bridge post cancels without leaking its timer or scroll lock', async () => {
  const app = harness({ fail: true });
  let cancelled = 0;
  const lease = app.api.acquireNativeMobileBarOverlayLease(() => cancelled++)!;
  assert.equal(await lease.hidden, false);
  assert.equal(cancelled, 1);
  assert.equal(app.api.activeNativeMobileBarOverlayCount(), 0);
  assert.equal(app.timers.size, 0);
});
