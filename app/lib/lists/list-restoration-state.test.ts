import assert from 'node:assert/strict';
import test from 'node:test';

import {
  claimListScrollRestoration,
  isListScrollRestoring,
  releaseListScrollRestoration,
  setListScrollRestoring,
  subscribeListScrollRestoration,
} from './list-restoration-state';

test('scroll restoration gates are isolated by root and notify only state changes', () => {
  const first = {} as HTMLElement;
  const second = {} as HTMLElement;
  const owner = {};
  const changes: boolean[] = [];
  const unsubscribe = subscribeListScrollRestoration(first, () => {
    changes.push(isListScrollRestoring(first));
  });

  assert.equal(isListScrollRestoring(first), false);
  claimListScrollRestoration(first, owner, true);
  setListScrollRestoring(first, owner, true);
  assert.equal(isListScrollRestoring(second), false);
  assert.deepEqual(changes, [true]);
  setListScrollRestoring(first, owner, false);
  releaseListScrollRestoration(first, owner);
  assert.deepEqual(changes, [true, false]);

  unsubscribe();
  claimListScrollRestoration(first, owner, true);
  releaseListScrollRestoration(first, owner);
  assert.deepEqual(changes, [true, false]);
});

test('stale owner updates and cleanup never unblock a newer route restoration', () => {
  const root = {} as HTMLElement;
  const previous = {};
  const current = {};
  const changes: boolean[] = [];
  const unsubscribe = subscribeListScrollRestoration(root, () => {
    changes.push(isListScrollRestoring(root));
  });

  claimListScrollRestoration(root, previous, true);
  claimListScrollRestoration(root, current, true);
  setListScrollRestoring(root, previous, false);
  releaseListScrollRestoration(root, previous);
  assert.equal(isListScrollRestoring(root), true);
  assert.deepEqual(changes, [true], 'handing off two active restores stays gated');
  releaseListScrollRestoration(root, current);
  assert.equal(isListScrollRestoring(root), false);
  assert.deepEqual(changes, [true, false]);
  unsubscribe();
});

test('a new normal route releases an old gate without letting stale work reclaim it', () => {
  const root = {} as HTMLElement;
  const previous = {};
  const current = {};
  claimListScrollRestoration(root, previous, true);
  claimListScrollRestoration(root, current, false);
  setListScrollRestoring(root, previous, true);
  releaseListScrollRestoration(root, previous);
  assert.equal(isListScrollRestoring(root), false);
  releaseListScrollRestoration(root, current);
});
