import assert from 'node:assert/strict';
import test from 'node:test';

import {
  initialMobileBarScrollState,
  type MobileBarScrollState,
  nextMobileBarScrollState,
} from './mobile-bar-scroll';

const geometry = { scrollHeight: 3000, clientHeight: 600 };
const initial = (scrollTop = 0) =>
  initialMobileBarScrollState({ ...geometry, scrollTop });
const scroll = (state: MobileBarScrollState, scrollTop: number, userScroll = true) =>
  nextMobileBarScrollState(state, { ...geometry, scrollTop }, { userScroll });

test('starts shown even at a restored position and ignores programmatic jumps', () => {
  let state = initial(1000);
  assert.equal(state.visible, true);
  state = scroll(state, 1500, false);
  assert.equal(state.visible, true);
  assert.equal(state.scrollTop, 1500);
  state = scroll(state, 1515);
  assert.equal(state.visible, true);
  assert.equal(scroll(state, 1516).visible, false);
});

test('accumulates slow fractional movement and toggles at 16px in either direction', () => {
  let state = initial(500);
  for (const top of [501, 501, 507.5, 515.9]) state = scroll(state, top);
  assert.equal(state.visible, true);
  state = scroll(state, 516);
  assert.equal(state.visible, false);
  for (const top of [515.5, 510, 501]) state = scroll(state, top);
  assert.equal(state.visible, false);
  assert.equal(scroll(state, 500).visible, true);
});

test('alternating jitter resets each direction without hiding or revealing', () => {
  let state = initial(500);
  for (const top of [514, 501, 514, 501, 515, 500]) state = scroll(state, top);
  assert.equal(state.visible, true);
  state = scroll(state, 516);
  for (const top of [503, 515, 502, 515]) state = scroll(state, top);
  assert.equal(state.visible, false);
  assert.equal(scroll(state, 499).visible, true);
});

test('clamps Safari bounce so bottom overscroll cannot create a false upward reveal', () => {
  let state = scroll(initial(2380), 2400);
  assert.equal(state.visible, false);
  state = scroll(state, 2450);
  assert.equal(state.scrollTop, 2400);
  state = scroll(state, 2400);
  assert.equal(state.visible, false);
  state = scroll(state, 2385);
  assert.equal(state.visible, false);
  assert.equal(scroll(state, 2384).visible, true);
  state = scroll(state, -70);
  assert.equal(state.scrollTop, 0);
  assert.equal(state.visible, true);
  assert.equal(scroll(state, 0).visible, true);
});

test('resize or content-height changes rebase without manufacturing direction', () => {
  const hidden = scroll(initial(1000), 1016);
  let state = nextMobileBarScrollState(
    hidden,
    { scrollTop: 800, scrollHeight: 1400, clientHeight: 600 },
    { userScroll: true },
  );
  assert.equal(state.visible, false);
  assert.equal(state.distance, 0);
  state = nextMobileBarScrollState(
    state,
    { scrollTop: 799, scrollHeight: 1400, clientHeight: 600 },
    { userScroll: true },
  );
  assert.equal(state.visible, false);
  state = nextMobileBarScrollState(
    state,
    { scrollTop: 784, scrollHeight: 1400, clientHeight: 600 },
    { userScroll: true },
  );
  assert.equal(state.visible, true);
  state = nextMobileBarScrollState(
    state,
    { scrollTop: 900, scrollHeight: 1800, clientHeight: 700 },
    { userScroll: true },
  );
  assert.equal(state.visible, true);
  assert.equal(state.distance, 0);
});

test('explicit layout measurement rebases even when dimensions are unchanged', () => {
  const hidden = scroll(initial(300), 316);
  const state = nextMobileBarScrollState(
    hidden,
    { ...geometry, scrollTop: 250 },
    { userScroll: true, geometryChanged: true },
  );
  assert.equal(state.visible, false);
  assert.equal(state.distance, 0);
  assert.equal(scroll(state, 234).visible, true);
});

test('route reset clears hidden state and starts from the restored scroll position', () => {
  const hidden = scroll(initial(500), 516);
  assert.equal(hidden.visible, false);
  const reset = initialMobileBarScrollState({ ...hidden, scrollTop: 1000 });
  assert.equal(reset.visible, true);
  assert.equal(reset.direction, 0);
  assert.equal(reset.distance, 0);
  assert.equal(scroll(reset, 1015).visible, true);
  assert.equal(scroll(reset, 1016).visible, false);
});
