/// <reference types="node" />
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { getDocsReadingTop, scrollDocsToAnchor } from './components/docs-scroll';

function mockBrowser(t: TestContext, margin: string, reducedMotion = false) {
  const previousStyle = Object.getOwnPropertyDescriptor(globalThis, 'getComputedStyle');
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'getComputedStyle', {
    configurable: true,
    writable: true,
    value: () => ({ scrollMarginTop: margin }),
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: { matchMedia: () => ({ matches: reducedMotion }) },
  });
  t.after(() => {
    if (previousStyle)
      Object.defineProperty(globalThis, 'getComputedStyle', previousStyle);
    else Reflect.deleteProperty(globalThis, 'getComputedStyle');
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });
}

function geometry({
  rootTop = 0,
  clientTop = 0,
  scrollTop = 0,
  scrollHeight = 3000,
  clientHeight = 600,
  anchorTop = 0,
  headerBottom,
}: {
  rootTop?: number;
  clientTop?: number;
  scrollTop?: number;
  scrollHeight?: number;
  clientHeight?: number;
  anchorTop?: number;
  headerBottom?: number;
}) {
  const calls: ScrollToOptions[] = [];
  const workspace = {
    querySelector: () =>
      headerBottom === undefined
        ? null
        : { getBoundingClientRect: () => ({ bottom: headerBottom }) },
  };
  const root = {
    scrollTop,
    scrollHeight,
    clientHeight,
    clientTop,
    getBoundingClientRect: () => ({ top: rootTop }),
    closest: () => workspace,
    scrollTo: (options: ScrollToOptions) => calls.push({ ...options }),
  } as unknown as HTMLElement;
  const anchor = {
    getBoundingClientRect: () => ({ top: anchorTop }),
    closest: () => workspace,
  } as unknown as HTMLElement;
  return { root, anchor, calls };
}

test('anchor alignment uses the inner root border and document scroll margin', (t) => {
  mockBrowser(t, '112px');
  const { root, anchor, calls } = geometry({
    rootTop: 40,
    clientTop: 2,
    scrollTop: 600,
    anchorTop: 554,
    headerBottom: 96,
  });

  assert.equal(getDocsReadingTop(root, anchor), 154);
  scrollDocsToAnchor(root, anchor, 'smooth');
  assert.deepEqual(calls, [{ top: 1000, behavior: 'smooth' }]);
});

test('a taller mobile header takes precedence over the document margin', (t) => {
  mockBrowser(t, '160px');
  const { root, anchor, calls } = geometry({
    rootTop: 20,
    clientTop: 1,
    scrollTop: 100,
    anchorTop: 721,
    headerBottom: 205,
  });

  assert.equal(getDocsReadingTop(root, anchor), 221);
  scrollDocsToAnchor(root, anchor, 'smooth');
  assert.deepEqual(calls, [{ top: 600, behavior: 'smooth' }]);
});

test('unreachable anchors clamp to root bounds with a safe reading inset when no header exists', (t) => {
  mockBrowser(t, '0px');
  const above = geometry({
    rootTop: 10,
    clientTop: 2,
    scrollTop: 5,
    anchorTop: 10,
  });
  assert.equal(getDocsReadingTop(above.root, above.anchor), 28);
  scrollDocsToAnchor(above.root, above.anchor, 'instant');
  assert.deepEqual(above.calls, [{ top: 0, behavior: 'instant' }]);

  const below = geometry({ scrollTop: 2300, anchorTop: 1000 });
  scrollDocsToAnchor(below.root, below.anchor, 'smooth');
  assert.deepEqual(below.calls, [{ top: 2400, behavior: 'smooth' }]);
});

test('reduced motion converts smooth movement to instant without changing its destination', (t) => {
  mockBrowser(t, '112px', true);
  const { root, anchor, calls } = geometry({
    scrollTop: 500,
    anchorTop: 400,
    headerBottom: 64,
  });

  scrollDocsToAnchor(root, anchor, 'smooth');
  scrollDocsToAnchor(root, anchor, 'instant');
  assert.deepEqual(calls, [
    { top: 788, behavior: 'instant' },
    { top: 788, behavior: 'instant' },
  ]);
});
