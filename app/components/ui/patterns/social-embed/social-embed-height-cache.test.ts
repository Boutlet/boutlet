import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getSocialEmbedHeightCache,
  SocialEmbedHeightCache,
  type SocialEmbedHeightIdentity,
} from './social-embed-height-cache';

const identity: SocialEmbedHeightIdentity = {
  provider: 'threads',
  postId: 'DaBC_-012xyz',
  language: 'ko',
  theme: 'dark',
  context: 'all',
};

describe('official social widget height memory', () => {
  it('keeps providers separate even when their post identifiers and render context collide', () => {
    const cache = new SocialEmbedHeightCache();
    const x = { ...identity, provider: 'x' };
    cache.set(identity, 550, 1200);
    assert.equal(cache.get(x, 550), undefined);
    cache.set(x, 550, 920);
    assert.equal(cache.get(identity, 550), 1200);
    assert.equal(cache.get(x, 550), 920);
  });

  it('reuses measured geometry only for the matching post, width, theme, language and context', () => {
    const cache = new SocialEmbedHeightCache();
    cache.set(identity, 550, 1100);
    assert.equal(cache.get(identity, 550), 1100);
    assert.equal(cache.get(identity, 400), undefined);
    assert.equal(cache.get(identity, 550.1), undefined);
    for (const changed of [
      { ...identity, postId: 'another-post' },
      { ...identity, language: 'en' },
      { ...identity, theme: 'light' },
      { ...identity, context: 'none' },
      { ...identity, context: undefined },
    ])
      assert.equal(cache.get(changed, 550), undefined);
  });

  it('ignores transient, extreme and non-finite measurements without poisoning an existing height', () => {
    const cache = new SocialEmbedHeightCache();
    cache.set(identity, 550, 900);
    for (const height of [0, 1, 99, -400, Infinity, NaN, 40_001]) {
      cache.set(identity, 550, height);
      assert.equal(cache.get(identity, 550), 900);
    }
    for (const width of [0, -1, Infinity, NaN]) {
      cache.set(identity, width, 1200);
      assert.equal(cache.get(identity, width), undefined);
    }
  });

  it('expires stale geometry even when repeatedly read, while a new measurement renews its lifetime', () => {
    let time = 0;
    const cache = new SocialEmbedHeightCache(10, 1000, () => time);
    cache.set(identity, 550, 900);
    time = 999;
    assert.equal(cache.get(identity, 550), 900);
    time = 1000;
    assert.equal(cache.get(identity, 550), undefined);
    cache.set(identity, 550, 1000);
    time = 1500;
    cache.set(identity, 550, 1200);
    time = 2001;
    assert.equal(cache.get(identity, 550), 1200);
    time = 2500;
    assert.equal(cache.get(identity, 550), undefined);
  });

  it('bounds the combined provider cache and retains recently accessed entries', () => {
    const cache = new SocialEmbedHeightCache(2);
    const x = { ...identity, provider: 'x' };
    const next = { ...identity, postId: 'next-post' };
    cache.set(identity, 550, 1200);
    cache.set(x, 550, 900);
    assert.equal(cache.get(identity, 550), 1200);
    cache.set(next, 550, 1400);
    assert.equal(cache.get(x, 550), undefined);
    assert.equal(cache.get(identity, 550), 1200);
    assert.equal(cache.get(next, 550), 1400);
  });

  it('isolates different browser documents and returns one shared cache per browser', () => {
    const browser = {} as Window;
    const anotherBrowser = {} as Window;
    const cache = getSocialEmbedHeightCache(browser);
    cache.set(identity, 550, 1200);
    assert.equal(getSocialEmbedHeightCache(browser), cache);
    assert.equal(getSocialEmbedHeightCache(anotherBrowser).get(identity, 550), undefined);
  });
});
