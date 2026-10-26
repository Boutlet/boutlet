import assert from 'node:assert/strict';
import test from 'node:test';

import { buildEditorPaywallPreview } from './paywall-structure-preview';

test('editor snapshot produces only geometry and never mutates the live blocks', () => {
  const blocks = [
    {
      id: 'SECRET_ID',
      type: 'heading',
      content: [{ type: 'text', text: 'SECRET_TEXT' }],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'link',
          href: 'https://private.invalid',
          content: [{ type: 'text', text: 'HIDDEN' }],
        },
      ],
    },
    {
      type: 'image',
      props: { url: 'https://private.invalid/image.png', fileId: 'SECRET_FILE' },
    },
    { type: 'codeBlock', content: [{ type: 'text', text: 'SECRET_CODE' }] },
    {
      type: 'bulletListItem',
      content: [{ type: 'text', text: 'SECRET_LIST' }],
      children: [{ type: 'bulletListItem' }],
    },
    { type: 'table', content: { rows: [{ cells: ['SECRET_TABLE'] }] } },
    { type: 'youtubeEmbed', props: { url: 'https://private.invalid/embed' } },
  ];
  const before = JSON.stringify(blocks);
  const preview = buildEditorPaywallPreview(blocks)!;
  assert.equal(preview.version, 2);
  assert.deepEqual(
    preview.items.map((item) => item.type),
    ['heading', 'paragraph', 'media', 'code', 'list', 'table', 'media'],
  );
  assert.doesNotMatch(
    JSON.stringify(preview),
    /SECRET|HIDDEN|private|url|fileId|href|content/,
  );
  assert.equal(JSON.stringify(blocks), before);
});

test('editor snapshot bounds enormous and cyclic nested inputs', () => {
  const paragraph = {
    type: 'paragraph',
    content: [{ type: 'text', text: 'x'.repeat(1000) }],
  };
  const preview = buildEditorPaywallPreview(Array(10000).fill(paragraph))!;
  assert.ok(preview.items.length <= 48);
  assert.equal(preview.truncated, true);
  const cyclic: any = { type: 'bulletListItem' };
  cyclic.children = [cyclic];
  assert.equal(buildEditorPaywallPreview([cyclic])!.truncated, true);
  assert.deepEqual(buildEditorPaywallPreview(null)!.items, []);
});

test('empty editor paragraphs do not consume the visible structure budget', () => {
  const preview = buildEditorPaywallPreview([
    ...Array.from({ length: 48 }, () => ({ type: 'paragraph', content: [] })),
    { type: 'paragraph', content: [{ type: 'text', text: 'Visible shape' }] },
  ]);
  assert.deepEqual(preview?.items, [{ type: 'paragraph', size: 1 }]);
  assert.equal(preview?.truncated, false);
});
