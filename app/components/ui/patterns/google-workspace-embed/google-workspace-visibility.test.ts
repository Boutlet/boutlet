import assert from 'node:assert/strict';
import test from 'node:test';

import { observeWorkspaceVisibility } from './google-workspace-visibility';

function fixture() {
  let callback: IntersectionObserverCallback;
  let disconnects = 0;
  let margin = '';
  let starts = 0;
  const target = {} as HTMLElement;
  const browser = {
    IntersectionObserver: class {
      constructor(cb: IntersectionObserverCallback, options: IntersectionObserverInit) {
        callback = cb;
        margin = options.rootMargin!;
      }
      observe(element: HTMLElement) {
        assert.equal(element, target);
      }
      disconnect() {
        disconnects++;
      }
    },
  } as unknown as Window;
  const stop = observeWorkspaceVisibility(target, () => starts++, browser);
  return {
    stop,
    enter: (visible = true) =>
      callback(
        [{ isIntersecting: visible }] as IntersectionObserverEntry[],
        {} as IntersectionObserver,
      ),
    get starts() {
      return starts;
    },
    get disconnects() {
      return disconnects;
    },
    get margin() {
      return margin;
    },
  };
}

test('loads one viewer near the viewport and ignores repeated observer entries', () => {
  const f = fixture();
  assert.equal(f.margin, '800px 0px');
  f.enter(false);
  assert.equal(f.starts, 0);
  f.enter();
  f.enter();
  assert.equal(f.starts, 1);
  assert.equal(f.disconnects, 1);
  f.stop();
});

test('a removed offscreen block cannot start from a late observer callback', () => {
  const f = fixture();
  f.stop();
  f.enter();
  assert.equal(f.starts, 0);
});

test('loads immediately when IntersectionObserver is unavailable or lazy loading is disabled', () => {
  for (const lazy of [true, false]) {
    let starts = 0;
    const stop = observeWorkspaceVisibility(
      {} as HTMLElement,
      () => starts++,
      {} as Window,
      lazy,
    );
    assert.equal(starts, 1);
    stop();
  }
});
