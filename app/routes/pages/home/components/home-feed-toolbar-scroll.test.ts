/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  getHomeFeedToolbarMode,
  type HomeFeedToolbarMode,
} from './home-feed-toolbar-scroll';

function scroll(mode: HomeFeedToolbarMode, from: number, to: number, height = 64) {
  return getHomeFeedToolbarMode({
    mode,
    previousScrollTop: from,
    scrollTop: to,
    toolbarTop: 24,
    toolbarHeight: height,
  });
}

it('leaves the original toolbar in flow until it is fully out of view', () => {
  assert.equal(scroll('inline', 0, 80), 'inline');
  assert.equal(scroll('inline', 80, 88), 'hidden');
});

it('does not reveal before scrolling one extra toolbar height', () => {
  assert.equal(scroll('hidden', 151, 120), 'hidden');
  assert.equal(scroll('hidden', 152, 151), 'visible');
});

it('slides out on downward scroll and reveals on upward scroll', () => {
  assert.equal(scroll('hidden', 500, 490), 'visible');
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
  assert.equal(scroll('hidden', 184, 183, 80), 'visible');
});
