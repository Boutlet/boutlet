import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { uiText } from '~/lib/i18n';

import {
  createNotionEmbedProps,
  createPlainNotionLink,
  insertNotionEmbedFromPaste,
  notionAwarePreviewDedupKey,
  notionPropsFromMetadata,
  notionPropsFromParagraph,
  notionUrlFromParagraph,
} from '../blocks/notion-embed-utils';
import { createPostEditorLinkPreviewController } from '../blocks/post-editor-link-preview-controller';
import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import { EditorHydrationError, getInitialEditorBlocks } from './initial-editor-blocks';

const pageId = '67c9d9c9e7834ff8b9405349fa57b8e8';
const page = `https://boutlet.notion.site/${pageId}`;
const embed = `https://boutlet.notion.site/ebd/${pageId}`;
const legacy = `https://www.notion.so/Project-${pageId}?pvs=4`;
const alias = 'https://boutlet.notion.site/project';
const rootAlias = 'https://boutlet.notion.site/';
const nextPage = 'https://boutlet.notion.site/77c9d9c9e7834ff8b9405349fa57b8e8';
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
function metadata(url = alias, normalizedUrl = page) {
  return {
    id: 'notion-card',
    url,
    normalizedUrl,
    title: 'Public project',
    description: null,
    image: null,
    siteName: 'Notion',
    favicon: null,
    status: 'SUCCESS' as const,
    cached: false,
  };
}
function response(url = alias, normalizedUrl = page) {
  return {
    ok: true as const,
    status: 200,
    headers: new Headers(),
    data: metadata(url, normalizedUrl),
  };
}
function createEditor(structure: PostDocumentV1) {
  return BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({ structure }),
  });
}

