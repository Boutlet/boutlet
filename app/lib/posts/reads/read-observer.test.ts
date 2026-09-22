import assert from 'node:assert/strict';
import { it } from 'node:test';

import { isPostBodyVisible, observePostRead } from './read-observer';

const rect = (top: number, height: number, left = 0, width = 300) => ({
  top,
  bottom: top + height,
  left,
  right: left + width,
  width,
  height,
});
function fixture() {
  const document: any = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    focused: true,
    hasFocus() {
      return this.focused;
    },
  });
  const window: any = Object.assign(new EventTarget(), {
    innerWidth: 900,
    innerHeight: 600,
    getComputedStyle: (node: any) => node.style,
  });
  document.defaultView = window;
  const body: any = {
    ownerDocument: document,
    isConnected: true,
    parentElement: null,
    box: rect(10, 200),
    style: {
      display: 'block',
      visibility: 'visible',
      opacity: '1',
      overflowX: 'visible',
      overflowY: 'visible',
    },
    inert: false,
    loading: false,
    getBoundingClientRect() {
      return this.box;
    },
    closest(selector: string) {
      return (selector.startsWith('[inert]') ? this.inert : this.loading) ? this : null;
    },
    contains(hit: unknown) {
      return hit === this;
    },
  };
  document.hit = body;
  document.elementFromPoint = () => document.hit;
  return { body, document, window };
}
it('rejects offscreen bodies, tiny visible portions, hidden trees, occlusion and loading placeholders', () => {
  const { body, document } = fixture();
  assert.equal(isPostBodyVisible(body), true);
  body.box = rect(590, 300);
  assert.equal(isPostBodyVisible(body), false);
  body.box = rect(-500, 4000);
  assert.equal(isPostBodyVisible(body), true);
  document.hit = {};
  assert.equal(isPostBodyVisible(body), false);
  document.hit = body;
  body.inert = true;
  assert.equal(isPostBodyVisible(body), false);
  body.inert = false;
  body.loading = true;
  assert.equal(isPostBodyVisible(body), false);
  body.loading = false;
  body.style.opacity = '0';
  assert.equal(isPostBodyVisible(body), false);
  body.style.opacity = '1';
  body.isConnected = false;
  assert.equal(isPostBodyVisible(body), false);
});
it('clips long comment bodies to the dialog scrollport without counting a tiny viewport intersection', () => {
  const { body } = fixture();
  body.box = rect(-500, 4000);
  const parent: any = {
    parentElement: null,
    clientTop: 0,
    clientLeft: 0,
    clientWidth: 300,
    clientHeight: 300,
    style: {
      display: 'block',
      visibility: 'visible',
      opacity: '1',
      overflowY: 'auto',
      overflowX: 'visible',
    },
    box: rect(100, 300),
    getBoundingClientRect() {
      return this.box;
    },
  };
  body.parentElement = parent;
  assert.equal(isPostBodyVisible(body), true);
  parent.box = rect(590, 300);
  assert.equal(isPostBodyVisible(body), false);
  parent.box = rect(700, 300);
  assert.equal(isPostBodyVisible(body), false);
});
it('requires continuous foreground exposure and cancels pending reads when a dialog unmounts', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const advance = (ms: number) => {
    for (let passed = 0; passed < ms; passed += 250) {
      now += 250;
      t.mock.timers.tick(250);
    }
  };
  const { body, document, window } = fixture();
  let reads = 0;
  const cleanup = observePostRead(body, 2000, () => reads++);
  advance(1500);
  assert.equal(reads, 0);
  document.visibilityState = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  advance(5000);
  assert.equal(reads, 0);
  document.visibilityState = 'visible';
  document.dispatchEvent(new Event('visibilitychange'));
  advance(1000);
  document.focused = false;
  window.dispatchEvent(new Event('blur'));
  advance(3000);
  assert.equal(reads, 0);
  document.focused = true;
  window.dispatchEvent(new Event('focus'));
  advance(1000);
  document.hit = {};
  advance(250); // Covered by a modal.
  document.hit = body;
  advance(250);
  advance(1750);
  assert.equal(reads, 0);
  advance(250);
  assert.equal(reads, 1);
  advance(5000);
  assert.equal(reads, 1);
  cleanup();
  const cancel = observePostRead(body, 2000, () => reads++);
  advance(1000);
  cancel();
  advance(4000);
  assert.equal(reads, 1);
});
