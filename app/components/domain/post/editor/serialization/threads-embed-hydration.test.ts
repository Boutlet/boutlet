import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import {
  createPlainThreadsLink,
  createThreadsEmbedProps,
  insertThreadsEmbedFromPaste,
  threadsAwarePreviewDedupKey,
  threadsPropsFromParagraph,
} from '../blocks/threads-embed-utils';
import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import { EditorHydrationError, getInitialEditorBlocks } from './initial-editor-blocks';

const shortcode = 'C8YcmV2ySg7';
const legacyUrl = `https://www.threads.net/@boutlet/post/${shortcode}?xmt=AQG`;
const url = `https://www.threads.com/@boutlet/post/${shortcode}`;

function hydrate(structure: PostDocumentV1) {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({ structure }),
  });
  const document = editor.document;
  editor._tiptapEditor.destroy();
  return document;
}

test('Threads embed hydration preserves identity and title with URL-derived case-sensitive shortcode', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      {
        id: 'post',
        type: 'embed',
        provider: 'threads',
        url: legacyUrl,
        title: 'Post title',
      },
    ],
  });
  assert.equal(blocks[0].id, 'post');
  assert.equal(blocks[0].type, 'threadsEmbed');
  if (blocks[0].type !== 'threadsEmbed') return;
  assert.deepEqual(
    {
      url: blocks[0].props.url,
      title: blocks[0].props.title,
      shortcode: blocks[0].props.shortcode,
    },
    { url, title: 'Post title', shortcode },
  );
  assert.doesNotThrow(() => assertEditorDocumentSupported(blocks));
  const reopened = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: JSON.parse(JSON.stringify(blocks)),
  });
  assert.deepEqual(reopened.document, blocks);
  reopened._tiptapEditor.destroy();
});

test('Shortcode-only Threads embeds hydrate while supplied URLs remain authoritative', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      { id: 'id-only', type: 'embed', provider: 'threads', shortcode, title: 'ID title' },
      { id: 'with-url', type: 'embed', provider: 'threads', url, shortcode: '20' },
    ],
  });
  assert.equal(blocks[0].type, 'threadsEmbed');
  assert.equal(blocks[1].type, 'threadsEmbed');
  if (blocks[0].type !== 'threadsEmbed' || blocks[1].type !== 'threadsEmbed') return;
  assert.equal(blocks[0].props.url, `https://www.threads.com/t/${shortcode}`);
  assert.equal(blocks[0].props.title, 'ID title');
  assert.equal(blocks[0].props.shortcode, shortcode);
  assert.equal(blocks[1].props.shortcode, shortcode);
});