test('Notion draft hydration derives canonical source and identity, ignoring supplied HTML and hints', () => {
  const editor = createEditor({
    version: 1,
    blocks: [
      {
        id: 'notion',
        type: 'embed',
        provider: 'notion',
        url: `${embed}?pvs=4`,
        title: 'A document',
        documentId: 'untrusted',
        html: '<script>bad()</script>',
      },
    ],
  });
  try {
    const block = editor.document[0];
    assert.equal(block.id, 'notion');
    assert.equal(block.type, 'notionEmbed');
    if (block.type !== 'notionEmbed') return;
    assert.equal(block.props.url, page);
    assert.equal(block.props.documentId, pageId);
    assert.equal(block.props.title, 'A document');
    assert.equal('html' in block.props, false);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    const reopened = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: JSON.parse(JSON.stringify(editor.document)),
    });
    assert.deepEqual(reopened.document, editor.document);
    reopened._tiptapEditor.destroy();
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('legacy published cards hydrate directly, verified aliases upgrade, unresolved aliases stay cards', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({
      structure: {
        version: 1,
        blocks: [
          {
            id: 'direct',
            type: 'linkPreview',
            url: embed,
            title: 'Direct',
            status: 'failed',
          },
          { id: 'alias', type: 'linkPreview', url: alias, linkPreviewId: 'resolved' },
          { id: 'private', type: 'linkPreview', url: legacy, linkPreviewId: 'private' },
          { id: 'wrong', type: 'linkPreview', url: alias, linkPreviewId: 'wrong' },
        ],
      },
      linkPreviewsById: {
        resolved: { ...metadata(), fetchedAt: null },
        private: { ...metadata(legacy, legacy), fetchedAt: null },
        wrong: { ...metadata(rootAlias, page), fetchedAt: null },
      },
    }),
  });
  try {
    assert.deepEqual(
      editor.document.map((b) => b.type),
      ['notionEmbed', 'notionEmbed', 'linkPreview', 'linkPreview'],
    );
    const resolved = editor.document[1];
    assert.equal(resolved.type, 'notionEmbed');
    if (resolved.type === 'notionEmbed')
      assert.equal(resolved.props.title, 'Public project');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('invalid or unresolved saved widgets fail hydration without silently discarding originals', () => {
  for (const url of [
    legacy,
    alias,
    'https://example.com/doc',
    'javascript:alert(1)',
    '',
    'https://boutlet.notion.site.evil.test/' + pageId,
  ])
    assert.throws(
      () =>
        getInitialEditorBlocks({
          structure: {
            version: 1,
            blocks: [{ id: 'saved', type: 'embed', provider: 'notion', url }],
          },
        }),
      EditorHydrationError,
    );
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ type: 'notionEmbed', props: { url: legacy } }],
  });
  try {
    assert.throws(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('only matching successful metadata can resolve aliases and legacy page identity', () => {
  assert.equal(createNotionEmbedProps(embed)?.url, page);
  assert.equal(notionPropsFromMetadata(alias, metadata())?.url, page);
  assert.equal(notionPropsFromMetadata(legacy, metadata(legacy))?.documentId, pageId);
  assert.equal(notionPropsFromMetadata(rootAlias, metadata(rootAlias))?.url, page);
  for (const result of [
    { ...metadata(), status: 'FAILED' },
    { ...metadata(), status: 'BLOCKED' },
    metadata(rootAlias),
    metadata(alias, 'https://notion.so/' + pageId),
    metadata(alias, 'javascript:alert(1)'),
    metadata(alias, 'https://boutlet.notion.site.evil.test/' + pageId),
    metadata(alias, 'https://custom.example/' + pageId),
  ])
    assert.equal(notionPropsFromMetadata(alias, result), undefined);
  assert.equal(notionPropsFromMetadata(legacy, metadata(legacy, nextPage)), undefined);
});

test('widget conversion preserves authored descriptive links, code, prose, headings and lists', () => {
  for (const url of [page, alias, legacy]) {
    const paragraph = {
      id: 'url',
      type: 'paragraph',
      content: [{ type: 'text', text: url }],
      children: [],
    };
    assert.equal(notionUrlFromParagraph(paragraph), url);
    for (const block of [
      { ...paragraph, content: [{ type: 'text', text: `Read ${url}` }] },
      { ...paragraph, content: [{ type: 'text', text: url, styles: { code: true } }] },
      {
        ...paragraph,
        content: [
          {
            type: 'link',
            href: url,
            content: [{ type: 'text', text: url, styles: { code: true } }],
          },
        ],
      },
      {
        ...paragraph,
        content: [
          {
            type: 'link',
            href: url,
            content: [{ type: 'text', text: 'Read this document' }],
          },
        ],
      },
      { ...paragraph, children: [{ type: 'paragraph' }] },
      ...['heading', 'quote', 'bulletListItem', 'codeBlock'].map((type) => ({
        ...paragraph,
        type,
      })),
    ])
      assert.equal(notionUrlFromParagraph(block), undefined);
  }
  assert.equal(
    notionPropsFromParagraph({
      id: 'direct',
      type: 'paragraph',
      content: [{ type: 'text', text: page }],
    })?.url,
    page,
  );
});

test('direct paste inserts the next paragraph in one Undo/Redo transaction', (t) => {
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
      assert.equal(insertNotionEmbedFromPaste(editor, embed), true);
    });
    assert.equal(editor.document[0].type, 'notionEmbed');
    assert.equal(editor.document[0].id, 'empty');
    assert.equal(editor.document[1].type, 'paragraph');
    assert.equal(editor.getTextCursorPosition().block.id, editor.document[1].id);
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

test('paste leaves selections, prose, nested content and read-only documents untouched', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'empty', type: 'paragraph', content: 'Keep me' }],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    assert.equal(insertNotionEmbedFromPaste(editor, page), false);
    editor.updateBlock('empty', { content: [] });
    const before = editor.document;
    t.mock.method(editor, 'getSelectedText', () => 'selected');
    assert.equal(insertNotionEmbedFromPaste(editor, page), false);
    t.mock.method(editor, 'getSelectedText', () => '');
    editor.isEditable = false;
    assert.equal(insertNotionEmbedFromPaste(editor, page), false);
    editor.isEditable = true;
    t.mock.method(editor, 'getParentBlock', () => ({ id: 'parent', type: 'quote' }));
    assert.equal(insertNotionEmbedFromPaste(editor, page), false);
    assert.deepEqual(editor.document, before);
    assert.equal(
      insertNotionEmbedFromPaste(editor, 'https://custom.example/' + pageId),
      false,
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('automatic direct conversion and card upgrade avoid metadata and deduplicate canonical aliases', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'direct', type: 'paragraph', content: page },
      { id: 'duplicate', type: 'paragraph', content: embed },
      {
        id: 'card',
        type: 'linkPreview',
        props: { url: nextPage, title: 'Legacy title' },
      },
      {
        id: 'coded',
        type: 'paragraph',
        content: [{ type: 'text', text: alias, styles: { code: true } }],
      },
      { id: 'optout', ...createPlainNotionLink(rootAlias, 'Open project') },
      { id: 'list', type: 'bulletListItem', content: legacy },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Known direct or authored links must not fetch');
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    assert.deepEqual(
      editor.document.map((b) => b.type),
      [
        'notionEmbed',
        'paragraph',
        'notionEmbed',
        'paragraph',
        'paragraph',
        'bulletListItem',
        'paragraph',
      ],
    );
    const legacyCard = editor.document[2];
    assert.equal(legacyCard.type, 'notionEmbed');
    if (legacyCard.type === 'notionEmbed')
      assert.equal(legacyCard.props.title, 'Legacy title');
    assert.equal(notionAwarePreviewDedupKey(page), notionAwarePreviewDedupKey(embed));
    assert.equal(
      notionAwarePreviewDedupKey(alias),
      notionAwarePreviewDedupKey(alias + '/?pvs=4'),
    );
    assert.notEqual(
      notionAwarePreviewDedupKey(page),
      notionAwarePreviewDedupKey(page + '?v=' + pageId),
    );
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('ordinary-link opt-out survives controller scans and draft reopening', () => {
  const editor = createEditor({
    version: 1,
    blocks: [
      {
        id: 'optout',
        type: 'paragraph',
        content: [
          {
            type: 'link',
            href: page,
            children: [{ type: 'text', text: 'Read in Notion' }],
          },
        ],
      },
      { id: 'next', type: 'paragraph', content: [] },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Opt-out must stay ordinary');
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    assert.equal(editor.document[0].type, 'paragraph');
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('alias paste resolves a matching public canonical page and preserves the following paragraph', async (t) => {
  for (const url of [alias, legacy, rootAlias]) {
    const editor = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: [{ id: 'alias', type: 'paragraph' }],
    });
    t.mock.method(editor, 'focus', () => {});
    const calls: string[] = [];
    const controller = createPostEditorLinkPreviewController(editor, async (source) => {
      calls.push(source);
      return response(source);
    });
    try {
      assert.equal(insertNotionEmbedFromPaste(editor, url), true);
      assert.equal(editor.document[0].type, 'linkPreview');
      controller.scan();
      await settle();
      const block = editor.getBlock('alias');
      assert.equal(block.type, 'notionEmbed');
      if (block.type !== 'notionEmbed') continue;
      assert.equal(block.props.url, page);
      assert.equal(block.props.documentId, pageId);
      assert.equal(block.props.title, 'Public project');
      assert.equal(calls.length, 1);
      assert.equal(editor.document[1].type, 'paragraph');
      assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    } finally {
      controller.dispose();
      editor._tiptapEditor.destroy();
    }
  }
});

test('unresolved or private aliases retain a regular metadata card without scan retry loops', async () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'alias', type: 'paragraph', content: alias },
      { id: 'next', type: 'paragraph' },
    ],
  });
  let calls = 0;
  const controller = createPostEditorLinkPreviewController(editor, async (url) => {
    calls++;
    return response(url, url);
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    await settle();
    controller.scan();
    await settle();
    const block = editor.getBlock('alias');
    assert.equal(block.type, 'linkPreview');
    if (block.type !== 'linkPreview') return;
    assert.equal(block.props.url, alias);
    assert.equal(block.props.linkPreviewId, 'notion-card');
    assert.equal(calls, 1);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('mismatched metadata cannot replace the authored alias URL', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'alias', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const controller = createPostEditorLinkPreviewController(editor, async () =>
    response(rootAlias),
  );
  try {
    insertNotionEmbedFromPaste(editor, alias);
    controller.scan();
    await settle();
    const block = editor.getBlock('alias');
    assert.equal(block.type, 'paragraph');
    assert.equal(block.content?.[0].type, 'link');
    if (block.type === 'paragraph' && block.content[0].type === 'link') {
      assert.equal(block.content[0].href, alias);
      assert.equal(block.content[0].content[0].text, uiText('notionEmbed.openOriginal'));
    }
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

for (const mutation of ['edit', 'delete', 'readonly', 'dispose', 'undo-redo'] as const)
  test(`a late canonical response cannot revive a widget after ${mutation}`, async (t) => {
    const editor = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: [{ id: 'alias', type: 'paragraph' }],
    });
    t.mock.method(editor, 'focus', () => {});
    let deliver!: (value: ReturnType<typeof response>) => void;
    let signal!: AbortSignal;
    const controller = createPostEditorLinkPreviewController(
      editor,
      (_url, currentSignal) => {
        signal = currentSignal!;
        return new Promise((resolve) => {
          deliver = resolve;
        });
      },
    );
    const unsubscribe = editor.onChange(controller.cancelInvalid);
    try {
      insertNotionEmbedFromPaste(editor, alias);
      controller.scan();
      if (mutation === 'edit')
        editor.updateBlock('alias', { type: 'paragraph', content: 'Changed content' });
      if (mutation === 'delete') editor.removeBlocks(['alias']);
      if (mutation === 'readonly') editor.isEditable = false;
      if (mutation === 'dispose') controller.dispose();
      if (mutation === 'undo-redo') {
        editor.updateBlock('alias', { type: 'paragraph', content: alias });
        editor.updateBlock('alias', {
          type: 'linkPreview',
          props: { url: alias, status: 'pending' },
        });
      }
      controller.cancelInvalid();
      const before = JSON.stringify(editor.document);
      assert.equal(signal.aborted, true);
      deliver(response());
      await settle();
      assert.equal(JSON.stringify(editor.document), before);
      assert.equal(
        editor.document.some((b) => b.type === 'notionEmbed'),
        false,
      );
    } finally {
      unsubscribe();
      controller.dispose();
      editor._tiptapEditor.destroy();
    }
  });

test('Notion widgets hydrate in paid content while retaining the paywall boundary', () => {
  const initial = getInitialEditorBlocks({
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
          blocks: [{ id: 'paid-notion', type: 'embed', provider: 'notion', url: page }],
        },
      },
    },
  });
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: initial,
  });
  try {
    assert.equal(editor.document[0].type, 'paywall');
    assert.equal(editor.document[0].children[0].type, 'notionEmbed');
    assert.equal(editor.document[0].children[0].id, 'paid-notion');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('restored pending aliases start a fresh lookup and cannot reuse a pre-Undo response', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'alias', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const deliveries: Array<(value: ReturnType<typeof response>) => void> = [];
  const signals: AbortSignal[] = [];
  const controller = createPostEditorLinkPreviewController(editor, (_url, signal) => {
    signals.push(signal!);
    return new Promise((resolve) => deliveries.push(resolve));
  });
  const unsubscribe = editor.onChange(controller.cancelInvalid);
  try {
    insertNotionEmbedFromPaste(editor, alias);
    const pending = editor.getBlock('alias');
    controller.scan();
    editor.updateBlock('alias', { type: 'paragraph', content: [] });
    editor.updateBlock('alias', pending);
    controller.scan();
    assert.equal(deliveries.length, 2);
    assert.equal(signals[0].aborted, true);
    deliveries[0](response(alias, page));
    await settle();
    assert.equal(editor.getBlock('alias').type, 'linkPreview');
    deliveries[1](response(alias, nextPage));
    await settle();
    const block = editor.getBlock('alias');
    assert.equal(block.type, 'notionEmbed');
    if (block.type === 'notionEmbed') assert.equal(block.props.url, nextPage);
  } finally {
    unsubscribe();
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('failed alias metadata preserves a usable source link without a pending save blocker', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'alias', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  let calls = 0;
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    calls++;
    throw new Error('Network unavailable');
  });
  try {
    insertNotionEmbedFromPaste(editor, alias);
    controller.scan();
    await settle();
    const block = editor.getBlock('alias');
    assert.equal(block.type, 'paragraph');
    assert.equal(notionUrlFromParagraph(block), undefined);
    if (block.type === 'paragraph' && block.content[0].type === 'link')
      assert.equal(block.content[0].href, alias);
    controller.scan();
    await settle();
    assert.equal(calls, 1);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});
