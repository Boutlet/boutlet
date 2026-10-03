import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';

import { buildClampPlan, getMeasurementBlocks } from './post-document-clamp';
import {
  getSocialPostPreviewSource,
  summarizeSocialPostPreviews,
  updateSocialPostPreviewSnapshot,
} from './post-social-preview';

const threads: PostBlock = {
  id: 'threads',
  type: 'embed',
  provider: 'threads',
  url: 'https://www.threads.com/@threads/post/DWjTI0cgH5O',
};
const x: PostBlock = {
  id: 'x',
  type: 'embed',
  provider: 'x',
  url: 'https://x.com/jack/status/20',
};

describe('mixed social feed previews', () => {
  it('recognizes Threads post blocks and legacy link cards without depending on metadata', () => {
    assert.deepEqual(getSocialPostPreviewSource(threads), {
      blockId: 'threads',
      provider: 'threads',
      url: threads.url,
      title: undefined,
    });
    assert.deepEqual(
      getSocialPostPreviewSource({
        id: 'legacy',
        type: 'linkPreview',
        status: 'failed',
        url: 'https://threads.net/@Threads/post/DWjTI0cgH5O?xmt=test',
      }),
      { blockId: 'legacy', provider: 'threads', url: threads.url, title: undefined },
    );
    assert.equal(getSocialPostPreviewSource(x)?.provider, 'x');
  });

  it('supports shortcode-only imported documents but never repairs an invalid supplied URL', () => {
    assert.equal(
      getSocialPostPreviewSource({
        id: 'id',
        type: 'embed',
        provider: 'threads',
        shortcode: 'DWjTI0cgH5O',
      })?.url,
      'https://www.threads.com/t/DWjTI0cgH5O',
    );
    for (const url of [
      '',
      'https://www.threads.com/@threads',
      'https://example.com/t/DWjTI0cgH5O',
    ]) {
      assert.equal(
        getSocialPostPreviewSource({
          id: 'invalid',
          type: 'embed',
          provider: 'threads',
          url,
          shortcode: 'DWjTI0cgH5O',
        }),
        null,
      );
    }
  });

  it('excludes mismatched providers, ordinary links and YouTube from variable-height clipping', () => {
    for (const block of [
      { ...threads, provider: 'x' as const },
      { ...x, provider: 'threads' as const },
      {
        id: 'youtube',
        type: 'embed' as const,
        provider: 'youtube' as const,
        url: 'https://youtu.be/dQw4w9WgXc',
      },
      { id: 'link', type: 'linkPreview' as const, url: 'https://example.com' },
    ])
      assert.equal(getSocialPostPreviewSource(block), null);
  });

  it('does not reidentify a post when share tracking parameters change', () => {
    assert.deepEqual(
      getSocialPostPreviewSource({ ...threads, url: threads.url + '?xmt=1#share' }),
      getSocialPostPreviewSource(threads),
    );
  });

  it('waits for every visible social widget and reports clipping independently of the line budget', () => {
    const states = new Map([
      ['x', { pending: false, truncated: false }],
      ['threads', { pending: false, truncated: true }],
      ['hidden', { pending: true, truncated: true }],
    ]);
    assert.deepEqual(summarizeSocialPostPreviews(['x'], states), {
      pending: false,
      truncated: false,
    });
    assert.deepEqual(summarizeSocialPostPreviews(['x', 'threads'], states), {
      pending: false,
      truncated: true,
    });
    assert.deepEqual(summarizeSocialPostPreviews(['x', 'new-threads'], states), {
      pending: true,
      truncated: false,
    });
    assert.deepEqual(summarizeSocialPostPreviews([], states), {
      pending: false,
      truncated: false,
    });
  });

  it('keeps Threads atomic and out of the duplicate measurement tree', () => {
    const blocks: PostBlock[] = [
      threads,
      x,
      {
        id: 'text',
        type: 'paragraph',
        content: [{ type: 'text', text: 'Following text' }],
      },
    ];
    const plan = buildClampPlan({ blocks, options: { lines: 6 } });
    assert.deepEqual(plan.plan, [
      { blockId: 'threads', mode: 'full' },
      { blockId: 'x', mode: 'full' },
      { blockId: 'text', mode: 'hidden' },
    ]);
    assert.deepEqual(getMeasurementBlocks(blocks, 6), []);
    assert.deepEqual(
      buildClampPlan({
        blocks,
        options: { lines: 6 },
        measuredBlockMeta: new Map([['threads', { contentHeight: 1600 }]]),
      }).plan,
      plan.plan,
    );
  });

  it('rejects late widget callbacks after theme/source changes while accepting retained widgets after expansion', () => {
    const oldScope = { theme: 'dark', sources: [threads] };
    const nextScope = { theme: 'light', sources: [threads, x] };
    const ready = { pending: false, truncated: false };
    const previous = updateSocialPostPreviewSnapshot(
      null,
      oldScope,
      oldScope,
      'threads',
      ready,
    );
    const next = updateSocialPostPreviewSnapshot(
      previous,
      nextScope,
      nextScope,
      'threads',
      { pending: true, truncated: false },
    );
    assert.equal(
      updateSocialPostPreviewSnapshot(next, oldScope, nextScope, 'threads', ready),
      next,
    );
    const retained = updateSocialPostPreviewSnapshot(
      next,
      nextScope,
      nextScope,
      'x',
      ready,
    );
    const complete = updateSocialPostPreviewSnapshot(
      retained,
      nextScope,
      nextScope,
      'threads',
      ready,
    );
    assert.deepEqual(summarizeSocialPostPreviews(['threads', 'x'], complete!.states), {
      pending: false,
      truncated: false,
    });
    assert.equal(
      updateSocialPostPreviewSnapshot(complete, nextScope, nextScope, 'threads', ready),
      complete,
    );
    assert.equal(
      updateSocialPostPreviewSnapshot(
        complete,
        oldScope,
        { ...oldScope },
        'threads',
        ready,
      ),
      complete,
    );
  });
});

