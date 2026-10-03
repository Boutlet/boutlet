import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import {
  createInstagramEmbedProps,
  createPlainInstagramLink,
  insertInstagramEmbedFromPaste,
  instagramAwarePreviewDedupKey,
  instagramPropsFromParagraph,
} from '../blocks/instagram-embed-utils';
import { createPostEditorLinkPreviewController } from '../blocks/post-editor-link-preview-controller';
import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import { EditorHydrationError, getInitialEditorBlocks } from './initial-editor-blocks';

const shortcode = 'C8YcmV2ySg7';
const legacyUrl = `https://instagram.com/p/${shortcode}?igsh=tracking`;
const url = `https://www.instagram.com/p/${shortcode}/`;

function hydrate(structure: PostDocumentV1) {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({ structure }),
  });
  const document = editor.document;
  editor._tiptapEditor.destroy();
  return document;
}

test('Instagram embed hydration preserves identity and title with URL-derived case-sensitive shortcode', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      {
        id: 'post',
        type: 'embed',
        provider: 'instagram',
        url: legacyUrl,
        title: 'Post title',
      },
    ],
  });
  assert.equal(blocks[0].id, 'post');
  assert.equal(blocks[0].type, 'instagramEmbed');
  if (blocks[0].type !== 'instagramEmbed') return;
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

test('ID-only Instagram embeds hydrate while supplied URLs remain authoritative', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      {
        id: 'id-only',
        type: 'embed',
        provider: 'instagram',
        shortcode,
        title: 'ID title',
      },
      {
        id: 'with-url',
        type: 'embed',
        provider: 'instagram',
        url,
        shortcode: '20',
        instagramKind: 'reel',
      },
      {
        id: 'id-only-reel',
        type: 'embed',
        provider: 'instagram',
        shortcode,
        instagramKind: 'reel',
      },
    ],
  });
  assert.equal(blocks[0].type, 'instagramEmbed');
  assert.equal(blocks[1].type, 'instagramEmbed');
  if (blocks[0].type !== 'instagramEmbed' || blocks[1].type !== 'instagramEmbed') return;
  assert.equal(blocks[0].props.url, `https://www.instagram.com/p/${shortcode}/`);
  assert.equal(blocks[0].props.title, 'ID title');
  assert.equal(blocks[0].props.shortcode, shortcode);
  assert.equal(blocks[1].props.shortcode, shortcode);
  assert.equal(blocks[1].props.instagramKind, 'post');
  assert.equal(blocks[2].type, 'instagramEmbed');
  if (blocks[2].type !== 'instagramEmbed') return;
  assert.equal(blocks[2].props.url, `https://www.instagram.com/reel/${shortcode}/`);
  assert.equal(blocks[2].props.instagramKind, 'reel');
});