test('legacy Threads previews hydrate without successful metadata lookup', () => {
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
        siteName: 'Threads',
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
    ['threadsEmbed', 'threadsEmbed', 'threadsEmbed', 'linkPreview'],
  );
  if (editor.document[0].type === 'threadsEmbed')
    assert.equal(editor.document[0].props.title, 'Old title');
  if (editor.document[2].type === 'threadsEmbed')
    assert.equal(editor.document[2].props.title, 'Lookup title');
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('invalid Threads destinations cannot silently replace an existing document', () => {
  for (const block of [
    {
      id: 'profile',
      type: 'embed',
      provider: 'threads',
      url: 'https://www.threads.com/@boutlet',
      shortcode,
    },
    {
      id: 'unsafe',
      type: 'embed',
      provider: 'threads',
      url: 'javascript:alert(1)',
      shortcode,
    },
    { id: 'empty-url', type: 'embed', provider: 'threads', url: '', shortcode },
    { id: 'bad-id', type: 'embed', provider: 'threads', shortcode: 'bad.code' },
    {
      id: 'html-only',
      type: 'embed',
      provider: 'threads',
      html: '<script>original</script>',
    },
  ] as PostDocumentV1['blocks'])
    assert.throws(
      () => getInitialEditorBlocks({ structure: { version: 1, blocks: [block] } }),
      EditorHydrationError,
    );
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        type: 'threadsEmbed',
        props: { url: 'https://www.threads.com/search', shortcode },
      },
    ],
  });
  assert.throws(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('only standalone URLs and URL-labelled links are Threads auto-conversion candidates', () => {
  const paragraph = {
    id: 'url',
    type: 'paragraph',
    content: [{ type: 'text', text: legacyUrl }],
    children: [],
  };
  assert.equal(threadsPropsFromParagraph(paragraph)?.shortcode, shortcode);
  assert.equal(
    threadsPropsFromParagraph({
      ...paragraph,
      content: [{ type: 'link', href: url, content: [{ type: 'text', text: url }] }],
    })?.shortcode,
    shortcode,
  );
  for (const block of [
    { ...paragraph, content: [{ type: 'text', text: `Read ${url}` }] },
    {
      ...paragraph,
      content: [
        { type: 'link', href: url, content: [{ type: 'text', text: 'View on Threads' }] },
      ],
    },
    ...['quote', 'bulletListItem', 'codeBlock', 'heading'].map((type) => ({
      ...paragraph,
      type,
    })),
    { ...paragraph, children: [{ type: 'paragraph' }] },
  ])
    assert.equal(threadsPropsFromParagraph(block), undefined);
});

test('inline-code Threads URLs remain authored paragraphs and coded link labels are not embedded', () => {
  const plain = {
    id: 'url',
    type: 'paragraph',
    content: [{ type: 'text', text: url, styles: { code: false } }],
    children: [],
  };
  assert.equal(threadsPropsFromParagraph(plain)?.shortcode, shortcode);
  assert.equal(
    threadsPropsFromParagraph({
      ...plain,
      content: [{ type: 'text', text: url, styles: { code: true } }],
    }),
    undefined,
  );
  assert.equal(
    threadsPropsFromParagraph({
      ...plain,
      content: [
        {
          type: 'link',
          href: url,
          content: [
            { type: 'text', text: 'https://www.threads.com/', styles: { code: true } },
            { type: 'text', text: `@boutlet/post/${shortcode}`, styles: {} },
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
  assert.equal(threadsPropsFromParagraph(coded), undefined);
  assert.equal(coded.type, 'paragraph');
  if (coded.type === 'paragraph' && coded.content[0].type === 'text')
    assert.equal(coded.content[0].styles.code, true);
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  assert.equal(insertThreadsEmbedFromPaste(editor, url), false);
  editor._tiptapEditor.destroy();
});

test('Threads post URL aliases share a dedup key without changing ordinary URL behavior', () => {
  assert.equal(threadsAwarePreviewDedupKey(url), threadsAwarePreviewDedupKey(legacyUrl));
  assert.equal(
    threadsAwarePreviewDedupKey(url),
    threadsAwarePreviewDedupKey(`https://www.threads.com/t/${shortcode}`),
  );
  assert.notEqual(
    threadsAwarePreviewDedupKey(url),
    threadsAwarePreviewDedupKey('https://www.threads.com/@boutlet/post/OtherPost'),
  );
  assert.equal(
    threadsAwarePreviewDedupKey('example.com/path'),
    'https://example.com/path',
  );
  assert.equal(
    threadsAwarePreviewDedupKey('https://twitter.com/boutlet/status/20?s=20'),
    threadsAwarePreviewDedupKey('https://x.com/i/web/status/20'),
  );
  assert.notEqual(
    threadsAwarePreviewDedupKey(url),
    threadsAwarePreviewDedupKey(url.replace(shortcode, shortcode.toLowerCase())),
  );
});

test('restoring an ordinary descriptive link prevents immediate re-embedding', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [createPlainThreadsLink(url, 'Threads에서 보기')],
  });
  assert.equal(editor.document[0].type, 'paragraph');
  assert.equal(threadsPropsFromParagraph(editor.document[0]), undefined);
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('Threads paste creates a following paragraph and has a single Undo/Redo transaction', (t) => {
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
      assert.equal(insertThreadsEmbedFromPaste(editor, legacyUrl), true);
    });
    assert.equal(editor.document[0].id, 'empty');
    assert.equal(editor.document[0].type, 'threadsEmbed');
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

test('Threads paste preserves surrounding prose, selected text and unsupported destinations', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'prose', type: 'paragraph', content: 'Keep this sentence' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const before = editor.document;
  assert.equal(insertThreadsEmbedFromPaste(editor, url), false);
  assert.equal(insertThreadsEmbedFromPaste(editor, 'https://example.com'), false);
  assert.deepEqual(editor.document, before);
  editor.updateBlock('prose', { content: [] });
  t.mock.method(editor, 'getSelectedText', () => 'selected');
  assert.equal(insertThreadsEmbedFromPaste(editor, url), false);
  assert.equal(createThreadsEmbedProps('https://www.threads.com/@boutlet'), undefined);
  editor._tiptapEditor.destroy();
});

test('Threads embeds hydrate within existing paid content without altering its boundary', () => {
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
          blocks: [{ id: 'paid-post', type: 'embed', provider: 'threads', url }],
        },
      },
    },
  });
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: blocks,
  });
  assert.equal(editor.document[0].type, 'paywall');
  assert.equal(editor.document[0].children[0].type, 'threadsEmbed');
  assert.equal(editor.document[0].children[0].id, 'paid-post');
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('Threads paste does not modify read-only editors or nested authored content', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'empty', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    editor.isEditable = false;
    const before = editor.document;
    assert.equal(insertThreadsEmbedFromPaste(editor, url), false);
    assert.deepEqual(editor.document, before);
    editor.isEditable = true;
    t.mock.method(editor, 'getParentBlock', () => ({ id: 'nested', type: 'quote' }));
    assert.equal(insertThreadsEmbedFromPaste(editor, url), false);
    assert.deepEqual(editor.document, before);
  } finally {
    editor._tiptapEditor.destroy();
  }
});
