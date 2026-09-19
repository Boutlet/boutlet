import assert from 'node:assert/strict';
import test from 'node:test';

import type { HeadingBlock, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { RenderPaywallsByKey } from '~/components/domain/post/renderer/types/post-renderer.types';

import { buildPostOutline, findActivePostHeading } from './post-outline';

const heading = (id: string, level: HeadingBlock['level'], text = id): HeadingBlock => ({
  id,
  type: 'heading',
  level,
  content: [{ type: 'text', text }],
});
const document = (...blocks: PostDocumentV1['blocks']): PostDocumentV1 => ({
  version: 1,
  blocks,
});

test('missing documents and documents without heading blocks produce no outline', () => {
  assert.deepEqual(buildPostOutline(undefined), []);
  assert.deepEqual(buildPostOutline(null), []);
  assert.deepEqual(buildPostOutline(document()), []);
  assert.deepEqual(
    buildPostOutline(
      document({
        id: 'body',
        type: 'paragraph',
        content: [{ type: 'text', text: '본문' }],
      }),
    ),
    [],
  );
});

test('documents that fall back to preview text do not create phantom heading links', () => {
  const invalidDocuments: unknown[] = [
    { version: 2, blocks: [heading('unsupported-heading', 1)] },
    { blocks: [heading('legacy-heading', 1)] },
    { version: 1 },
    { version: 1, blocks: null },
    { version: 1, blocks: { heading: heading('invalid-blocks', 1) } },
    'legacy body text',
  ];
  for (const invalidDocument of invalidDocuments) {
    assert.deepEqual(buildPostOutline(invalidDocument as PostDocumentV1), []);
  }
});

test('keeps document order while compressing skipped heading levels', () => {
  const result = buildPostOutline(
    document(
      heading('intro', 2),
      heading('details', 4),
      heading('example', 6),
      heading('next-topic', 2),
      heading('next-detail', 4),
    ),
  );
  assert.deepEqual(
    result.map(({ blockId, level, depth }) => ({ blockId, level, depth })),
    [
      { blockId: 'intro', level: 2, depth: 0 },
      { blockId: 'details', level: 4, depth: 1 },
      { blockId: 'example', level: 6, depth: 2 },
      { blockId: 'next-topic', level: 2, depth: 0 },
      { blockId: 'next-detail', level: 4, depth: 1 },
    ],
  );
});

test('uses the highest heading level present as the root even when it appears later', () => {
  const result = buildPostOutline(
    document(heading('first', 5), heading('root', 2), heading('last', 5)),
  );
  assert.deepEqual(
    result.map(({ depth }) => depth),
    [1, 0, 1],
  );
  assert.equal(buildPostOutline(document(heading('only', 6)))[0].depth, 0);
});

test('matches renderer heading anchors, including the empty-anchor fallback', () => {
  const result = buildPostOutline(
    document(
      { ...heading('first', 1), anchorId: 'custom-heading-anchor' },
      { ...heading('second', 2), anchorId: '' },
      heading('third', 3),
    ),
  );
  assert.deepEqual(
    result.map(({ anchorId }) => anchorId),
    ['custom-heading-anchor', 'second', 'third'],
  );
});

test('uses rendered inline text including nested links and mention handles', () => {
  const richHeading: HeadingBlock = {
    id: 'rich',
    type: 'heading',
    level: 1,
    content: [
      { type: 'text', text: '  함께 ', marks: { bold: true } },
      {
        type: 'link',
        href: 'https://example.com',
        children: [
          { type: 'text', text: '읽는' },
          {
            type: 'link',
            href: 'https://example.com/nested',
            children: [{ type: 'text', text: ' 이야기' }],
          },
        ],
      },
      { type: 'br' },
      { type: 'mention', handle: 'boutlet', label: 'Label is not rendered' },
      { type: 'text', text: '\n\t소개  ' },
    ],
  };
  assert.equal(
    buildPostOutline(document(richHeading))[0].title,
    '함께 읽는 이야기 @boutlet 소개',
  );
});

test('empty headings neither produce links nor add indentation levels', () => {
  const result = buildPostOutline(
    document(
      heading('empty-root', 1, '  \n\u00a0'),
      {
        ...heading('empty-inline', 2),
        content: [{ type: 'br' }, { type: 'link', href: '/', children: [] }],
      },
      heading('visible', 4),
      heading('nested', 6),
    ),
  );
  assert.deepEqual(
    result.map(({ blockId, depth }) => ({ blockId, depth })),
    [
      { blockId: 'visible', depth: 0 },
      { blockId: 'nested', depth: 1 },
    ],
  );
});

test('includes accessible paywall headings in place and excludes locked or unused content', () => {
  const source = document(
    heading('free', 2),
    {
      id: 'locked-wall',
      type: 'paywall',
      key: 'locked',
      preview: [{ type: 'text', text: 'Locked preview' }],
    },
    { id: 'open-wall', type: 'paywall', key: 'open' },
    heading('after', 2),
  );
  const paywalls = {
    open: { structure: document(heading('paid', 4)) },
    unused: { structure: document(heading('not-in-document', 1)) },
  } as unknown as RenderPaywallsByKey;
  assert.deepEqual(
    buildPostOutline(source, paywalls).map(({ blockId, depth }) => ({ blockId, depth })),
    [
      { blockId: 'free', depth: 0 },
      { blockId: 'paid', depth: 1 },
      { blockId: 'after', depth: 0 },
    ],
  );
  assert.deepEqual(
    buildPostOutline(source).map(({ blockId }) => blockId),
    ['free', 'after'],
  );
  assert.equal(source.blocks.length, 4);
  assert.equal(paywalls.open.structure.blocks.length, 1);
});

test('highlights only the uppermost heading when several headings are visible', () => {
  assert.equal(
    findActivePostHeading(
      [
        { blockId: 'first', top: 50, bottom: 80 },
        { blockId: 'second', top: 200, bottom: 230 },
        { blockId: 'third', top: 450, bottom: 480 },
      ],
      { top: 0, bottom: 600 },
      1200,
    ),
    'first',
  );
});

test('a partially visible upper heading stays active until it leaves the viewport', () => {
  const headings = [
    { blockId: 'first', top: -10, bottom: 20 },
    { blockId: 'second', top: 200, bottom: 230 },
  ];
  assert.equal(findActivePostHeading(headings, { top: 0, bottom: 600 }, 1200), 'first');
  assert.equal(findActivePostHeading(headings, { top: 20, bottom: 620 }, 1200), 'second');
});

test('keeps the preceding heading active while only its long section body is visible', () => {
  assert.equal(
    findActivePostHeading(
      [
        { blockId: 'first', top: -800, bottom: -770 },
        { blockId: 'reading', top: -200, bottom: -170 },
        { blockId: 'next', top: 900, bottom: 930 },
      ],
      { top: 0, bottom: 600 },
      1600,
    ),
    'reading',
  );
});

test('does not highlight before the first heading or after the post body', () => {
  assert.equal(
    findActivePostHeading(
      [{ blockId: 'below', top: 600, bottom: 630 }],
      { top: 0, bottom: 600 },
      1200,
    ),
    null,
  );
  assert.equal(
    findActivePostHeading(
      [{ blockId: 'last', top: -300, bottom: -270 }],
      { top: 0, bottom: 600 },
      0,
    ),
    null,
  );
  assert.equal(findActivePostHeading([], { top: 0, bottom: 600 }, 1200), null);
});

test('uses the scroll container viewport and recalculates correctly on upward scrolling', () => {
  const headings = [
    { blockId: 'first', top: 100, bottom: 140 },
    { blockId: 'second', top: 400, bottom: 440 },
  ];
  assert.equal(
    findActivePostHeading(headings, { top: 150, bottom: 750 }, 1500),
    'second',
  );
  assert.equal(findActivePostHeading(headings, { top: 100, bottom: 700 }, 1500), 'first');
});
