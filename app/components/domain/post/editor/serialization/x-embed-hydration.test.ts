import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import {
  createPlainXLink,
  createXEmbedProps,
  insertXEmbedFromPaste,
  xAwarePreviewDedupKey,
  xPropsFromParagraph,
} from '../blocks/x-embed-utils';
import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import { EditorHydrationError, getInitialEditorBlocks } from './initial-editor-blocks';

const statusId = '1843612345678901234';
const legacyUrl = `https://twitter.com/boutlet/status/${statusId}/photo/1?s=20`;
const url = `https://x.com/boutlet/status/${statusId}`;

function hydrate(structure: PostDocumentV1) {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({ structure }),
  });
  const document = editor.document;
  editor._tiptapEditor.destroy();
  return document;
}

test('X embed hydration preserves identity and title with URL-derived string ID', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      { id: 'post', type: 'embed', provider: 'x', url: legacyUrl, title: 'Post title' },
    ],
  });
  assert.equal(blocks[0].id, 'post');
  assert.equal(blocks[0].type, 'xEmbed');
  if (blocks[0].type !== 'xEmbed') return;
  assert.deepEqual(
    {
      url: blocks[0].props.url,
      title: blocks[0].props.title,
      statusId: blocks[0].props.statusId,
    },
    { url, title: 'Post title', statusId },
  );
  assert.doesNotThrow(() => assertEditorDocumentSupported(blocks));
  const reopened = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: JSON.parse(JSON.stringify(blocks)),
  });
  assert.deepEqual(reopened.document, blocks);
  reopened._tiptapEditor.destroy();
});

test('ID-only X embeds hydrate while supplied URLs remain authoritative', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      { id: 'id-only', type: 'embed', provider: 'x', statusId, title: 'ID title' },
      { id: 'with-url', type: 'embed', provider: 'x', url, statusId: '20' },
    ],
  });
  assert.equal(blocks[0].type, 'xEmbed');
  assert.equal(blocks[1].type, 'xEmbed');
  if (blocks[0].type !== 'xEmbed' || blocks[1].type !== 'xEmbed') return;
  assert.equal(blocks[0].props.url, `https://x.com/i/web/status/${statusId}`);
  assert.equal(blocks[0].props.title, 'ID title');
  assert.equal(blocks[0].props.statusId, statusId);
  assert.equal(blocks[1].props.statusId, statusId);
});

test('legacy X previews hydrate without successful metadata lookup', () => {
  const blocks = getInitialEditorBlocks({
    structure: {
      version: 1,
      blocks: [
        {
          id: 'failed',
          type: 'linkPreview',
          url: legacyUrl,
          title: 'Old title',
          status: 'failed',
        },
        {
          id: 'blocked',
          type: 'linkPreview',
          url,
          status: 'blocked',
          linkPreviewId: 'blocked-preview',
        },
        { id: 'lookup', type: 'linkPreview', url: '', linkPreviewId: 'lookup-preview' },
        {
          id: 'ordinary',
          type: 'linkPreview',
          url: 'https://example.com',
          linkPreviewId: 'ordinary-preview',
        },
      ],
    },
    linkPreviewsById: {
      'lookup-preview': {
        id: 'lookup-preview',
        url: legacyUrl,
        normalizedUrl: url,
        title: 'Lookup title',
        description: null,
        image: null,
        siteName: 'X',
        favicon: null,
        status: 'FAILED',
        fetchedAt: null,
      },
    },
  });
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: blocks,
  });
  assert.deepEqual(
    editor.document.map((block) => block.type),
    ['xEmbed', 'xEmbed', 'xEmbed', 'linkPreview'],
  );
  if (editor.document[0].type === 'xEmbed')
    assert.equal(editor.document[0].props.title, 'Old title');
  if (editor.document[2].type === 'xEmbed')
    assert.equal(editor.document[2].props.title, 'Lookup title');
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('invalid X destinations cannot silently replace an existing document', () => {
  for (const block of [
    {
      id: 'profile',
      type: 'embed',
      provider: 'x',
      url: 'https://x.com/boutlet',
      statusId,
    },
    { id: 'unsafe', type: 'embed', provider: 'x', url: 'javascript:alert(1)', statusId },
    { id: 'empty-url', type: 'embed', provider: 'x', url: '', statusId },
    { id: 'bad-id', type: 'embed', provider: 'x', statusId: '1e10' },
    { id: 'html-only', type: 'embed', provider: 'x', html: '<script>original</script>' },
  ] as PostDocumentV1['blocks'])
    assert.throws(
      () => getInitialEditorBlocks({ structure: { version: 1, blocks: [block] } }),
      EditorHydrationError,
    );
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { type: 'xEmbed', props: { url: 'https://x.com/search', statusId } },
    ],
  });
  assert.throws(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('only standalone URLs and URL-labelled links are X auto-conversion candidates', () => {
  const paragraph = {
    id: 'url',
    type: 'paragraph',
    content: [{ type: 'text', text: legacyUrl }],
    children: [],
  };
  assert.equal(xPropsFromParagraph(paragraph)?.statusId, statusId);
  assert.equal(
    xPropsFromParagraph({
      ...paragraph,
      content: [{ type: 'link', href: url, content: [{ type: 'text', text: url }] }],
    })?.statusId,
    statusId,
  );
  for (const block of [
    { ...paragraph, content: [{ type: 'text', text: `Read ${url}` }] },
    {
      ...paragraph,
      content: [
        { type: 'link', href: url, content: [{ type: 'text', text: 'View on X' }] },
      ],
    },
    ...['quote', 'bulletListItem', 'codeBlock', 'heading'].map((type) => ({
      ...paragraph,
      type,
    })),
    { ...paragraph, children: [{ type: 'paragraph' }] },
  ])
    assert.equal(xPropsFromParagraph(block), undefined);
});

test('inline-code X URLs remain authored paragraphs and coded link labels are not embedded', () => {
  const plain = {
    id: 'url',
    type: 'paragraph',
    content: [{ type: 'text', text: url, styles: { code: false } }],
    children: [],
  };
  assert.equal(xPropsFromParagraph(plain)?.statusId, statusId);
  assert.equal(
    xPropsFromParagraph({
      ...plain,
      content: [{ type: 'text', text: url, styles: { code: true } }],
    }),
    undefined,
  );
  assert.equal(
    xPropsFromParagraph({
      ...plain,
      content: [
        {
          type: 'link',
          href: url,
          content: [
            { type: 'text', text: 'https://x.com/', styles: { code: true } },
            { type: 'text', text: `boutlet/status/${statusId}`, styles: {} },
          ],
        },
      ],
    }),
    undefined,
  );
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        id: 'coded',
        type: 'paragraph',
        content: [{ type: 'text', text: url, styles: { code: true } }],
      },
    ],
  });
  const coded = editor.document[0];
  assert.equal(xPropsFromParagraph(coded), undefined);
  assert.equal(coded.type, 'paragraph');
  if (coded.type === 'paragraph' && coded.content[0].type === 'text')
    assert.equal(coded.content[0].styles.code, true);
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  assert.equal(insertXEmbedFromPaste(editor, url), false);
  editor._tiptapEditor.destroy();
});

