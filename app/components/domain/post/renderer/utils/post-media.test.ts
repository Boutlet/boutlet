/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { RenderFile } from '../types/post-renderer.types';
import { resolvePostImage, resolvePostMediaLayout, resolvePostVideo } from './post-media';

const file: RenderFile = {
  id: 'image',
  mimeType: 'image/png',
  publicUrl: '/image.png',
  renderCache: null,
  width: 900,
  height: 1200,
  blurhash: 'preview',
};

describe('post media rendering data', () => {
  it('uses top-level dimensions and preview when cache metadata is absent', () => {
    const image = resolvePostImage(file);
    assert.equal(image.width, 900);
    assert.equal(image.height, 1200);
    assert.equal(image.blurhash, 'preview');
    assert.equal(image.fullscreenUrl, '/image.png');
  });

  it('keeps blocked preview metadata while rejecting all old original and variant URLs', () => {
    const image = resolvePostImage({
      ...file,
      nsfwStatus: 'BLOCKED',
      renderCache: {
        original: {
          url: '/stale-original.png',
          width: 800,
          height: 600,
          blurhash: 'cached-preview',
        },
        imageVariants: { small: { url: '/stale-small.png', width: 360 } },
      },
    });
    assert.equal(image.isNsfwBlocked, true);
    assert.deepEqual(image.sources, []);
    assert.equal(image.fullscreenUrl, undefined);
    assert.equal(image.width, 800);
    assert.equal(image.height, 600);
    assert.equal(image.blurhash, 'cached-preview');
  });

  it('recognizes block metadata at either response level, including the reason fallback', () => {
    const signals: Partial<RenderFile>[] = [
      { nsfwStatus: 'BLOCKED' },
      { blockedReason: 'NSFW' },
      { renderCache: { nsfwStatus: 'BLOCKED' } },
      { renderCache: { blockedReason: 'NSFW' } },
    ];
    for (const signal of signals) {
      const image = resolvePostImage({ ...file, ...signal });
      assert.equal(image.isNsfwBlocked, true);
      assert.deepEqual(image.sources, []);
      assert.equal(image.fullscreenUrl, undefined);
    }
  });

  it('keeps nonblocked statuses accessible and exposes pending verdicts for refresh', () => {
    for (const nsfwStatus of ['PENDING', 'ALLOWED', 'REVIEW', 'FAILED', null] as const) {
      const image = resolvePostImage({ ...file, nsfwStatus });
      assert.equal(image.isNsfwBlocked, false);
      assert.equal(image.fullscreenUrl, '/image.png');
      assert.equal(image.nsfwStatus, nsfwStatus ?? undefined);
    }
    assert.equal(
      resolvePostImage({ ...file, renderCache: { nsfwStatus: 'PENDING' } }).nsfwStatus,
      'PENDING',
    );
  });

  it('fits portrait media within a height limit without changing aspect ratio', () => {
    const layout = resolvePostMediaLayout({
      width: 900,
      height: 1200,
      maxHeight: 400,
      fitWithinMaxHeight: true,
    });
    assert.equal(layout.targetWidth, 300);
    assert.equal(layout.cover, false);
    assert.equal(layout.frameStyle.aspectRatio, '900/1200');
  });

  it('ignores invalid dimensions instead of emitting invalid CSS', () => {
    const layout = resolvePostMediaLayout({
      width: NaN,
      height: -1,
      requestedWidth: Infinity,
      maxHeight: -10,
      fitWithinMaxHeight: true,
      fallbackAspectRatio: '16/9',
    });
    assert.equal(layout.targetWidth, 720);
    assert.equal(layout.frameStyle.aspectRatio, '16/9');
  });

  it('reads current video variants and both current and legacy thumbnail fields', () => {
    const video = resolvePostVideo({
      ...file,
      renderCache: {
        videoVariants: { '720p': { url: '/video.mp4', width: 1280, height: 720 } },
        thumbnails: { md: { url: '/poster.png' } },
      },
    });
    assert.equal(video.src, '/video.mp4');
    assert.equal(video.posterUrl, '/poster.png');
    assert.equal(video.width, 1280);
    const legacy = resolvePostVideo({
      ...file,
      renderCache: { thumbnail: { md: { url: '/legacy.png' } } },
    });
    assert.equal(legacy.posterUrl, '/legacy.png');
  });
});
