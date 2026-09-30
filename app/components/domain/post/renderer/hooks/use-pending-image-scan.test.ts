import assert from 'node:assert/strict';
import { it } from 'node:test';

import { observePendingImageScan } from './use-pending-image-scan';

function fixture() {
  let notify: (entries: Partial<IntersectionObserverEntry>[]) => void;
  let disconnected = false;
  class Observer {
    constructor(callback: typeof notify) {
      notify = callback;
    }
    observe() {}
    disconnect() {
      disconnected = true;
    }
  }
  const document = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    defaultView: { IntersectionObserver: Observer },
  });
  const element = { ownerDocument: document } as unknown as HTMLDivElement;
  return {
    element,
    document,
    intersect(visible: boolean) {
      notify([{ target: element, isIntersecting: visible }]);
    },
    setForeground(visible: boolean) {
      document.visibilityState = visible ? 'visible' : 'hidden';
      document.dispatchEvent(new Event('visibilitychange'));
    },
    disconnected: () => disconnected,
  };
}

it('refreshes only foreground images in the viewport, then every 30 seconds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const view = fixture();
  let refreshes = 0;
  const cleanup = observePendingImageScan(view.element, () => {
    refreshes++;
  });
  t.after(cleanup);
  t.mock.timers.tick(60_000);
  assert.equal(refreshes, 0);
  view.intersect(false);
  view.setForeground(false);
  view.intersect(true);
  assert.equal(refreshes, 0);
  view.setForeground(true);
  assert.equal(refreshes, 1);
  await Promise.resolve();
  t.mock.timers.tick(29_999);
  assert.equal(refreshes, 1);
  t.mock.timers.tick(1);
  assert.equal(refreshes, 2);
  await Promise.resolve();
  view.intersect(false);
  t.mock.timers.tick(60_000);
  assert.equal(refreshes, 2);
  view.intersect(true);
  assert.equal(refreshes, 3);
  await Promise.resolve();
  view.setForeground(false);
  t.mock.timers.tick(60_000);
  assert.equal(refreshes, 3);
});

it('does not overlap slow requests when visibility changes and retries failures', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const view = fixture();
  let reject: (error: Error) => void;
  let refreshes = 0;
  const cleanup = observePendingImageScan(view.element, () => {
    refreshes++;
    if (refreshes === 1) {
      return new Promise<void>((_resolve, rejectPromise) => {
        reject = rejectPromise;
      });
    }
  });
  t.after(cleanup);
  view.intersect(true);
  view.intersect(false);
  view.intersect(true);
  view.setForeground(false);
  view.setForeground(true);
  t.mock.timers.tick(90_000);
  assert.equal(refreshes, 1);
  reject(new Error('Temporary refresh failure'));
  await Promise.resolve();
  t.mock.timers.tick(30_000);
  assert.equal(refreshes, 2);
});

it('cleanup removes listeners and prevents pending work from restarting polling', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const view = fixture();
  const removeListener = t.mock.method(view.document, 'removeEventListener');
  let resolve: () => void;
  let refreshes = 0;
  const cleanup = observePendingImageScan(view.element, () => {
    refreshes++;
    return new Promise<void>((resolvePromise) => {
      resolve = resolvePromise;
    });
  });
  view.intersect(true);
  cleanup();
  assert.equal(view.disconnected(), true);
  assert.equal(removeListener.mock.calls[0].arguments[0], 'visibilitychange');
  resolve();
  await Promise.resolve();
  view.setForeground(false);
  view.setForeground(true);
  view.intersect(true);
  t.mock.timers.tick(90_000);
  assert.equal(refreshes, 1);
});
