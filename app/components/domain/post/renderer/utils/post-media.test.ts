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