test('X post URL aliases share a dedup key without changing ordinary URL behavior', () => {
  assert.equal(xAwarePreviewDedupKey(url), xAwarePreviewDedupKey(legacyUrl));
  assert.equal(
    xAwarePreviewDedupKey(url),
    xAwarePreviewDedupKey(`https://x.com/i/web/status/${statusId}`),
  );
  assert.notEqual(
    xAwarePreviewDedupKey(url),
    xAwarePreviewDedupKey('https://x.com/boutlet/status/20'),
  );
  assert.equal(xAwarePreviewDedupKey('example.com/path'), 'https://example.com/path');
});

test('restoring an ordinary descriptive link prevents immediate re-embedding', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [createPlainXLink(url, 'X에서 보기')],
  });
  assert.equal(editor.document[0].type, 'paragraph');
  assert.equal(xPropsFromParagraph(editor.document[0]), undefined);
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('X paste creates a following paragraph and has a single Undo/Redo transaction', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'empty', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    const before = editor.transact((tr) => tr.doc.toJSON());
    let state = EditorState.create({
      schema: editor.pmSchema,
      doc: editor.transact((tr) => tr.doc),
      plugins: [history()],
    });
    let replacement: Transaction;
    editor.transact((tr) => {
      replacement = tr;
      assert.equal(insertXEmbedFromPaste(editor, legacyUrl), true);
    });
    assert.equal(editor.document[0].id, 'empty');
    assert.equal(editor.document[0].type, 'xEmbed');
    assert.equal(editor.document[1].type, 'paragraph');
    assert.equal(editor.getTextCursorPosition().block.id, editor.document[1].id);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    state = state.apply(replacement!);
    const after = state.doc.toJSON();
    assert.equal(
      undo(state, (tr) => {
        state = state.apply(tr);
      }),
      true,
    );
    assert.deepEqual(state.doc.toJSON(), before);
    assert.equal(
      redo(state, (tr) => {
        state = state.apply(tr);
      }),
      true,
    );
    assert.deepEqual(state.doc.toJSON(), after);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('X paste preserves surrounding prose, selected text and unsupported destinations', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'prose', type: 'paragraph', content: 'Keep this sentence' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const before = editor.document;
  assert.equal(insertXEmbedFromPaste(editor, url), false);
  assert.equal(insertXEmbedFromPaste(editor, 'https://example.com'), false);
  assert.deepEqual(editor.document, before);
  editor.updateBlock('prose', { content: [] });
  t.mock.method(editor, 'getSelectedText', () => 'selected');
  assert.equal(insertXEmbedFromPaste(editor, url), false);
  assert.equal(createXEmbedProps('https://x.com/boutlet'), undefined);
  editor._tiptapEditor.destroy();
});

test('X embeds hydrate within existing paid content without altering its boundary', () => {
  const blocks = getInitialEditorBlocks({
    structure: { version: 1, blocks: [{ id: 'boundary', type: 'paywall', key: 'paid' }] },
    paywallsByKey: {
      paid: {
        id: 'paywall-1',
        postId: 'boutlet-post',
        scope: 'BLOCK',
        key: 'paid',
        title: 'Paid content',
        description: null,
        preview: null,
        thumbnailFileId: null,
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
        options: [],
        structure: {
          version: 1,
          blocks: [{ id: 'paid-post', type: 'embed', provider: 'x', url }],
        },
      },
    },
  });
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: blocks,
  });
  assert.equal(editor.document[0].type, 'paywall');
  assert.equal(editor.document[0].children[0].type, 'xEmbed');
  assert.equal(editor.document[0].children[0].id, 'paid-post');
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});
