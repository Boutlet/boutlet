import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { LinkPreviewApiResult } from '~/lib/api/posts/link-preview.api';

import { createPostEditorLinkPreviewController } from '../blocks/post-editor-link-preview-controller';
import {
  createPlainThreadsLink,
  createThreadsEmbedProps,
  insertThreadsEmbedFromPaste,
  threadsAwarePreviewDedupKey,
  threadsPropsFromParagraph,
  threadsPropsFromShareMetadata,
  threadsUrlFromParagraph,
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

const shareUrl = 'https://www.threads.com/share/QLje76jNi/';
function shareMetadata(normalizedUrl = url): LinkPreviewApiResult {
  return {
    id: 'share-preview',
    url: shareUrl,
    normalizedUrl,
    title: null,
    description: null,
    image: null,
    siteName: 'Threads',
    favicon: null,
    status: 'SUCCESS',
    cached: false,
  };
}
function metadataResponse(normalizedUrl = url) {
  return {
    ok: true as const,
    status: 200,
    headers: new Headers(),
    data: shareMetadata(normalizedUrl),
  };
}
const settleLookup = () => new Promise<void>((resolve) => setImmediate(resolve));

test('share tokens are resolved through metadata instead of being treated as post shortcodes', () => {
  assert.equal(createThreadsEmbedProps(shareUrl), undefined);
  assert.equal(
    threadsPropsFromShareMetadata(shareUrl, shareMetadata())?.shortcode,
    shortcode,
  );
  assert.equal(threadsPropsFromShareMetadata(shareUrl, shareMetadata())?.url, url);
  for (const normalizedUrl of [
    shareUrl,
    'https://example.com/@boutlet/post/C8YcmV2ySg7',
    'javascript:alert(1)',
    'https://www.threads.com/@boutlet',
  ])
    assert.equal(
      threadsPropsFromShareMetadata(shareUrl, shareMetadata(normalizedUrl)),
      undefined,
    );
  assert.equal(
    threadsPropsFromShareMetadata('https://example.com', shareMetadata()),
    undefined,
  );
  assert.equal(
    threadsAwarePreviewDedupKey(shareUrl),
    threadsAwarePreviewDedupKey('https://threads.net/share/QLje76jNi/?xmt=AQ'),
  );
  assert.notEqual(
    threadsAwarePreviewDedupKey(shareUrl),
    threadsAwarePreviewDedupKey('https://threads.com/share/qlje76jni/'),
  );
});

test('pasting a share link creates a pending card and resolves it to the actual Threads post', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'share', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const calls: string[] = [];
  let signal: AbortSignal | undefined;
  const controller = createPostEditorLinkPreviewController(
    editor,
    async (value, requestSignal) => {
      calls.push(value);
      signal = requestSignal;
      return metadataResponse();
    },
  );
  try {
    assert.equal(
      insertThreadsEmbedFromPaste(editor, 'https://threads.net/share/QLje76jNi/?xmt=AQ'),
      true,
    );
    assert.equal(editor.document[0].id, 'share');
    assert.equal(editor.document[0].type, 'linkPreview');
    assert.equal(editor.document[0].props.url, shareUrl);
    assert.equal(editor.document[0].props.status, 'pending');
    assert.equal(editor.document[1].type, 'paragraph');
    assert.equal(editor.getTextCursorPosition().block.id, editor.document[1].id);
    assert.throws(() => assertEditorDocumentSupported(editor.document));
    controller.scan();
    await settleLookup();
    assert.deepEqual(calls, [shareUrl]);
    assert.ok(signal instanceof AbortSignal);
    const resolved = editor.getBlock('share');
    assert.equal(resolved.type, 'threadsEmbed');
    if (resolved.type !== 'threadsEmbed') return;
    assert.equal(resolved.props.url, url);
    assert.equal(resolved.props.shortcode, shortcode);
    assert.notEqual(resolved.props.shortcode, 'QLje76jNi');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('standalone shares resolve only after leaving their paragraph; code, descriptive links and prose stay authored', async () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'share', type: 'paragraph', content: shareUrl },
      {
        id: 'coded',
        type: 'paragraph',
        content: [{ type: 'text', text: shareUrl, styles: { code: true } }],
      },
      { id: 'descriptive', ...createPlainThreadsLink(shareUrl, 'View on Threads') },
      { id: 'prose', type: 'paragraph', content: `Read ${shareUrl}` },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const calls: string[] = [];
  const controller = createPostEditorLinkPreviewController(editor, async (value) => {
    calls.push(value);
    return metadataResponse();
  });
  try {
    editor.setTextCursorPosition('share', 'end');
    controller.scan();
    assert.equal(calls.length, 0);
    assert.equal(threadsUrlFromParagraph(editor.document[0]), shareUrl);
    assert.equal(threadsUrlFromParagraph(editor.document[1]), undefined);
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    await settleLookup();
    assert.deepEqual(calls, [shareUrl]);
    assert.deepEqual(
      editor.document.slice(0, 4).map((block) => block.type),
      ['threadsEmbed', 'paragraph', 'paragraph', 'paragraph'],
    );
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('unresolved shares keep their original URL and are not retried every editor scan', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'share', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  let calls = 0;
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    calls++;
    return { ok: false as const, cause: new Error('unavailable') };
  });
  try {
    insertThreadsEmbedFromPaste(editor, shareUrl);
    controller.scan();
    await settleLookup();
    assert.equal(editor.document[0].type, 'paragraph');
    assert.equal(editor.document[0].content[0].type, 'link');
    assert.equal(editor.document[0].content[0].href, shareUrl);
    assert.equal(threadsUrlFromParagraph(editor.document[0]), undefined);
    controller.scan();
    assert.equal(calls, 1);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('late responses cannot overwrite an edited/deleted/read-only editor or a disposed controller', async (t) => {
  for (const action of ['edit', 'delete', 'read-only', 'dispose'] as const) {
    const editor = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: [{ id: 'share', type: 'paragraph' }],
    });
    t.mock.method(editor, 'focus', () => {});
    let resolve!: (value: ReturnType<typeof metadataResponse>) => void;
    let signal: AbortSignal | undefined;
    const controller = createPostEditorLinkPreviewController(
      editor,
      (_value, requestSignal) => {
        signal = requestSignal;
        return new Promise((done) => {
          resolve = done;
        });
      },
    );
    try {
      insertThreadsEmbedFromPaste(editor, shareUrl);
      controller.scan();
      if (action === 'edit')
        editor.updateBlock('share', { type: 'paragraph', content: 'Keep my changes' });
      if (action === 'delete') editor.removeBlocks(['share']);
      if (action === 'read-only') editor.isEditable = false;
      if (action === 'dispose') controller.dispose();
      else controller.cancelInvalid();
      const snapshot = editor.document;
      assert.equal(signal?.aborted, true, action);
      resolve(metadataResponse());
      await settleLookup();
      assert.deepEqual(editor.document, snapshot, action);
    } finally {
      controller.dispose();
      editor._tiptapEditor.destroy();
    }
  }
});

test('Undo and Redo of a pending share cannot revive the old lookup', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'share', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const resolvers: Array<(value: ReturnType<typeof metadataResponse>) => void> = [];
  const signals: AbortSignal[] = [];
  const controller = createPostEditorLinkPreviewController(editor, (_url, signal) => {
    signals.push(signal!);
    return new Promise((resolve) => {
      resolvers.push(resolve);
    });
  });
  try {
    insertThreadsEmbedFromPaste(editor, shareUrl);
    const pending = editor.document[0];
    controller.scan();
    editor.updateBlock('share', { type: 'paragraph', content: [] });
    controller.cancelInvalid();
    editor.updateBlock('share', pending);
    controller.scan();
    assert.equal(signals[0].aborted, true);
    assert.equal(resolvers.length, 2);
    resolvers[0](metadataResponse());
    await settleLookup();
    assert.equal(editor.document[0].type, 'linkPreview');
    resolvers[1](metadataResponse('https://www.threads.com/@boutlet/post/NewPost'));
    await settleLookup();
    const resolved = editor.getBlock('share');
    assert.equal(resolved.type, 'threadsEmbed');
    if (resolved.type === 'threadsEmbed')
      assert.equal(resolved.props.shortcode, 'NewPost');
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('share preview hydration uses the resolved URL while unresolved legacy cards remain editable', async () => {
  const blocks = getInitialEditorBlocks({
    structure: {
      version: 1,
      blocks: [
        {
          id: 'resolved',
          type: 'linkPreview',
          url: shareUrl,
          linkPreviewId: 'share-preview',
        },
        { id: 'legacy', type: 'linkPreview', url: shareUrl, status: 'failed' },
      ],
    },
    linkPreviewsById: { 'share-preview': { ...shareMetadata(), fetchedAt: null } },
  });
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: blocks,
  });
  const controller = createPostEditorLinkPreviewController(editor, async () =>
    metadataResponse(),
  );
  try {
    assert.equal(editor.document[0].type, 'threadsEmbed');
    assert.equal(editor.document[0].props.shortcode, shortcode);
    assert.equal(editor.document[1].type, 'linkPreview');
    controller.scan();
    await settleLookup();
    assert.equal(editor.document[1].type, 'threadsEmbed');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('share resolution rejects a mismatched token or non-success result and never trusts authored normalizedUrl', async () => {
  for (const result of [
    { ...shareMetadata(), url: 'https://www.threads.com/share/OtherToken/' },
    { ...shareMetadata(), status: 'FAILED' as const },
    { ...shareMetadata(), status: 'BLOCKED' as const },
  ])
    assert.equal(threadsPropsFromShareMetadata(shareUrl, result), undefined);
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        id: 'authored',
        type: 'linkPreview',
        props: { url: shareUrl, normalizedUrl: url, status: 'success' },
      },
    ],
  });
  let calls = 0;
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    calls++;
    return metadataResponse('https://www.threads.com/@threads/post/ActualPost');
  });
  try {
    controller.scan();
    assert.equal(editor.document[0].type, 'linkPreview');
    assert.equal(calls, 1);
    await settleLookup();
    const resolved = editor.getBlock('authored');
    assert.equal(resolved.type, 'threadsEmbed');
    if (resolved.type === 'threadsEmbed')
      assert.equal(resolved.props.shortcode, 'ActualPost');
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('the shared lookup controller preserves direct widgets and ordinary metadata fallbacks', async () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'threads', type: 'paragraph', content: url },
      { id: 'x', type: 'paragraph', content: 'https://x.com/boutlet/status/20' },
      { id: 'youtube', type: 'paragraph', content: 'https://youtu.be/dQw4w9WgXcQ' },
      { id: 'ordinary', type: 'paragraph', content: 'https://example.com/' },
      { id: 'failed', type: 'paragraph', content: 'https://example.com/failed' },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const calls: string[] = [];
  const controller = createPostEditorLinkPreviewController(editor, async (value) => {
    calls.push(value);
    if (value.endsWith('/failed'))
      return { ok: false as const, cause: new Error('failed') };
    return {
      ...metadataResponse(),
      data: { ...shareMetadata(), url: value, normalizedUrl: value, siteName: 'Example' },
    };
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    await settleLookup();
    assert.deepEqual(calls, ['https://example.com/', 'https://example.com/failed']);
    assert.deepEqual(
      editor.document.slice(0, 5).map((block) => block.type),
      ['threadsEmbed', 'xEmbed', 'youtubeEmbed', 'linkPreview', 'paragraph'],
    );
    const ordinary = editor.getBlock('ordinary');
    assert.equal(ordinary.type, 'linkPreview');
    if (ordinary.type === 'linkPreview')
      assert.equal(ordinary.props.url, 'https://example.com/');
    assert.equal(editor.document[4].content[0].text, 'https://example.com/failed');
    controller.scan();
    assert.equal(calls.length, 2);
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});
