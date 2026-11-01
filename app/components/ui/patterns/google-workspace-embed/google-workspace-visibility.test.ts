import assert from 'node:assert/strict';
import test from 'node:test';

import { observeWorkspaceVisibility } from './google-workspace-visibility';

async function flushAdmission() {
  for (let index = 0; index < 8; index++) await Promise.resolve();
}

function fixture(lazy = true) {
  const observers: {
    callback: IntersectionObserverCallback;
    options: IntersectionObserverInit;
  }[] = [];
  let disconnects = 0;
  let starts = 0;
  const scrollRoot = { id: 'root', clientHeight: 600 } as HTMLElement;
  const target = { parentElement: scrollRoot } as HTMLElement;
  const browser = {
    innerHeight: 900,
    innerWidth: 1280,
    IntersectionObserver: class {
      constructor(cb: IntersectionObserverCallback, options: IntersectionObserverInit) {
        observers.push({ callback: cb, options });
      }
      observe(element: HTMLElement) {
        assert.equal(element, target);
      }
      disconnect() {
        disconnects++;
      }
    },
  } as unknown as Window;
  const stop = observeWorkspaceVisibility(
    target,
    () => {
      starts++;
    },
    browser,
    lazy,
  );
  const nearObserver = observers.find(
    ({ options }) => options.rootMargin === '1200px 0px',
  )!;
  const warmObserver = observers.find(
    ({ options }) => options.rootMargin === '1800px 0px',
  )!;
  return {
    stop,
    warm: () =>
      warmObserver.callback(
        [{ target, isIntersecting: true }] as unknown as IntersectionObserverEntry[],
        {} as IntersectionObserver,
      ),
    enter: (visible = true) =>
      nearObserver.callback(
        [{ target, isIntersecting: visible }] as unknown as IntersectionObserverEntry[],
        {} as IntersectionObserver,
      ),
    get starts() {
      return starts;
    },
    get disconnects() {
      return disconnects;
    },
    get margin() {
      return nearObserver.options.rootMargin;
    },
    get root() {
      return nearObserver.options.root;
    },
    scrollRoot,
  };
}

test('the legacy workspace alias uses the shared iframe distance and admits a viewer only once', async () => {
  const f = fixture();
  assert.equal(
    f.margin,
    '1200px 0px',
    'iframe preload uses twice the actual scroll-root height',
  );
  assert.equal(f.root, f.scrollRoot);
  f.warm();
  await flushAdmission();
  assert.equal(f.starts, 0, 'warm proximity alone never starts a viewer');
  f.enter(false);
  await flushAdmission();
  assert.equal(f.starts, 0);
  f.enter();
  await flushAdmission();
  assert.equal(f.starts, 1);
  f.enter();
  f.enter(false);
  f.enter();
  await flushAdmission();
  assert.equal(f.starts, 1);
  f.stop();
  assert.equal(
    f.disconnects,
    3,
    'the shared warm, near and visible observers are cleaned up',
  );
});

test('a removed offscreen block cannot start from a late observer callback', async () => {
  const f = fixture();
  f.stop();
  f.enter();
  await flushAdmission();
  assert.equal(f.starts, 0);
});

test('viewers without IntersectionObserver still enter the common queue without waiting for visibility', async () => {
  for (const lazy of [true, false]) {
    let starts = 0;
    const stop = observeWorkspaceVisibility(
      {} as HTMLElement,
      () => {
        starts++;
      },
      {} as Window,
      lazy,
    );
    assert.equal(starts, 0, 'admission is asynchronous even without an SDK warmup');
    await flushAdmission();
    assert.equal(starts, 1);
    stop();
  }
});

test('the existing eager option enters the queue before an intersection notification', async () => {
  const f = fixture(false);
  assert.equal(f.starts, 0);
  await flushAdmission();
  assert.equal(f.starts, 1);
  f.stop();
});

test('cleanup between a near notification and queue admission suppresses a stale viewer mount', async () => {
  const f = fixture();
  f.enter();
  f.stop();
  await flushAdmission();
  assert.equal(f.starts, 0);
});
