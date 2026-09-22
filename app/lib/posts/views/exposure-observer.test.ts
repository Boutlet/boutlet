import assert from 'node:assert/strict';
import { it } from 'node:test';

import { createExposureObserver, isMeaningfullyVisible } from './exposure-observer';

const rect = (top: number, height: number, left = 0, width = 300) => ({
  top,
  bottom: top + height,
  left,
  right: left + width,
  width,
  height,
});
it('excludes overscan and small slivers while counting short and very tall visible cards', () => {
  const root = rect(0, 600, 0, 900);
  assert.equal(isMeaningfullyVisible(rect(700, 300), root), false);
  assert.equal(isMeaningfullyVisible(rect(590, 300), root), false);
  assert.equal(isMeaningfullyVisible(rect(450, 300), root), true);
  assert.equal(isMeaningfullyVisible(rect(-500, 4000), root), true);
  assert.equal(isMeaningfullyVisible(rect(0, 300, 890), root), false);
  assert.equal(isMeaningfullyVisible(rect(0, 0), root), false);
});

it('requires the card to be visible inside both the page and carousel scrollports', () => {
  const root = rect(0, 600, 0, 1200);
  const carousel = rect(100, 300, 200, 600);
  const hiddenUnderSidePanel = rect(100, 300, 830, 300);
  assert.equal(isMeaningfullyVisible(hiddenUnderSidePanel, root), true);
  assert.equal(isMeaningfullyVisible(hiddenUnderSidePanel, root, carousel), false);
  assert.equal(isMeaningfullyVisible(rect(100, 300, 750, 300), root, carousel), false);
  assert.equal(isMeaningfullyVisible(rect(100, 300, 650, 300), root, carousel), true);
  assert.equal(isMeaningfullyVisible(rect(100, 300, 50, 300), root, carousel), true);
  assert.equal(isMeaningfullyVisible(rect(100, 300, 0, 300), root, carousel), false);
  assert.equal(isMeaningfullyVisible(rect(100, 300, 300), root, rect(100, 0)), false);
});

it('does not count a carousel that is almost completely below the page viewport', () => {
  const root = rect(0, 600, 0, 1200);
  const carousel = rect(590, 400, 200, 600);
  // Compare against the scrollports' sizes, not the tiny intersection height.
  assert.equal(isMeaningfullyVisible(rect(590, 300, 250), root, carousel), false);
  assert.equal(isMeaningfullyVisible(rect(590, 300, 250), root, rect(700, 400)), false);
  assert.equal(
    isMeaningfullyVisible(rect(-500, 4000, 250), root, rect(100, 300, 200, 600)),
    true,
  );
});

it('reacts to carousel-only scrolling, observes its size, and removes its listeners', (t) => {
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  const observed = new Set<Element>();
  let disconnected = false;
  const fakeWindow = Object.assign(new EventTarget(), {
    innerWidth: 1200,
    innerHeight: 600,
  });
  const fakeDocument = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const replacements = {
    window: fakeWindow,
    document: fakeDocument,
    IntersectionObserver: undefined,
    ResizeObserver: class {
      observe(element: Element) {
        observed.add(element);
      }
      unobserve(element: Element) {
        observed.delete(element);
      }
      disconnect() {
        disconnected = true;
      }
    },
    requestAnimationFrame: (callback: FrameRequestCallback) => {
      const id = ++nextFrame;
      frames.set(id, callback);
      return id;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
  };
  const restoreGlobals: (() => void)[] = [];
  for (const [key, value] of Object.entries(replacements)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    restoreGlobals.push(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  const flush = () => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(0));
  };
  const element = (box: ReturnType<typeof rect>) => {
    const target = Object.assign(new EventTarget(), {
      box,
      isConnected: true,
      clientTop: 0,
      clientLeft: 0,
      clientWidth: box.width,
      clientHeight: box.height,
      getBoundingClientRect() {
        return this.box;
      },
    });
    return target as unknown as HTMLElement & { box: ReturnType<typeof rect> };
  };
  const root = element(rect(0, 600, 0, 1200));
  const carousel = element(rect(100, 300, 200, 600));
  const visible = element(rect(100, 300, 300, 300));
  const hidden = element(rect(100, 300, 830, 300));
  const exposures: string[] = [];
  const observer = createExposureObserver(root, carousel);
  t.after(() => {
    observer.disconnect();
    restoreGlobals.forEach((restore) => restore());
  });
  observer.observe(visible, () => exposures.push('visible'));
  observer.observe(hidden, () => exposures.push('next'));
  flush();
  assert.deepEqual(exposures, ['visible']);
  assert.equal(observed.has(carousel), true);

  hidden.box = rect(100, 300, 600, 300);
  carousel.dispatchEvent(new Event('scroll'));
  flush();
  assert.deepEqual(exposures, ['visible', 'next']);
  carousel.dispatchEvent(new Event('scroll'));
  flush();
  assert.deepEqual(exposures, ['visible', 'next']);

  observer.disconnect();
  assert.equal(disconnected, true);
  carousel.dispatchEvent(new Event('scroll'));
  assert.equal(frames.size, 0);
});
