import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type {
  DraftBundleFile,
  DraftBundlePaywall,
} from '~/lib/api/posts/types/post.types';
import { uiText } from '~/lib/i18n';

import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import {
  EditorHydrationError,
  getInitialEditorBlocks,
  type PostEditorInitialValue,
} from './initial-editor-blocks';

function roundTrip(initial: PostEditorInitialValue) {
  const schema = createPostEditorSchema();
  const editor = BlockNoteEditor.create({
    schema,
    initialContent: getInitialEditorBlocks(initial),
  });
  const saved = editor.document;
  editor._tiptapEditor.destroy();
  const reopened = BlockNoteEditor.create({
    schema,
    initialContent: JSON.parse(JSON.stringify(saved)),
  });
  const document = reopened.document;
  reopened._tiptapEditor.destroy();
  assert.deepEqual(document, saved);
  return document;
}
const file: DraftBundleFile = {
  id: 'file-1',
  mimeType: 'image/png',
  publicUrl: 'https://cdn.test/original.png',
  renderCache: { original: { url: 'https://cdn.test/signed.png?signature=abc' } },
  width: 100,
  height: 100,
  blurhash: null,
  dominantColorHex: null,
  status: 'READY',
  durationMs: null,
  kind: 'IMAGE',
};

test('draft hydration survives BlockNote serialization with mention ids, marks, nested lists and table spans', () => {
  const structure: PostDocumentV1 = {
    version: 1,
    blocks: [
      {
        id: 'heading',
        type: 'heading',
        level: 4,
        content: [
          {
            type: 'text',
            text: '제목',
            marks: { bold: true },
            style: { textColor: 'blue' },
          },
        ],
      },
      {
        id: 'paragraph',
        type: 'paragraph',
        content: [
          { type: 'mention', userId: 'user-1', handle: 'jin', label: 'Jin' },
          { type: 'br' },
          {
            type: 'link',
            href: 'https://example.com',
            children: [{ type: 'text', text: '링크', marks: { italic: true } }],
          },
        ],
      },
      {
        id: 'list',
        type: 'list',
        kind: 'check',
        items: [
          {
            id: 'item',
            checked: true,
            content: [{ type: 'text', text: '완료' }],
            children: [
              { id: 'nested', checked: false, content: [{ type: 'text', text: '다음' }] },
            ],
          },
        ],
      },
      {
        id: 'table',
        type: 'table',
        columnWidths: [200, 200],
        rows: [
          {
            cells: [
              {
                content: [{ type: 'text', text: '병합' }],
                props: { colspan: 2, backgroundColor: 'red' },
              },
            ],
          },
          { cells: [{ content: [] }, { content: [] }] },
        ],
      },
      { id: 'code', type: 'code', language: 'typescript', code: 'const a = 1;\n' },
      { id: 'divider', type: 'divider' },
    ],
  };
  const blocks = roundTrip({ structure });
  assert.equal(blocks[0].type, 'heading');
  if (blocks[0].type === 'heading') assert.equal(blocks[0].props.level, 4);
  assert.deepEqual(JSON.parse(JSON.stringify(blocks[1].content?.[0])), {
    type: 'mention',
    props: { id: 'user-1', handle: 'jin', displayName: 'Jin' },
  });
  assert.equal(blocks[2].children[0].id, 'nested');
  if (blocks[3].type === 'table') {
    const cell = blocks[3].content.rows[0].cells[0];
    assert.equal(Array.isArray(cell), false);
    if (!Array.isArray(cell)) assert.equal(cell.props.colspan, 2);
  }
  assert.doesNotThrow(() => assertEditorDocumentSupported(blocks));
});

test('hydration retains media block id, original signed URL, width and link metadata', () => {
  const blocks = roundTrip({
    filesById: { [file.id]: file },
    structure: {
      version: 1,
      blocks: [
        {
          id: 'image-1',
          type: 'image',
          fileId: file.id,
          alt: '동일한 이름.png',
          props: { width: 420 },
          caption: [{ type: 'text', text: '사진 설명' }],
        },
        {
          id: 'link-1',
          type: 'linkPreview',
          url: 'https://example.com',
          linkPreviewId: 'preview-1',
          title: '미리보기',
          status: 'success',
          image: { url: 'https://cdn.test/preview.png', width: 100, height: 50 },
        },
      ],
    },
  });
  if (blocks[0].type === 'image') {
    assert.equal(blocks[0].id, 'image-1');
    assert.equal(blocks[0].props.url, 'https://cdn.test/signed.png?signature=abc');
    assert.equal(blocks[0].props.previewWidth, 420);
    assert.equal(blocks[0].props.caption, '사진 설명');
  } else assert.fail('Image block disappeared');
  if (blocks[1].type === 'linkPreview')
    assert.equal(blocks[1].props.linkPreviewId, 'preview-1');
  else assert.fail('Link preview disappeared');
});

