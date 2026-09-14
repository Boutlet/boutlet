import assert from 'node:assert/strict';
import { it } from 'node:test';

import { isMeaningfullyVisible } from './exposure-observer';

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