test('legacy Instagram previews hydrate without successful metadata lookup', () => {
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
        siteName: 'Instagram',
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
    ['instagramEmbed', 'instagramEmbed', 'instagramEmbed', 'linkPreview'],
  );
  if (editor.document[0].type === 'instagramEmbed')
    assert.equal(editor.document[0].props.title, 'Old title');
  if (editor.document[2].type === 'instagramEmbed')
    assert.equal(editor.document[2].props.title, 'Lookup title');
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('invalid Instagram destinations cannot silently replace an existing document', () => {
  for (const block of [
    {
      id: 'profile',
      type: 'embed',
      provider: 'instagram',
      url: 'https://www.instagram.com/boutlet/',
      shortcode,
    },
    {
      id: 'unsafe',
      type: 'embed',
      provider: 'instagram',
      url: 'javascript:alert(1)',
      shortcode,
    },
    { id: 'empty-url', type: 'embed', provider: 'instagram', url: '', shortcode },
    { id: 'bad-id', type: 'embed', provider: 'instagram', shortcode: 'bad.code' },
    {
      id: 'html-only',
      type: 'embed',
      provider: 'instagram',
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
        type: 'instagramEmbed',
        props: { url: 'https://www.instagram.com/explore/', shortcode },
      },
    ],
  });
  assert.throws(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('only standalone URLs and URL-labelled links are Instagram auto-conversion candidates', () => {
  const paragraph = {
    id: 'url',
    type: 'paragraph',
    content: [{ type: 'text', text: legacyUrl }],
    children: [],
  };
  assert.equal(instagramPropsFromParagraph(paragraph)?.shortcode, shortcode);
  assert.equal(
    instagramPropsFromParagraph({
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
        {
          type: 'link',
          href: url,
          content: [{ type: 'text', text: 'View on Instagram' }],
        },
      ],
    },
    ...['quote', 'bulletListItem', 'codeBlock', 'heading'].map((type) => ({
      ...paragraph,
      type,
    })),
    { ...paragraph, children: [{ type: 'paragraph' }] },
  ])
    assert.equal(instagramPropsFromParagraph(block), undefined);
});

test('inline-code Instagram URLs remain authored paragraphs and coded link labels are not embedded', () => {
  const plain = {
    id: 'url',
    type: 'paragraph',
    content: [{ type: 'text', text: url, styles: { code: false } }],
    children: [],
  };
  assert.equal(instagramPropsFromParagraph(plain)?.shortcode, shortcode);
  assert.equal(
    instagramPropsFromParagraph({
      ...plain,
      content: [{ type: 'text', text: url, styles: { code: true } }],
    }),
    undefined,
  );
  assert.equal(
    instagramPropsFromParagraph({
      ...plain,
      content: [
        {
          type: 'link',
          href: url,
          content: [
            { type: 'text', text: 'https://www.instagram.com/', styles: { code: true } },
            { type: 'text', text: `p/${shortcode}/`, styles: {} },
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
  assert.equal(instagramPropsFromParagraph(coded), undefined);
  assert.equal(coded.type, 'paragraph');
  if (coded.type === 'paragraph' && coded.content[0].type === 'text')
    assert.equal(coded.content[0].styles.code, true);
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  assert.equal(insertInstagramEmbedFromPaste(editor, url), false);
  editor._tiptapEditor.destroy();
});

test('Instagram post URL aliases share a dedup key without changing ordinary URL behavior', () => {
  assert.equal(
    instagramAwarePreviewDedupKey(url),
    instagramAwarePreviewDedupKey(legacyUrl),
  );
  assert.equal(
    instagramAwarePreviewDedupKey(url),
    instagramAwarePreviewDedupKey(`https://www.instagram.com/p/${shortcode}/`),
  );
  assert.notEqual(
    instagramAwarePreviewDedupKey(url),
    instagramAwarePreviewDedupKey('https://www.instagram.com/p/OtherPost/'),
  );
  assert.equal(
    instagramAwarePreviewDedupKey('example.com/path'),
    'https://example.com/path',
  );
});

test('restoring an ordinary descriptive link prevents immediate re-embedding', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [createPlainInstagramLink(url, 'Instagram에서 보기')],
  });
  assert.equal(editor.document[0].type, 'paragraph');
  assert.equal(instagramPropsFromParagraph(editor.document[0]), undefined);
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('Instagram paste creates a following paragraph and has a single Undo/Redo transaction', (t) => {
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
      assert.equal(insertInstagramEmbedFromPaste(editor, legacyUrl), true);
    });
    assert.equal(editor.document[0].id, 'empty');
    assert.equal(editor.document[0].type, 'instagramEmbed');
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

test('Instagram paste preserves surrounding prose, selected text and unsupported destinations', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'prose', type: 'paragraph', content: 'Keep this sentence' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const before = editor.document;
  assert.equal(insertInstagramEmbedFromPaste(editor, url), false);
  assert.equal(insertInstagramEmbedFromPaste(editor, 'https://example.com'), false);
  assert.deepEqual(editor.document, before);
  editor.updateBlock('prose', { content: [] });
  t.mock.method(editor, 'getSelectedText', () => 'selected');
  assert.equal(insertInstagramEmbedFromPaste(editor, url), false);
  assert.equal(
    createInstagramEmbedProps('https://www.instagram.com/boutlet/'),
    undefined,
  );
  editor._tiptapEditor.destroy();
});

test('Instagram embeds hydrate within existing paid content without altering its boundary', () => {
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
          blocks: [{ id: 'paid-post', type: 'embed', provider: 'instagram', url }],
        },
      },
    },
  });
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: blocks,
  });
  assert.equal(editor.document[0].type, 'paywall');
  assert.equal(editor.document[0].children[0].type, 'instagramEmbed');
  assert.equal(editor.document[0].children[0].id, 'paid-post');
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('reel URLs preserve their presentation route through hydration and editing props', () => {
  const reel = `https://www.instagram.com/reel/${shortcode}/`;
  const blocks = hydrate({
    version: 1,
    blocks: [
      {
        id: 'reel',
        type: 'embed',
        provider: 'instagram',
        url: `${reel}?igsh=tracking`,
        title: 'Reel title',
      },
    ],
  });
  assert.equal(blocks[0].type, 'instagramEmbed');
  if (blocks[0].type !== 'instagramEmbed') return;
  assert.equal(blocks[0].props.url, reel);
  assert.equal(blocks[0].props.shortcode, shortcode);
  assert.equal(blocks[0].props.title, 'Reel title');
  assert.equal(blocks[0].props.instagramKind, 'reel');
  assert.equal(instagramAwarePreviewDedupKey(reel), instagramAwarePreviewDedupKey(url));
});

test('automatic conversion bypasses metadata, deduplicates aliases, and preserves authored code and opt-out links', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'post', type: 'paragraph', content: legacyUrl },
      { id: 'duplicate', type: 'paragraph', content: url },
      {
        id: 'reel',
        type: 'paragraph',
        content: 'https://www.instagram.com/reel/OtherReel/',
      },
      {
        id: 'coded',
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'https://www.instagram.com/p/CodePost/',
            styles: { code: true },
          },
        ],
      },
      {
        id: 'opt-out',
        ...createPlainInstagramLink(
          'https://www.instagram.com/p/OptOut/',
          'View on Instagram',
        ),
      },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Instagram URLs must not request ordinary metadata');
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    assert.deepEqual(
      editor.document.map((block) => block.type),
      [
        'instagramEmbed',
        'paragraph',
        'instagramEmbed',
        'paragraph',
        'paragraph',
        'paragraph',
      ],
    );
    assert.equal(editor.document[0].id, 'post');
    assert.equal(editor.document[2].id, 'reel');
    controller.scan();
    assert.equal(
      editor.document.filter((block) => block.type === 'instagramEmbed').length,
      2,
    );
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('Instagram paste preserves read-only and unsupported nested authored content', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'empty', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    editor.isEditable = false;
    const before = editor.document;
    assert.equal(insertInstagramEmbedFromPaste(editor, url), false);
    assert.deepEqual(editor.document, before);
    editor.isEditable = true;
    t.mock.method(editor, 'getParentBlock', () => ({ id: 'nested', type: 'quote' }));
    assert.equal(insertInstagramEmbedFromPaste(editor, url), false);
    assert.deepEqual(editor.document, before);
  } finally {
    editor._tiptapEditor.destroy();
  }
});
