import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import type { XPostPreviewState } from '~/components/ui/patterns/x-post-embed';

import { buildClampPlan, getMeasurementBlocks } from './post-document-clamp';
import {
  getXPostPreviewSource,
  summarizeXPostPreviews,
  updateXPostPreviewSnapshot,
} from './post-x-preview';

const x: PostBlock = {
  id: 'x',
  type: 'embed',
  provider: 'x',
  url: 'https://x.com/jack/status/20',
};
const youtube: PostBlock = {
  id: 'youtube',
  type: 'embed',
  provider: 'youtube',
  url: 'https://youtu.be/dQw4w9WgXc',
};

describe('feed X preview policy', () => {
  it('recognizes current X blocks, ID-only blocks, and old link cards', () => {
    assert.equal(getXPostPreviewSource(x)?.blockId, 'x');
    assert.equal(
      getXPostPreviewSource({
        id: 'id-only',
        type: 'embed',
        provider: 'x',
        statusId: '20',
      })?.url,
      'https://x.com/i/web/status/20',
    );
    assert.equal(
      getXPostPreviewSource({
        id: 'legacy',
        type: 'linkPreview',
        url: 'https://twitter.com/jack/status/20',
      })?.blockId,
      'legacy',
    );
  });

  it('keeps YouTube and invalid X fallbacks outside the height-preview policy', () => {
    assert.equal(getXPostPreviewSource(youtube), null);
    assert.equal(
      getXPostPreviewSource({
        id: 'invalid',
        type: 'embed',
        provider: 'x',
        url: 'https://example.com/',
        statusId: '20',
      }),
      null,
    );
    assert.equal(
      getXPostPreviewSource({
        id: 'empty',
        type: 'embed',
        provider: 'x',
        url: '',
        statusId: '20',
      }),
      null,
    );
  });

  it('holds read completion until every visible widget finishes, excluding hidden/stale states', () => {
    const states = new Map<string, XPostPreviewState>([
      ['visible', { pending: false, truncated: false }],
      ['hidden', { pending: true, truncated: true }],
    ]);
    assert.deepEqual(summarizeXPostPreviews(['visible'], states), {
      pending: false,
      truncated: false,
    });
    assert.deepEqual(summarizeXPostPreviews(['visible', 'new'], states), {
      pending: true,
      truncated: false,
    });
    assert.deepEqual(summarizeXPostPreviews([], states), {
      pending: false,
      truncated: false,
    });
  });

  it('reports clipping even when a single X fits the atomic document budget', () => {
    assert.equal(buildClampPlan({ blocks: [x] }).hasHidden, false);
    assert.deepEqual(
      summarizeXPostPreviews(
        ['x'],
        new Map([['x', { pending: false, truncated: true }]]),
      ),
      { pending: false, truncated: true },
    );
  });

  it('keeps both widgets atomic at three lines and never creates a measurement widget', () => {
    const blocks: PostBlock[] = [
      youtube,
      x,
      { id: 'last', type: 'paragraph', content: [{ type: 'text', text: 'Last text' }] },
    ];
    assert.deepEqual(buildClampPlan({ blocks, options: { lines: 6 } }).plan, [
      { blockId: 'youtube', mode: 'full' },
      { blockId: 'x', mode: 'full' },
      { blockId: 'last', mode: 'hidden' },
    ]);
    assert.deepEqual(getMeasurementBlocks(blocks, 6), []);
    const meta = new Map([['x', { contentHeight: 1400 }]]);
    assert.deepEqual(
      buildClampPlan({ blocks, measuredBlockMeta: meta, options: { lines: 6 } }).plan,
      buildClampPlan({ blocks, options: { lines: 6 } }).plan,
    );
  });
});

it('isolates source/language and visible-block generations and accepts an already-ready widget again', () => {
  const firstScope = { source: '20', language: 'ko', visible: ['x'] };
  const changedScope = { source: '21', language: 'en', visible: ['x', 'new-x'] };
  const ready = { pending: false, truncated: false };
  const first = updateXPostPreviewSnapshot(null, firstScope, firstScope, 'x', ready);
  const changed = updateXPostPreviewSnapshot(first, changedScope, changedScope, 'new-x', {
    pending: true,
    truncated: false,
  });
  assert.deepEqual(summarizeXPostPreviews(['x', 'new-x'], changed!.states), {
    pending: true,
    truncated: false,
  });
  // The retained iframe republishes its current state when its callback changes.
  const republished = updateXPostPreviewSnapshot(
    changed,
    changedScope,
    changedScope,
    'x',
    ready,
  );
  const completed = updateXPostPreviewSnapshot(
    republished,
    changedScope,
    changedScope,
    'new-x',
    ready,
  );
  assert.deepEqual(summarizeXPostPreviews(['x', 'new-x'], completed!.states), {
    pending: false,
    truncated: false,
  });
  assert.equal(
    updateXPostPreviewSnapshot(completed, firstScope, changedScope, 'x', {
      pending: true,
      truncated: true,
    }),
    completed,
  );
  assert.equal(
    updateXPostPreviewSnapshot(completed, changedScope, changedScope, 'x', ready),
    completed,
  );
  const returnedScope = { ...firstScope };
  assert.notEqual(returnedScope, firstScope);
  assert.equal(
    updateXPostPreviewSnapshot(completed, firstScope, returnedScope, 'x', ready),
    completed,
  );
});
