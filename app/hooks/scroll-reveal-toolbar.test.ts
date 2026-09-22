/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  getScrollRevealToolbarState,
  type ScrollRevealToolbarMode,
  type ScrollRevealToolbarState,
} from './scroll-reveal-toolbar';

function scroll(mode: ScrollRevealToolbarMode, from: number, to: number, height = 64) {
  return getScrollRevealToolbarState({
    state: { mode, scrollTop: from, upwardScrollDistance: 0 },
    scrollTop: to,
    toolbarTop: 24,
    toolbarHeight: height,
  }).mode;
}

it('leaves the original toolbar in flow until it is fully out of view', () => {
  assert.equal(scroll('inline', 0, 80), 'inline');
  assert.equal(scroll('inline', 80, 88), 'hidden');
});

it('does not reveal before scrolling one extra toolbar height', () => {
  assert.equal(scroll('hidden', 151, 120), 'hidden');
  assert.equal(scroll('hidden', 152, 136), 'visible');
});

it('slides out on downward scroll and reveals on upward scroll', () => {
  assert.equal(scroll('hidden', 500, 484), 'visible');
  assert.equal(scroll('visible', 490, 500), 'hidden');
  assert.equal(scroll('hidden', 500, 600), 'hidden');
});

it('keeps the revealed toolbar steady until its original position reaches the top', () => {
  assert.equal(scroll('visible', 200, 140), 'visible');
  assert.equal(scroll('visible', 140, 80), 'visible');
  assert.equal(scroll('visible', 80, 25), 'visible');
  assert.equal(scroll('visible', 25, 24), 'inline');
  assert.equal(scroll('hidden', 100, 80), 'inline');
});

it('does not reveal just because the page mounts at a restored scroll position', () => {
  assert.equal(scroll('inline', 1000, 1000), 'hidden');
  assert.equal(scroll('visible', 1000, 1000), 'visible');
});

it('uses the measured height for the threshold, including after a resize', () => {
  assert.equal(scroll('hidden', 180, 179, 80), 'hidden');
  assert.equal(scroll('hidden', 184, 168, 80), 'visible');
});

it('ignores upward movement below 16px and reveals at exactly 16px', () => {
  assert.equal(scroll('hidden', 500, 499.5), 'hidden');
  assert.equal(scroll('hidden', 500, 485), 'hidden');
  assert.equal(scroll('hidden', 500, 484.1), 'hidden');
  assert.equal(scroll('hidden', 500, 484), 'visible');
});

function scrollSequence(positions: number[]) {
  let state: ScrollRevealToolbarState = {
    mode: 'hidden',
    scrollTop: 500,
    upwardScrollDistance: 0,
  };
  return positions.map((scrollTop) => {
    state = getScrollRevealToolbarState({
      state,
      scrollTop,
      toolbarTop: 24,
      toolbarHeight: 64,
    });
    return state.mode;
  });
}

it('accumulates consecutive slow upward scroll events, including fractional pixels', () => {
  assert.deepEqual(scrollSequence([499, 499, 494.5, 485, 484]), [
    'hidden',
    'hidden',
    'hidden',
    'hidden',
    'visible',
  ]);
});

it('resets the reveal distance on downward movement instead of accumulating jitter', () => {
  assert.deepEqual(scrollSequence([486, 499, 486, 499, 484, 483]), [
    'hidden',
    'hidden',
    'hidden',
    'hidden',
    'hidden',
    'visible',
  ]);
});

it('requires a new 16px upward movement after hiding an already revealed toolbar', () => {
  assert.deepEqual(scrollSequence([484, 485, 470, 469]), [
    'visible',
    'hidden',
    'hidden',
    'visible',
  ]);
});
