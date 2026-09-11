/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';

import {
  buildClampPlan,
  getLineClampStyle,
  getMeasurementBlocks,
  resolveClampOptions,
} from './post-document-clamp';

const paragraph = (id: string): PostBlock => ({ id, type: 'paragraph', content: [] });
const table = (id: string): PostBlock => ({ id, type: 'table', rows: [] });
const code = (id: string, lines: number): PostBlock => ({
  id,
  type: 'code',
  code: Array.from({ length: lines }, () => 'line').join('\n'),
});

describe('post document clamp planning', () => {
  it('bounds nested list layouts even when CSS line clamping does not apply to their flex rows', () => {
    const result = buildClampPlan({
      blocks: [{ id: 'checklist', type: 'list', kind: 'check', items: [] }],
      measuredBlockMeta: new Map([['checklist', { textLines: 30 }]]),
      options: { lines: 8 },
    });
    const partial = result.plan[0];
    assert.equal(partial.mode, 'lines');
    if (partial.mode !== 'lines') throw new Error('Expected a partial checklist');
    const style = getLineClampStyle(partial.lines);
    assert.equal(style.maxHeight, 192);
    assert.equal(style.overflow, 'hidden');
  });

  it('shows every block when the budget fits exactly', () => {
    const result = buildClampPlan({
      blocks: [paragraph('text'), { id: 'photo', type: 'image', fileId: 'file' }],
      measuredBlockMeta: new Map([['text', { textLines: 2 }]]),
    });
    assert.deepEqual(result, {
      plan: [
        { blockId: 'text', mode: 'full' },
        { blockId: 'photo', mode: 'full' },
      ],
      hasHidden: false,
    });
  });

  it('spends the remaining line budget on a partial text block and hides later blocks', () => {
    const result = buildClampPlan({
      blocks: [paragraph('first'), paragraph('boundary'), paragraph('later')],
      measuredBlockMeta: new Map([
        ['first', { textLines: 3 }],
        ['boundary', { textLines: 4 }],
      ]),
    });
    assert.deepEqual(result.plan, [
      { blockId: 'first', mode: 'full' },
      { blockId: 'boundary', mode: 'lines', lines: 2 },
      { blockId: 'later', mode: 'hidden' },
    ]);
    assert.equal(result.hasHidden, true);
  });

  it('does not partially render an atomic block or skip ahead to later text', () => {
    const result = buildClampPlan({
      blocks: [
        paragraph('first'),
        { id: 'photo', type: 'image', fileId: 'file' },
        paragraph('later'),
      ],
      measuredBlockMeta: new Map([['first', { textLines: 4 }]]),
    });
    assert.deepEqual(result.plan.slice(1), [
      { blockId: 'photo', mode: 'hidden' },
      { blockId: 'later', mode: 'hidden' },
    ]);
  });

  it('keeps dividers free while there is budget and hides them after it is exhausted', () => {
    const result = buildClampPlan({
      blocks: [
        { id: 'before', type: 'divider' },
        paragraph('text'),
        { id: 'after', type: 'divider' },
      ],
      measuredBlockMeta: new Map([['text', { textLines: 5 }]]),
    });
    assert.deepEqual(result.plan, [
      { blockId: 'before', mode: 'full' },
      { blockId: 'text', mode: 'full' },
      { blockId: 'after', mode: 'hidden' },
    ]);
  });

  for (const block of [table('table'), code('code', 20)]) {
    it(`marks a single overflowing ${block.type} as hidden content using the shared default height`, () => {
      const result = buildClampPlan({
        blocks: [block],
        measuredBlockMeta: new Map([[block.id, { contentHeight: 300 }]]),
      });
      assert.deepEqual(result, {
        plan: [{ blockId: block.id, mode: 'height', maxHeight: 240 }],
        hasHidden: true,
      });
    });
  }

  it('shows an overflowing boundary table even when only one budget line remains', () => {
    const result = buildClampPlan({
      blocks: [paragraph('first'), table('table'), paragraph('later')],
      measuredBlockMeta: new Map([
        ['first', { textLines: 4 }],
        ['table', { contentHeight: 200 }],
      ]),
      options: { blockMaxHeight: { table: 120 } },
    });
    assert.deepEqual(result.plan.slice(1), [
      { blockId: 'table', mode: 'height', maxHeight: 120 },
      { blockId: 'later', mode: 'hidden' },
    ]);
  });

  it('keeps a table at the exact height limit full and charges three lines', () => {
    const result = buildClampPlan({
      blocks: [table('table'), paragraph('text')],
      measuredBlockMeta: new Map([
        ['table', { contentHeight: 240 }],
        ['text', { textLines: 3 }],
      ]),
    });
    assert.deepEqual(result.plan, [
      { blockId: 'table', mode: 'full' },
      { blockId: 'text', mode: 'lines', lines: 2 },
    ]);
  });

  it('charges code by source lines, including CRLF line breaks', () => {
    const result = buildClampPlan({
      blocks: [{ id: 'code', type: 'code', code: 'a\r\nb\r\nc' }, paragraph('text')],
      measuredBlockMeta: new Map([['text', { textLines: 3 }]]),
    });
    assert.deepEqual(result.plan, [
      { blockId: 'code', mode: 'full' },
      { blockId: 'text', mode: 'lines', lines: 2 },
    ]);
  });

  it('treats embed and HTML as atomic blocks', () => {
    const result = buildClampPlan({
      blocks: [
        { id: 'embed', type: 'embed', provider: 'youtube', url: 'https://example.com' },
        { id: 'html', type: 'html', html: '<p>본문</p>' },
      ],
    });
    assert.deepEqual(result.plan, [
      { blockId: 'embed', mode: 'full' },
      { blockId: 'html', mode: 'hidden' },
    ]);
  });

  it('handles zero-budget and empty documents without a partial block', () => {
    assert.deepEqual(buildClampPlan({ blocks: [] }), { plan: [], hasHidden: false });
    assert.deepEqual(
      buildClampPlan({ blocks: [paragraph('text')], options: { lines: 0 } }),
      {
        plan: [{ blockId: 'text', mode: 'hidden' }],
        hasHidden: true,
      },
    );
  });

  it('normalizes invalid and fractional public limits', () => {
    assert.deepEqual(
      resolveClampOptions({ lines: 2.8, blockMaxHeight: { table: -1, code: Infinity } }),
      {
        lines: 2,
        blockMaxHeight: { table: 240, code: 240 },
        showExpand: true,
      },
    );
    assert.equal(resolveClampOptions({ lines: NaN }).lines, 5);
    assert.equal(resolveClampOptions({ lines: -1 }).lines, 0);
  });
});

