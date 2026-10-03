import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getSocialEmbedHeightCache,
  SocialEmbedHeightCache,
  type SocialEmbedHeightIdentity,
} from '../social-embed/social-embed-height-cache';
import { observeSocialEmbedLayout } from '../social-embed/social-embed-layout';

const identity: SocialEmbedHeightIdentity = {
  provider: 'instagram',
  postId: 'fA9uwTtkSN',
  language: 'ko',
  theme: 'dark',
};

test('Instagram geometry never reuses an X height or a different render width/language/theme', () => {
  const cache = new SocialEmbedHeightCache();
  cache.set(identity, 550, 900);
  assert.equal(cache.get(identity, 550), 900);
  assert.equal(cache.get({ ...identity, provider: 'x' }, 550), undefined);
  assert.equal(cache.get({ ...identity, postId: 'different' }, 550), undefined);
  assert.equal(cache.get({ ...identity, language: 'en' }, 550), undefined);
  assert.equal(cache.get({ ...identity, theme: 'light' }, 550), undefined);
  assert.equal(cache.get(identity, 400), undefined);
});

test('Instagram reserves its cached natural height before loading and uses the visible frame after readiness', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const target = {
    scrollHeight: 0,
    getBoundingClientRect: () => ({ width: 550, height: 0 }),
  };
  const viewport = {};
  const frame = {
    tagName: 'IFRAME',
    getBoundingClientRect: () => ({ width: 550, height: 720 }),
  };
  const browser = {
    getComputedStyle() {
      return {
        getPropertyValue: (property: string) => {
          assert.equal(property, '--instagram-preview-height');
          return '480px';
        },
      };
    },
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame() {
      return 1;
    },
    cancelAnimationFrame() {},
  } as unknown as Window;
  const cache = getSocialEmbedHeightCache(browser);
  cache.set(identity, 550, 800);
  const layouts: Array<{
    reservedHeight?: number;
    naturalHeight?: number;
    previewHeight: number;
  }> = [];
  const observer = observeSocialEmbedLayout(
    target as unknown as HTMLElement,
    viewport as HTMLElement,
    identity,
    (layout) => layouts.push(layout),
    browser,
    '--instagram-preview-height',
  );
  assert.deepEqual(layouts.at(-1), {
    naturalHeight: undefined,
    reservedHeight: 800,
    previewHeight: 480,
  });
  target.scrollHeight = 720;
  observer.ready(frame as unknown as HTMLElement);
  assert.deepEqual(layouts.at(-1), {
    naturalHeight: 720,
    reservedHeight: 720,
    previewHeight: 480,
  });
  context.mock.timers.tick(150);
  assert.equal(cache.get(identity, 550), 720);
  observer.dispose();
  assert.equal(getSocialEmbedHeightCache({} as Window).get(identity, 550), undefined);
});