describe('Instagram social preview policy', () => {
  const url = 'https://www.instagram.com/reel/Example_123/';
  const post: PostBlock = {
    id: 'instagram',
    type: 'embed',
    provider: 'instagram',
    url,
    instagramKind: 'reel',
  };
  it('recognizes canonical reels and legacy cards regardless of metadata status', () => {
    const expected = {
      blockId: 'instagram',
      provider: 'instagram',
      url,
      title: undefined,
    };
    assert.deepEqual(getSocialPostPreviewSource(post), expected);
    assert.deepEqual(
      getSocialPostPreviewSource({
        id: 'instagram',
        type: 'linkPreview',
        url: url + '?igsh=tracking',
        status: 'failed',
      }),
      expected,
    );
  });
  it('retains ID-only reel kind without repairing invalid supplied URLs', () => {
    assert.equal(
      getSocialPostPreviewSource({ ...post, url: undefined, shortcode: 'Example_123' })
        ?.url,
      url,
    );
    assert.equal(
      getSocialPostPreviewSource({
        ...post,
        instagramKind: undefined,
        url: undefined,
        shortcode: 'Example_123',
      })?.url,
      'https://www.instagram.com/p/Example_123/',
    );
    for (const invalid of [
      '',
      'https://www.instagram.com/instagram/',
      'https://example.com/reel/Example_123/',
    ])
      assert.equal(
        getSocialPostPreviewSource({ ...post, url: invalid, shortcode: 'Example_123' }),
        null,
      );
    assert.equal(getSocialPostPreviewSource({ ...post, provider: 'threads' }), null);
    assert.equal(getSocialPostPreviewSource({ ...threads, provider: 'instagram' }), null);
  });
  it('treats each Instagram widget as one atomic block and shares mixed-provider readiness', () => {
    const blocks: PostBlock[] = [post, threads, x];
    const plan = buildClampPlan({ blocks, options: { lines: 6 } });
    assert.deepEqual(plan.plan, [
      { blockId: 'instagram', mode: 'full' },
      { blockId: 'threads', mode: 'full' },
      { blockId: 'x', mode: 'hidden' },
    ]);
    assert.deepEqual(getMeasurementBlocks(blocks, 6), []);
    const states = new Map([
      ['instagram', { pending: false, truncated: true }],
      ['threads', { pending: false, truncated: false }],
      ['x', { pending: true, truncated: false }],
    ]);
    assert.deepEqual(summarizeSocialPostPreviews(['instagram', 'threads'], states), {
      pending: false,
      truncated: true,
    });
    assert.deepEqual(summarizeSocialPostPreviews(['instagram', 'threads', 'x'], states), {
      pending: true,
      truncated: true,
    });
  });
});