describe('clamp measurement candidates', () => {
  it('limits a long document to the possible visible text prefix', () => {
    const blocks = Array.from({ length: 100 }, (_, index) => paragraph(String(index)));
    assert.deepEqual(
      getMeasurementBlocks(blocks, 5).map((block) => block.id),
      ['0', '1', '2', '3', '4'],
    );
  });

  it('avoids mounting media, embed, HTML and paywall for measurement', () => {
    const blocks: PostBlock[] = [
      { id: 'photo', type: 'image', fileId: 'image' },
      { id: 'video', type: 'video', fileId: 'video' },
      { id: 'embed', type: 'embed', provider: 'youtube' },
      { id: 'html', type: 'html', html: '' },
      { id: 'link', type: 'linkPreview', url: 'https://example.com' },
      { id: 'paywall', type: 'paywall', key: 'locked' },
    ];
    assert.deepEqual(getMeasurementBlocks(blocks, 100), []);
  });

  it('includes the boundary table/code needed to decide height clipping', () => {
    for (const boundary of [table('boundary'), code('boundary', 20)]) {
      assert.deepEqual(
        getMeasurementBlocks(
          [paragraph('a'), paragraph('b'), boundary, paragraph('later')],
          3,
        ).map((block) => block.id),
        ['a', 'b', 'boundary'],
      );
    }
  });

  it('preserves free dividers without spending candidate budget', () => {
    assert.deepEqual(
      getMeasurementBlocks(
        [{ id: 'divider', type: 'divider' }, paragraph('text')],
        1,
      ).map((block) => block.id),
      ['text'],
    );
    assert.deepEqual(getMeasurementBlocks([paragraph('text')], 0), []);
  });
});
