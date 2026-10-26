import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPaywallStructurePreview,
  normalizePostPaywallPreview,
  PAYWALL_PREVIEW_MAX_ITEMS,
} from './paywall-structure-preview';

const secret = 'DO_NOT_EXPOSE_PROTECTED_TEXT';
const content = (length = 100) => [
  {
    type: 'text',
    text: secret.repeat(Math.ceil(length / secret.length)).slice(0, length),
  },
];

test('structure preserves ordered coarse shapes without any source strings or media metadata', () => {
  const preview = buildPaywallStructurePreview({
    version: 1,
    blocks: [
      { id: 'PRIVATE_HEADING_ID', type: 'heading', content: content(40) },
      { type: 'paragraph', content: content(240) },
      {
        type: 'quote',
        content: [
          { type: 'link', href: 'https://private.invalid/link', children: content(600) },
        ],
      },
      {
        type: 'list',
        items: [
          { content: content(), children: [{ content: content() }] },
          { content: content() },
        ],
      },
      { type: 'code', code: secret },
      { type: 'table', rows: [{ cells: [{ content: content() }] }] },
      {
        type: 'imageCarousel',
        items: [
          { fileId: 'PRIVATE_FILE_ID', url: 'https://private.invalid/image' },
          { fileId: 'PRIVATE_SECOND_FILE' },
        ],
      },
      ...['video', 'html', 'embed', 'linkPreview'].map((type) => ({
        type,
        fileId: 'PRIVATE_FILE_ID',
        html: secret,
        url: 'https://private.invalid/embed',
      })),
      { type: 'divider' },
    ],
  });
  assert.deepEqual(preview.items, [
    { type: 'heading', size: 1 },
    { type: 'paragraph', size: 2 },
    { type: 'quote', size: 3 },
    { type: 'list', size: 2 },
    { type: 'code', size: 1 },
    { type: 'table', size: 1 },
    ...Array.from({ length: 6 }, () => ({ type: 'media', size: 2 })),
    { type: 'divider', size: 1 },
  ]);
  assert.doesNotMatch(
    JSON.stringify(preview),
    /PRIVATE_|DO_NOT_|https|fileId|blurhash|html|text/,
  );
  assert.deepEqual(normalizePostPaywallPreview(preview), preview);
});

test('legacy cache conversion strips image IDs, hashes, colors and poisoned properties', () => {
  const preview = normalizePostPaywallPreview({
    version: 1,
    totalTextLength: 9481,
    secret,
    url: secret,
    items: [
      { type: 'text', blockType: 'paragraph', textLength: 500, text: secret },
      {
        type: 'image',
        fileId: secret,
        blurhash: secret,
        dominantColorHex: secret,
        width: 1200,
        height: 800,
      },
      { type: 'list', itemCount: 4 },
      { type: 'code', textLength: 50 },
    ],
  });
  assert.deepEqual(preview?.items, [
    { type: 'paragraph', size: 3 },
    { type: 'media', size: 2 },
    { type: 'list', size: 2 },
    { type: 'code', size: 1 },
  ]);
  assert.doesNotMatch(
    JSON.stringify(preview),
    /DO_NOT_|fileId|blurhash|dominantColor|totalTextLength|width|height/,
  );
});

test('v2 cache normalization allowlists every field and rejects invalid versions/shapes', () => {
  const preview = normalizePostPaywallPreview({
    version: 2,
    density: secret,
    truncated: 'yes',
    extra: secret,
    items: [
      { type: 'paragraph', size: 1, text: secret },
      { type: 'media', size: 2, url: secret },
      { type: 'paragraph', size: Infinity },
      { type: secret, size: 1 },
      { type: 'code', size: '3' },
    ],
  });
  assert.deepEqual(preview, {
    version: 2,
    items: [
      { type: 'paragraph', size: 1 },
      { type: 'media', size: 2 },
    ],
    density: 'short',
    truncated: false,
  });
  for (const input of [
    null,
    [],
    { version: 3, items: [] },
    { version: 2, items: secret },
  ])
    assert.equal(normalizePostPaywallPreview(input), null);
});

test('long/malicious structures have bounded work and render payload size', () => {
  const preview = buildPaywallStructurePreview({
    blocks: Array.from({ length: 10000 }, () => ({
      type: 'paragraph',
      content: content(800),
    })),
  });
  assert.equal(preview.items.length, PAYWALL_PREVIEW_MAX_ITEMS);
  assert.equal(preview.truncated, true);
  assert.equal(preview.density, 'long');
  assert.ok(JSON.stringify(preview).length < 2000);
  const nested: any = { type: 'link' };
  nested.children = [nested];
  const cyclic = buildPaywallStructurePreview({
    blocks: [{ type: 'paragraph', content: [nested] }],
  });
  assert.equal(cyclic.truncated, true);
  const list: any = {};
  list.children = [list];
  assert.equal(
    buildPaywallStructurePreview({ blocks: [{ type: 'list', items: [list] }] }).truncated,
    true,
  );
  const cache = normalizePostPaywallPreview({
    version: 2,
    items: Array.from({ length: 10000 }, () => ({ type: 'media', size: 2 })),
  });
  assert.equal(cache?.items.length, PAYWALL_PREVIEW_MAX_ITEMS);
  assert.equal(cache?.truncated, true);
  assert.deepEqual(buildPaywallStructurePreview(null).items, []);
});

test('a carousel is bounded even when it is the first block', () => {
  const preview = buildPaywallStructurePreview({
    blocks: [
      {
        type: 'imageCarousel',
        items: Array.from({ length: 1000 }, () => ({ fileId: secret })),
      },
    ],
  });
  assert.equal(preview.items.length, PAYWALL_PREVIEW_MAX_ITEMS);
  assert.equal(preview.truncated, true);
});
