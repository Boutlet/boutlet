import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getXPostHeightCache,
  XPostHeightCache,
  type XPostHeightIdentity,
} from './x-post-height-cache';

const identity: XPostHeightIdentity = {
  statusId: '20',
  language: 'ko',
  theme: 'dark',
  conversation: 'none',
};

test('reuses natural widget height only at the same render width and context', () => {
  const cache = new XPostHeightCache();
  cache.set(identity, 550, 920);
  assert.equal(cache.get(identity, 550), 920);
  assert.equal(cache.get(identity, 400), undefined);
  for (const changed of [
    { ...identity, statusId: '21' },
    { ...identity, language: 'en' },
    { ...identity, theme: 'light' as const },
    { ...identity, conversation: 'all' as const },
  ])
    assert.equal(cache.get(changed, 550), undefined);
});
test('does not retain zero, transient or non-finite geometry', () => {
  const cache = new XPostHeightCache();
  for (const height of [0, 1, 99, Infinity, NaN, 50_000])
    cache.set(identity, 550, height);
  cache.set(identity, 0, 400);
  assert.equal(cache.get(identity, 550), undefined);
  assert.equal(cache.get(identity, 0), undefined);
});
test('bounds memory with least recently used eviction and expires old geometry', () => {
  let time = 0;
  const cache = new XPostHeightCache(2, 1000, () => time);
  cache.set(identity, 550, 900);
  cache.set(identity, 400, 1100);
  assert.equal(cache.get(identity, 550), 900);
  cache.set(identity, 300, 1300);
  assert.equal(cache.get(identity, 400), undefined);
  time = 1000;
  assert.equal(cache.get(identity, 550), undefined);
  assert.equal(cache.get(identity, 300), undefined);
});
test('height memory belongs to one browser document and is never an SSR singleton', () => {
  const firstBrowser = {} as Window;
  const secondBrowser = {} as Window;
  const first = getXPostHeightCache(firstBrowser);
  first.set(identity, 550, 800);
  assert.equal(getXPostHeightCache(firstBrowser), first);
  assert.equal(getXPostHeightCache(secondBrowser).get(identity, 550), undefined);
});