test('legacy paywall data and child text are retained, unavailable content fails closed', () => {
  const paywall: DraftBundlePaywall = {
    id: 'paywall-1',
    postId: 'post-1',
    key: 'paid',
    scope: 'BLOCK',
    title: '유료 콘텐츠',
    description: '설명',
    preview: null,
    thumbnailFileId: file.id,
    structure: {
      version: 1,
      blocks: [
        {
          id: 'protected-text',
          type: 'paragraph',
          content: [{ type: 'text', text: '보존할 원문' }],
        },
      ],
    },
    markdown: null,
    contentHash: null,
    limitedSaleEnabled: false,
    maxSupply: null,
    saleEndsAt: null,
    reserveSeconds: null,
    freeUnlockEnabled: false,
    freeUnlockDelaySec: null,
    freeUnlockAt: null,
    status: 'ACTIVE',
    blockCount: 1,
    purchaseCount: 0,
    lastPurchasedAt: null,
    createdAt: '',
    updatedAt: '',
    options: [
      {
        id: 'option-1',
        paywallId: 'paywall-1',
        label: '구매',
        network: 'BASE',
        caip: 'eip155:8453',
        chainId: 8453,
        tokenSymbol: 'USDC',
        tokenAddress: null,
        tokenDecimals: 6,
        priceDisplay: '1',
        priceAtomic: '1000000',
        payTo: '0x123',
        settlementMethod: 'x402',
        isActive: true,
        isDefault: true,
      },
    ],
  };
  const structure: PostDocumentV1 = {
    version: 1,
    blocks: [{ id: 'boundary', type: 'paywall', key: 'paid' }],
  };
  const [block] = roundTrip({
    structure,
    filesById: { [file.id]: file },
    paywallsByKey: {
      paid: {
        ...paywall,
        options: [
          { ...paywall.options[0], id: 'prior-option', isActive: false },
          ...paywall.options,
        ],
      },
    },
  });
  assert.equal(block.type, 'paywall');
  if (block.type === 'paywall') {
    assert.equal(block.props.key, 'paid');
    assert.deepEqual(
      JSON.parse(block.props.optionsJson).map((option: { id: string }) => option.id),
      ['option-1'],
    );
    assert.equal(JSON.parse(block.props.thumbnailJson).fileId, file.id);
    assert.equal(block.children[0].id, 'protected-text');
    assert.deepEqual(JSON.parse(block.props.salePolicyJson), {
      saleEndsAt: null,
      freeUnlockAfterSale: false,
    });
  }
  const deadline = '2026-11-02T00:00:00.000Z';
  for (const freeUnlockEnabled of [false, true]) {
    const [scheduled] = roundTrip({
      structure,
      filesById: { [file.id]: file },
      paywallsByKey: {
        paid: {
          ...paywall,
          saleEndsAt: deadline,
          freeUnlockEnabled,
          freeUnlockAt: freeUnlockEnabled ? deadline : null,
        },
      },
    });
    if (scheduled.type !== 'paywall') assert.fail('The paid section was lost');
    assert.deepEqual(JSON.parse(scheduled.props.salePolicyJson), {
      saleEndsAt: deadline,
      freeUnlockAfterSale: freeUnlockEnabled,
    });
  }
  const [legacy] = roundTrip({
    structure,
    filesById: { [file.id]: file },
    paywallsByKey: {
      paid: {
        ...paywall,
        freeUnlockEnabled: true,
        freeUnlockDelaySec: 3600,
        freeUnlockAt: deadline,
      },
    },
  });
  if (legacy.type !== 'paywall') assert.fail('The historical section was lost');
  assert.equal(legacy.props.salePolicyJson, '');
  assert.throws(() => getInitialEditorBlocks({ structure }), EditorHydrationError);
});

test('workspace report table headers and ordered list starts survive opening and saving', () => {
  const text = (value: string) => [{ type: 'text' as const, text: value }];
  const structure: PostDocumentV1 = {
    version: 1,
    blocks: [
      {
        id: 'service-1',
        type: 'table',
        headers: [{ content: text('종목') }, { content: text('상태') }],
        rows: [{ cells: [{ content: text('BTC') }, { content: text('점검 완료') }] }],
      },
      {
        id: 'service-4',
        type: 'list',
        kind: 'ordered',
        start: 7,
        items: [
          { id: 'item-2', content: text('거래량 확인') },
          { id: 'item-3', content: text('기록 저장') },
        ],
      },
      {
        id: 'next-list',
        type: 'list',
        kind: 'ordered',
        start: 12,
        items: [{ id: 'again', content: text('다시 확인') }],
      },
      {
        id: 'header-only',
        type: 'table',
        headers: [{ content: text('열 제목') }],
        rows: [],
      },
    ],
  };
  const blocks = roundTrip({ structure });
  assert.doesNotThrow(() => assertEditorDocumentSupported(blocks));
  assert.equal(blocks[0].type === 'table' && blocks[0].content.headerRows, 1);
  assert.equal(blocks[1].type === 'numberedListItem' && blocks[1].props.start, 7);
  assert.equal(blocks[3].type === 'numberedListItem' && blocks[3].props.start, 12);
});

test('unsupported legacy blocks and missing media never become empty placeholders', () => {
  assert.throws(
    () =>
      getInitialEditorBlocks({
        structure: {
          version: 1,
          blocks: [{ id: 'html', type: 'html', html: '<p>Original</p>' }],
        },
      }),
    EditorHydrationError,
  );
  assert.throws(
    () =>
      getInitialEditorBlocks({
        structure: {
          version: 1,
          blocks: [{ id: 'missing', type: 'image', fileId: 'missing' }],
        },
      }),
    EditorHydrationError,
  );
});

test('saving rejects nesting that the current Server cannot retain', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        type: 'paragraph',
        content: 'Parent',
        children: [{ type: 'paragraph', content: 'Must not disappear' }],
      },
    ],
  });
  assert.throws(() => assertEditorDocumentSupported(editor.document), {
    message: uiText('editor.blocksOtherThanListsCanTBeIndentedYet_88efd'),
  });
  editor._tiptapEditor.destroy();
});

test('moves a legacy standalone draft title into an editable heading without dropping body text', () => {
  const blocks = roundTrip({
    legacyTitle: '기존 제목',
    structure: {
      version: 1,
      blocks: [
        { id: 'body', type: 'paragraph', content: [{ type: 'text', text: '원래 본문' }] },
      ],
    },
  });
  assert.equal(blocks[0].type, 'heading');
  if (blocks[0].type === 'heading') {
    assert.equal(blocks[0].props.level, 1);
    assert.equal(blocks[0].content[0].type, 'text');
    if (blocks[0].content[0].type === 'text')
      assert.equal(blocks[0].content[0].text, '기존 제목');
  }
  assert.equal(blocks[1].id, 'body');
});

test('reassigns later duplicate block ids so BlockNote can hydrate the draft', () => {
  const duplicateId = 'd92ae25a-4f49-4ffa-953f-d614e6a60f7f';
  const blocks = roundTrip({
    structure: {
      version: 1,
      blocks: [
        {
          id: duplicateId,
          type: 'code',
          language: 'tsx',
          code: 'export function EditorSideMenu() {}',
        },
        { id: duplicateId, type: 'paragraph', content: [] },
        { id: 'unique-paragraph', type: 'paragraph', content: [] },
      ],
    },
  });
  assert.equal(blocks[0].id, duplicateId);
  assert.equal(blocks[0].type, 'codeBlock');
  assert.notEqual(blocks[1].id, duplicateId);
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].id, 'unique-paragraph');
});

test('reassigns nested duplicate ids after the first occurrence', () => {
  const blocks = getInitialEditorBlocks({
    structure: {
      version: 1,
      blocks: [
        {
          id: 'shared',
          type: 'paragraph',
          content: [{ type: 'text', text: '먼저' }],
        },
        {
          id: 'list',
          type: 'list',
          kind: 'bullet',
          items: [
            {
              id: 'shared',
              content: [{ type: 'text', text: '중복 항목' }],
              children: [
                { id: 'shared', content: [{ type: 'text', text: '중첩 중복' }] },
              ],
            },
          ],
        },
      ],
    },
  });
  assert.equal(blocks[0].id, 'shared');
  assert.notEqual(blocks[1].id, 'shared');
  assert.notEqual(blocks[1].children[0].id, 'shared');
  assert.notEqual(blocks[1].id, blocks[1].children[0].id);
});

test('does not duplicate a legacy title already present in a heading with inline formatting', () => {
  const blocks = roundTrip({
    legacyTitle: '기존 제목',
    structure: {
      version: 1,
      blocks: [
        {
          id: 'title',
          type: 'heading',
          level: 3,
          content: [
            { type: 'text', text: '기존 ', marks: { bold: true } },
            {
              type: 'link',
              href: 'https://example.test',
              children: [{ type: 'text', text: '제목' }],
            },
          ],
        },
      ],
    },
  });
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].id, 'title');
});
