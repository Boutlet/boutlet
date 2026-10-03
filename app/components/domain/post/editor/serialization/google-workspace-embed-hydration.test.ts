import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { uiText } from '~/lib/i18n';

import {
  createGoogleWorkspaceEmbedProps,
  createPlainGoogleWorkspaceLink,
  googleWorkspaceAwarePreviewDedupKey,
  googleWorkspacePropsFromParagraph,
  googleWorkspacePropsFromShareMetadata,
  googleWorkspaceUrlFromParagraph,
  insertGoogleWorkspaceEmbedFromPaste,
} from '../blocks/google-workspace-embed-utils';
import { createPostEditorLinkPreviewController } from '../blocks/post-editor-link-preview-controller';
import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import { EditorHydrationError, getInitialEditorBlocks } from './initial-editor-blocks';

const docs = 'https://docs.google.com/document/d/e/2PACX-PublishedDoc/pub';
const sheets =
  'https://docs.google.com/spreadsheets/d/e/2PACX-PublishedSheet/pubhtml?gid=12&range=A1%3AB14';
const slides = 'https://docs.google.com/presentation/d/e/2PACX-PublishedSlides/pub';
const forms = 'https://docs.google.com/forms/d/e/1FAIpQL-Form/viewform';
const calendar =
  'https://calendar.google.com/calendar/embed?src=public%40group.calendar.google.com&ctz=Asia%2FSeoul';
const drive = 'https://drive.google.com/file/d/DriveFile123/view?resourcekey=0-Key123';
const chart =
  'https://docs.google.com/spreadsheets/d/e/2PACX-PublishedSheet/pubchart?oid=123&format=interactive';
const ordinary = 'https://docs.google.com/spreadsheets/d/EditableSheet/copy?usp=sharing';
const sharedDocs =
  'https://docs.google.com/document/d/SharedDocument123/edit?usp=sharing';

function createEditor(structure: PostDocumentV1) {
  return BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({ structure }),
  });
}

for (const [service, url] of [
  ['docs', docs],
  ['sheets', sheets],
  ['slides', slides],
  ['forms', forms],
  ['calendar', calendar],
  ['drive', drive],
] as const)
  test(`${service} draft hydration derives identity from the published URL and survives raw draft reopening`, () => {
    const editor = createEditor({
      version: 1,
      blocks: [
        {
          id: 'workspace',
          type: 'embed',
          provider: 'google-workspace',
          url,
          title: 'Published source',
          documentId: 'untrusted-id',
          workspaceService: 'docs',
          ...(service === 'slides' ? { workspaceAspectRatio: '4:3' } : {}),
        },
      ],
    });
    try {
      const block = editor.document[0];
      assert.equal(block.id, 'workspace');
      assert.equal(block.type, 'googleWorkspaceEmbed');
      if (block.type !== 'googleWorkspaceEmbed') return;
      const parsed = createGoogleWorkspaceEmbedProps(url)!;
      assert.equal(block.props.url, parsed.url);
      assert.equal(block.props.documentId, parsed.documentId);
      assert.equal(block.props.workspaceService, service);
      assert.equal(block.props.title, 'Published source');
      assert.equal(
        block.props.workspaceAspectRatio,
        service === 'slides' ? '4:3' : '16:9',
      );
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

test('legacy published Google cards hydrate without metadata, unsupported Sheets endpoint cards stay cards', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({
      structure: {
        version: 1,
        blocks: [
          {
            id: 'failed',
            type: 'linkPreview',
            url: docs,
            title: 'Doc title',
            status: 'failed',
          },
          { id: 'blocked', type: 'linkPreview', url: sheets, status: 'blocked' },
          { id: 'lookup', type: 'linkPreview', url: '', linkPreviewId: 'lookup' },
          {
            id: 'ordinary',
            type: 'linkPreview',
            url: ordinary,
            linkPreviewId: 'ordinary',
          },
        ],
      },
      linkPreviewsById: {
        lookup: {
          id: 'lookup',
          url: slides,
          normalizedUrl: slides,
          title: 'Slide title',
          description: null,
          image: null,
          siteName: 'Google Slides',
          favicon: null,
          status: 'FAILED',
          fetchedAt: null,
        },
      },
    }),
  });
  try {
    assert.deepEqual(
      editor.document.map((block) => block.type),
      [
        'googleWorkspaceEmbed',
        'googleWorkspaceEmbed',
        'googleWorkspaceEmbed',
        'linkPreview',
      ],
    );
    if (editor.document[2].type === 'googleWorkspaceEmbed')
      assert.equal(editor.document[2].props.title, 'Slide title');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('unsupported or unsafe saved Google embeds stop hydration instead of overwriting original content', () => {
  for (const url of [
    ordinary,
    'javascript:alert(1)',
    'https://docs.google.com.evil.test/document/d/e/2PACX-PublishedDoc/pub',
    '',
    'https://example.com',
  ])
    assert.throws(
      () =>
        getInitialEditorBlocks({
          structure: {
            version: 1,
            blocks: [
              {
                id: 'original',
                type: 'embed',
                provider: 'google-workspace',
                url,
                documentId: '2PACX-PublishedDoc',
                workspaceService: 'docs',
              },
            ],
          },
        }),
      EditorHydrationError,
    );
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ type: 'googleWorkspaceEmbed', props: { url: ordinary } }],
  });
  assert.throws(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('Google conversion preserves prose, lists, headings, quotes, nested paragraphs and inline code', () => {
  const paragraph = {
    id: 'link',
    type: 'paragraph',
    content: [{ type: 'text', text: docs }],
    children: [],
  };
  assert.equal(googleWorkspacePropsFromParagraph(paragraph)?.workspaceService, 'docs');
  assert.equal(
    googleWorkspacePropsFromParagraph({
      ...paragraph,
      content: [{ type: 'link', href: docs, content: [{ type: 'text', text: docs }] }],
    })?.workspaceService,
    'docs',
  );
  for (const block of [
    { ...paragraph, content: [{ type: 'text', text: `Read ${docs}` }] },
    { ...paragraph, content: [{ type: 'text', text: docs, styles: { code: true } }] },
    {
      ...paragraph,
      content: [
        {
          type: 'link',
          href: docs,
          content: [{ type: 'text', text: docs, styles: { code: true } }],
        },
      ],
    },
    {
      ...paragraph,
      content: [
        {
          type: 'link',
          href: docs,
          content: [{ type: 'text', text: 'Open the document' }],
        },
      ],
    },
    { ...paragraph, children: [{ type: 'paragraph' }] },
    ...['heading', 'quote', 'bulletListItem', 'codeBlock'].map((type) => ({
      ...paragraph,
      type,
    })),
  ])
    assert.equal(googleWorkspacePropsFromParagraph(block), undefined);
});

test('restoring a descriptive ordinary link persists across draft reopening and controller scans', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'opt-out', ...createPlainGoogleWorkspaceLink(docs, '문서 열기') },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Explicit ordinary links must not be looked up');
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    assert.equal(editor.document[0].type, 'paragraph');
    assert.equal(googleWorkspacePropsFromParagraph(editor.document[0]), undefined);
    const reopened = createEditor({
      version: 1,
      blocks: [
        {
          id: 'opt-out',
          type: 'paragraph',
          content: [
            {
              type: 'link',
              href: docs,
              children: [{ type: 'text', text: '문서 열기' }],
            },
          ],
        },
      ],
    });
    assert.equal(reopened.document[0].type, 'paragraph');
    assert.equal(googleWorkspacePropsFromParagraph(reopened.document[0]), undefined);
    reopened._tiptapEditor.destroy();
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('published URL paste inserts a following paragraph and remains a single Undo/Redo transaction', (t) => {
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
      assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, sheets), true);
    });
    assert.equal(editor.document[0].type, 'googleWorkspaceEmbed');
    assert.equal(editor.document[0].id, 'empty');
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

test('paste does not replace selected text, prose, unsupported URLs, read-only or nested content', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'paragraph', type: 'paragraph', content: 'Keep this sentence' },
    ],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    let before = editor.document;
    assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, docs), false);
    assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, ordinary), false);
    assert.deepEqual(editor.document, before);
    editor.updateBlock('paragraph', { content: [] });
    before = editor.document;
    t.mock.method(editor, 'getSelectedText', () => 'selected');
    assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, docs), false);
    t.mock.method(editor, 'getSelectedText', () => '');
    editor.isEditable = false;
    assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, docs), false);
    editor.isEditable = true;
    t.mock.method(editor, 'getParentBlock', () => ({ id: 'nested', type: 'quote' }));
    assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, docs), false);
    assert.deepEqual(editor.document, before);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('automatic conversion avoids metadata, retains authored code and deduplicates published aliases', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'doc', type: 'paragraph', content: docs },
      { id: 'duplicate', type: 'paragraph', content: `${docs}?embedded=true` },
      { id: 'sheet', type: 'paragraph', content: sheets },
      { id: 'slide', type: 'paragraph', content: slides },
      {
        id: 'coded',
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: docs.replace('PublishedDoc', 'CodeDoc'),
            styles: { code: true },
          },
        ],
      },
      {
        id: 'opt-out',
        ...createPlainGoogleWorkspaceLink(
          docs.replace('PublishedDoc', 'OptOut'),
          'Open document',
        ),
      },
      {
        id: 'list',
        type: 'bulletListItem',
        content: docs.replace('PublishedDoc', 'ListDoc'),
      },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Published widgets must not fetch link metadata');
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    assert.deepEqual(
      editor.document.map((block) => block.type),
      [
        'googleWorkspaceEmbed',
        'paragraph',
        'googleWorkspaceEmbed',
        'googleWorkspaceEmbed',
        'paragraph',
        'paragraph',
        'bulletListItem',
        'paragraph',
      ],
    );
    controller.scan();
    assert.equal(
      editor.document.filter((block) => block.type === 'googleWorkspaceEmbed').length,
      3,
    );
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('existing published linkPreview blocks convert directly when editor scan resumes', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        id: 'legacy',
        type: 'linkPreview',
        props: { url: docs, title: 'Legacy title', status: 'pending' },
      },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Known published URL must not perform a metadata lookup');
  });
  try {
    controller.scan();
    const block = editor.document[0];
    assert.equal(block.id, 'legacy');
    assert.equal(block.type, 'googleWorkspaceEmbed');
    if (block.type === 'googleWorkspaceEmbed')
      assert.equal(block.props.title, 'Legacy title');
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('document views preserve sheet and range identity while existing social normalization remains intact', () => {
  assert.equal(
    googleWorkspaceAwarePreviewDedupKey(docs),
    googleWorkspaceAwarePreviewDedupKey(`${docs}?embedded=true`),
  );
  assert.notEqual(
    googleWorkspaceAwarePreviewDedupKey(sheets),
    googleWorkspaceAwarePreviewDedupKey(sheets.replace('gid=12', 'gid=24')),
  );
  assert.equal(
    googleWorkspaceAwarePreviewDedupKey('https://instagram.com/p/AbC/?igsh=tracking'),
    googleWorkspaceAwarePreviewDedupKey('https://www.instagram.com/p/AbC/'),
  );
});

test('published Sheets charts derive chart mode from URL while preserving the original source', () => {
  const editor = createEditor({
    version: 1,
    blocks: [
      {
        id: 'chart',
        type: 'embed',
        provider: 'google-workspace',
        url: chart,
        workspaceService: 'slides',
        workspaceKind: 'chart',
        workspaceAspectRatio: '4:3',
        title: 'Chart title',
      },
    ],
  });
  try {
    const block = editor.document[0];
    assert.equal(block.type, 'googleWorkspaceEmbed');
    if (block.type !== 'googleWorkspaceEmbed') return;
    assert.equal(block.props.workspaceService, 'sheets');
    assert.equal(block.props.workspaceKind, 'chart');
    assert.equal(block.props.workspaceAspectRatio, '4:3');
    assert.equal(block.props.url, createGoogleWorkspaceEmbedProps(chart)!.url);
    assert.equal(block.props.title, 'Chart title');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    assert.notEqual(
      googleWorkspaceAwarePreviewDedupKey(chart),
      googleWorkspaceAwarePreviewDedupKey(sheets),
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('Forms, Calendar, Drive and Sheets charts share direct-paste widget creation', (t) => {
  for (const url of [forms, calendar, drive, chart]) {
    const editor = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: [{ id: 'empty', type: 'paragraph' }],
    });
    t.mock.method(editor, 'focus', () => {});
    try {
      assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, url), true, url);
      assert.equal(editor.document[0].type, 'googleWorkspaceEmbed');
      assert.equal(editor.document[1].type, 'paragraph');
      assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    } finally {
      editor._tiptapEditor.destroy();
    }
  }
});

test('unsupported Sheets endpoints keep the existing metadata card flow', async () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'shared', type: 'paragraph', content: ordinary },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const calls: string[] = [];
  const controller = createPostEditorLinkPreviewController(editor, async (url) => {
    calls.push(url);
    return {
      ok: true as const,
      status: 200,
      headers: new Headers(),
      data: {
        id: 'shared-card',
        url,
        normalizedUrl: url,
        title: 'Shared document',
        description: null,
        image: null,
        siteName: 'Google Sheets',
        favicon: null,
        status: 'SUCCESS' as const,
        cached: true,
      },
    };
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.deepEqual(calls, [ordinary]);
    const block = editor.document[0];
    assert.equal(block.type, 'linkPreview');
    if (block.type !== 'linkPreview') return;
    assert.equal(block.props.linkPreviewId, 'shared-card');
    assert.equal(block.props.title, 'Shared document');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('Google workspace widgets hydrate in paid content while retaining the paywall boundary', () => {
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
          blocks: [
            { id: 'paid-doc', type: 'embed', provider: 'google-workspace', url: docs },
          ],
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
    assert.equal(editor.document[0].children[0].type, 'googleWorkspaceEmbed');
    assert.equal(editor.document[0].children[0].id, 'paid-doc');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});

const formShare = 'https://forms.gle/FormShare123';
const settleLookup = () => new Promise<void>((resolve) => setImmediate(resolve));
function formsMetadata(normalizedUrl = forms) {
  return {
    id: 'forms-preview',
    url: formShare,
    normalizedUrl,
    title: 'A public survey',
    description: null,
    image: null,
    siteName: 'Google Forms',
    favicon: null,
    status: 'SUCCESS' as const,
    cached: false,
  };
}
function formsResponse(normalizedUrl = forms) {
  return {
    ok: true as const,
    status: 200,
    headers: new Headers(),
    data: formsMetadata(normalizedUrl),
  };
}

test('only matching successful Forms share metadata can establish a canonical responder widget', () => {
  assert.equal(createGoogleWorkspaceEmbedProps(formShare), undefined);
  assert.equal(
    googleWorkspacePropsFromShareMetadata(formShare, formsMetadata())?.workspaceService,
    'forms',
  );
  assert.equal(
    googleWorkspacePropsFromShareMetadata(formShare, formsMetadata())?.title,
    'A public survey',
  );
  for (const normalizedUrl of [
    docs,
    ordinary,
    'javascript:alert(1)',
    'https://docs.google.com.evil.test/forms/d/e/1FAIpQL-Form/viewform',
    formShare,
  ])
    assert.equal(
      googleWorkspacePropsFromShareMetadata(formShare, formsMetadata(normalizedUrl)),
      undefined,
    );
  assert.equal(
    googleWorkspacePropsFromShareMetadata(formShare, {
      ...formsMetadata(),
      status: 'FAILED',
    }),
    undefined,
  );
  assert.equal(
    googleWorkspacePropsFromShareMetadata(formShare, {
      ...formsMetadata(),
      url: 'https://forms.gle/DifferentToken',
    }),
    undefined,
  );
  assert.equal(
    googleWorkspaceAwarePreviewDedupKey(formShare),
    googleWorkspaceAwarePreviewDedupKey(`${formShare}/?usp=sharing`),
  );
});

test('pasting Forms short links creates a pending card then resolves to the real responder URL', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'share', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const calls: string[] = [];
  const controller = createPostEditorLinkPreviewController(editor, async (url) => {
    calls.push(url);
    return formsResponse();
  });
  try {
    assert.equal(
      insertGoogleWorkspaceEmbedFromPaste(editor, `${formShare}/?usp=sharing`),
      true,
    );
    assert.equal(editor.document[0].type, 'linkPreview');
    assert.equal(editor.document[0].props.url, formShare);
    assert.throws(() => assertEditorDocumentSupported(editor.document));
    controller.scan();
    await settleLookup();
    assert.deepEqual(calls, [formShare]);
    const block = editor.getBlock('share');
    assert.equal(block.id, 'share');
    assert.equal(block.type, 'googleWorkspaceEmbed');
    if (block.type !== 'googleWorkspaceEmbed') return;
    assert.equal(block.props.url, forms);
    assert.equal(block.props.workspaceService, 'forms');
    assert.equal(block.props.title, 'A public survey');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('Forms short link code, descriptive links, lists and prose remain authored content', () => {
  const plain = {
    id: 'url',
    type: 'paragraph',
    content: [{ type: 'text', text: formShare }],
    children: [],
  };
  assert.equal(googleWorkspaceUrlFromParagraph(plain), formShare);
  assert.equal(googleWorkspacePropsFromParagraph(plain), undefined);
  for (const block of [
    { ...plain, content: [{ type: 'text', text: formShare, styles: { code: true } }] },
    {
      ...plain,
      content: [
        {
          type: 'link',
          href: formShare,
          content: [{ type: 'text', text: formShare, styles: { code: true } }],
        },
      ],
    },
    { ...plain, content: [{ type: 'text', text: `Fill in ${formShare}` }] },
    {
      ...plain,
      content: [
        {
          type: 'link',
          href: formShare,
          content: [{ type: 'text', text: 'Fill in this form' }],
        },
      ],
    },
    { ...plain, type: 'bulletListItem' },
  ])
    assert.equal(googleWorkspaceUrlFromParagraph(block), undefined);
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        id: 'coded',
        type: 'paragraph',
        content: [{ type: 'text', text: formShare, styles: { code: true } }],
      },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Code-styled share URLs must never resolve');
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

for (const operation of ['delete', 'edit', 'undo', 'readonly', 'dispose'] as const)
  test(`Forms resolution never revives stale content after ${operation}`, async (t) => {
    const editor = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: [{ id: 'share', type: 'paragraph' }],
    });
    t.mock.method(editor, 'focus', () => {});
    let resolve!: (result: ReturnType<typeof formsResponse>) => void;
    let signal: AbortSignal;
    const controller = createPostEditorLinkPreviewController(
      editor,
      async (_url, requestSignal) => {
        signal = requestSignal!;
        return new Promise<ReturnType<typeof formsResponse>>((done) => {
          resolve = done;
        });
      },
    );
    try {
      insertGoogleWorkspaceEmbedFromPaste(editor, formShare);
      controller.scan();
      if (operation === 'delete') editor.removeBlocks(['share']);
      if (operation === 'edit')
        editor.updateBlock('share', { props: { url: 'https://forms.gle/NewShare' } });
      if (operation === 'undo')
        editor.updateBlock('share', { type: 'paragraph', content: formShare });
      if (operation === 'readonly') editor.isEditable = false;
      if (operation === 'dispose') controller.dispose();
      controller.cancelInvalid();
      assert.equal(signal.aborted, true);
      const before = editor.document;
      resolve(formsResponse());
      await settleLookup();
      assert.deepEqual(editor.document, before);
    } finally {
      controller.dispose();
      editor._tiptapEditor.destroy();
    }
  });

test('unresolved pasted Forms short links return to a descriptive ordinary link with a Google label', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'share', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const controller = createPostEditorLinkPreviewController(editor, async () =>
    formsResponse(docs),
  );
  try {
    insertGoogleWorkspaceEmbedFromPaste(editor, formShare);
    controller.scan();
    await settleLookup();
    const block = editor.document[0];
    assert.equal(block.type, 'paragraph');
    if (block.type !== 'paragraph') return;
    assert.equal(googleWorkspaceUrlFromParagraph(block), undefined);
    assert.deepEqual(block.content, [
      {
        type: 'link',
        href: formShare,
        content: [
          { type: 'text', text: uiText('googleWorkspaceEmbed.openOriginal'), styles: {} },
        ],
      },
    ]);
    const before = editor.document;
    controller.scan();
    await settleLookup();
    assert.deepEqual(editor.document, before);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('legacy Forms short cards hydrate only from matching resolved metadata and otherwise remain cards', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({
      structure: {
        version: 1,
        blocks: [
          {
            id: 'resolved',
            type: 'linkPreview',
            url: formShare,
            linkPreviewId: 'resolved',
          },
          { id: 'wrong', type: 'linkPreview', url: formShare, linkPreviewId: 'wrong' },
          { id: 'unresolved', type: 'linkPreview', url: formShare, status: 'failed' },
        ],
      },
      linkPreviewsById: {
        resolved: { ...formsMetadata(), id: 'resolved', fetchedAt: null },
        wrong: { ...formsMetadata(docs), id: 'wrong', fetchedAt: null },
      },
    }),
  });
  try {
    assert.deepEqual(
      editor.document.map((block) => block.type),
      ['googleWorkspaceEmbed', 'linkPreview', 'linkPreview'],
    );
    const block = editor.document[0];
    if (block.type === 'googleWorkspaceEmbed') assert.equal(block.props.url, forms);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('restoring a pending Forms share starts a fresh lookup and cannot reuse the pre-Undo response', async (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'share', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const resolvers: Array<(value: ReturnType<typeof formsResponse>) => void> = [];
  const signals: AbortSignal[] = [];
  const controller = createPostEditorLinkPreviewController(editor, (_url, signal) => {
    signals.push(signal!);
    return new Promise((resolve) => {
      resolvers.push(resolve);
    });
  });
  try {
    insertGoogleWorkspaceEmbedFromPaste(editor, formShare);
    const pending = editor.document[0];
    controller.scan();
    editor.updateBlock('share', { type: 'paragraph', content: [] });
    controller.cancelInvalid();
    editor.updateBlock('share', pending);
    controller.scan();
    assert.equal(signals[0].aborted, true);
    assert.equal(resolvers.length, 2);
    resolvers[0](formsResponse());
    await settleLookup();
    assert.equal(editor.getBlock('share').type, 'linkPreview');
    const newForms = forms.replace('1FAIpQL-Form', '1FAIpQL-NewForm');
    resolvers[1](formsResponse(newForms));
    await settleLookup();
    const block = editor.getBlock('share');
    assert.equal(block.type, 'googleWorkspaceEmbed');
    if (block.type === 'googleWorkspaceEmbed') assert.equal(block.props.url, newForms);
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('shared Docs paste creates a read-only widget that survives draft hydration', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'shared-doc', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, sharedDocs), true);
    const block = editor.document[0];
    assert.equal(block.type, 'googleWorkspaceEmbed');
    if (block.type !== 'googleWorkspaceEmbed') return;
    assert.equal(block.id, 'shared-doc');
    assert.equal(block.props.url, sharedDocs.replace('?usp=sharing', ''));
    assert.equal(block.props.workspaceService, 'docs');
    assert.equal(block.props.documentId, 'SharedDocument123');
    assert.equal(editor.document[1].type, 'paragraph');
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

test('shared Docs paragraphs and existing cards become widgets without a metadata lookup', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'shared-paragraph', type: 'paragraph', content: sharedDocs },
      {
        id: 'shared-card',
        type: 'linkPreview',
        props: {
          url: sharedDocs.replace('SharedDocument123', 'SharedDocument456'),
          title: 'Shared document',
        },
      },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('A supported sharing link must not request metadata');
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    for (const block of editor.document.slice(0, 2)) {
      assert.equal(block.type, 'googleWorkspaceEmbed');
      if (block.type !== 'googleWorkspaceEmbed') continue;
      assert.equal(
        block.props.url,
        sharedDocs
          .replace('?usp=sharing', '')
          .replace(
            'SharedDocument123',
            block.id === 'shared-card' ? 'SharedDocument456' : 'SharedDocument123',
          ),
      );
      assert.equal(block.props.workspaceService, 'docs');
    }
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('saved shared Docs link cards and embeds hydrate using the canonical source', () => {
  const editor = createEditor({
    version: 1,
    blocks: [
      { id: 'old-card', type: 'linkPreview', url: sharedDocs, status: 'failed' },
      {
        id: 'saved-embed',
        type: 'embed',
        provider: 'google-workspace',
        url: sharedDocs.replace('/edit?usp=sharing', '/preview'),
        workspaceService: 'slides',
        documentId: 'untrusted',
      },
    ],
  });
  try {
    for (const block of editor.document) {
      assert.equal(block.type, 'googleWorkspaceEmbed');
      if (block.type !== 'googleWorkspaceEmbed') continue;
      assert.equal(block.props.url, sharedDocs.replace('?usp=sharing', ''));
      assert.equal(block.props.workspaceService, 'docs');
      assert.equal(block.props.documentId, 'SharedDocument123');
    }
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});

const sharedSheetsId = '1V-n4qIllnwJxW0Dam5QCY4qFds3W41GCAQ0taDZD_VU';
const sharedSheets = `https://docs.google.com/spreadsheets/d/${sharedSheetsId}/edit?usp=sharing`;
const sharedSheetsSource = sharedSheets.replace('?usp=sharing', '');

test('the reported shared Sheets URL pastes as a widget and survives one Undo/Redo and draft reopening', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'shared-sheet', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    const before = editor.transact((tr) => tr.doc.toJSON());
    let state = EditorState.create({
      schema: editor.pmSchema,
      doc: editor.transact((tr) => tr.doc),
      plugins: [history()],
    });
    let insertion: Transaction;
    editor.transact((tr) => {
      insertion = tr;
      assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, sharedSheets), true);
    });
    const block = editor.getBlock('shared-sheet');
    assert.equal(block.type, 'googleWorkspaceEmbed');
    if (block.type !== 'googleWorkspaceEmbed') return;
    assert.equal(block.props.url, sharedSheetsSource);
    assert.equal(block.props.workspaceService, 'sheets');
    assert.equal(block.props.documentId, sharedSheetsId);
    assert.equal(editor.document[1].type, 'paragraph');
    assert.equal(editor.getTextCursorPosition().block.id, editor.document[1].id);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    state = state.apply(insertion!);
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

test('shared Sheets paragraphs and old cards upgrade directly while code and descriptive links stay authored', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'shared-text', type: 'paragraph', content: sharedSheets },
      {
        id: 'duplicate',
        type: 'paragraph',
        content: sharedSheetsSource.replace('/edit', '/preview'),
      },
      {
        id: 'legacy-card',
        type: 'linkPreview',
        props: {
          url: sharedSheetsSource + '?gid=12&range=A1%3AB14',
          title: 'Shared sheet',
        },
      },
      {
        id: 'coded',
        type: 'paragraph',
        content: [{ type: 'text', text: sharedSheets, styles: { code: true } }],
      },
      {
        id: 'optout',
        ...createPlainGoogleWorkspaceLink(sharedSheets, 'Open spreadsheet'),
      },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Supported shared Sheets must not request link metadata');
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    assert.deepEqual(
      editor.document.map((block) => block.type),
      [
        'googleWorkspaceEmbed',
        'paragraph',
        'googleWorkspaceEmbed',
        'paragraph',
        'paragraph',
        'paragraph',
      ],
    );
    const card = editor.getBlock('legacy-card');
    assert.equal(card.type, 'googleWorkspaceEmbed');
    if (card.type === 'googleWorkspaceEmbed') {
      assert.equal(card.props.workspaceService, 'sheets');
      assert.equal(card.props.documentId, sharedSheetsId);
      assert.equal(card.props.title, 'Shared sheet');
      assert.equal(card.props.url, sharedSheetsSource + '?gid=12&range=A1%3AB14');
    }
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('saved shared Sheets cards and embeds derive their service and identity from the source URL', () => {
  const editor = createEditor({
    version: 1,
    blocks: [
      { id: 'legacy-sheet', type: 'linkPreview', url: sharedSheets, status: 'failed' },
      {
        id: 'saved-sheet',
        type: 'embed',
        provider: 'google-workspace',
        url: sharedSheetsSource.replace('/edit', '/preview'),
        workspaceService: 'docs',
        documentId: 'untrusted',
      },
    ],
  });
  try {
    for (const block of editor.document) {
      assert.equal(block.type, 'googleWorkspaceEmbed');
      if (block.type !== 'googleWorkspaceEmbed') continue;
      assert.equal(block.props.url, sharedSheetsSource);
      assert.equal(block.props.workspaceService, 'sheets');
      assert.equal(block.props.documentId, sharedSheetsId);
    }
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});

const sharedSlidesId = '1k0M2zPL2HJrlshyaP7K6NOxkCpuGzqUHEmIO4DywphA';
const sharedSlides = `https://docs.google.com/presentation/d/${sharedSlidesId}/edit?usp=sharing`;
const sharedSlidesSource = sharedSlides.replace('?usp=sharing', '');

test('the reported shared Slides URL pastes as a widget and survives one Undo/Redo and draft reopening', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'shared-slides', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    const before = editor.transact((tr) => tr.doc.toJSON());
    let state = EditorState.create({
      schema: editor.pmSchema,
      doc: editor.transact((tr) => tr.doc),
      plugins: [history()],
    });
    let insertion: Transaction;
    editor.transact((tr) => {
      insertion = tr;
      assert.equal(insertGoogleWorkspaceEmbedFromPaste(editor, sharedSlides), true);
    });
    const block = editor.getBlock('shared-slides');
    assert.equal(block.type, 'googleWorkspaceEmbed');
    if (block.type !== 'googleWorkspaceEmbed') return;
    assert.equal(block.props.url, sharedSlidesSource);
    assert.equal(block.props.workspaceService, 'slides');
    assert.equal(block.props.documentId, sharedSlidesId);
    assert.equal(editor.document[1].type, 'paragraph');
    assert.equal(editor.getTextCursorPosition().block.id, editor.document[1].id);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    state = state.apply(insertion!);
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
    assert.equal(block.props.workspaceAspectRatio, '16:9');
    editor.updateBlock(block.id, { props: { workspaceAspectRatio: '4:3' } });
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

test('shared Slides paragraphs and old cards upgrade directly while code and descriptive links stay authored', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'shared-text', type: 'paragraph', content: sharedSlides },
      {
        id: 'duplicate',
        type: 'paragraph',
        content: sharedSlidesSource.replace('/edit', '/preview'),
      },
      {
        id: 'legacy-card',
        type: 'linkPreview',
        props: {
          url:
            sharedSlidesSource +
            '?usp=sharing&slide=id.gd5b15f0a3_5_26#slide=id.gd5b15f0a3_5_26',
          title: 'Shared slides',
        },
      },
      {
        id: 'coded',
        type: 'paragraph',
        content: [{ type: 'text', text: sharedSlides, styles: { code: true } }],
      },
      {
        id: 'optout',
        ...createPlainGoogleWorkspaceLink(sharedSlides, 'Open presentation'),
      },
      { id: 'next', type: 'paragraph' },
    ],
  });
  const controller = createPostEditorLinkPreviewController(editor, async () => {
    assert.fail('Supported shared Slides must not request link metadata');
  });
  try {
    editor.setTextCursorPosition('next', 'start');
    controller.scan();
    assert.deepEqual(
      editor.document.map((block) => block.type),
      [
        'googleWorkspaceEmbed',
        'paragraph',
        'googleWorkspaceEmbed',
        'paragraph',
        'paragraph',
        'paragraph',
      ],
    );
    const card = editor.getBlock('legacy-card');
    assert.equal(card.type, 'googleWorkspaceEmbed');
    if (card.type === 'googleWorkspaceEmbed') {
      assert.equal(card.props.workspaceService, 'slides');
      assert.equal(card.props.documentId, sharedSlidesId);
      assert.equal(card.props.title, 'Shared slides');
      assert.equal(card.props.url, sharedSlidesSource + '?slide=id.gd5b15f0a3_5_26');
    }
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('saved shared Slides cards and embeds derive their service and identity from the source URL', () => {
  const editor = createEditor({
    version: 1,
    blocks: [
      { id: 'legacy-slides', type: 'linkPreview', url: sharedSlides, status: 'failed' },
      {
        id: 'saved-slides',
        type: 'embed',
        provider: 'google-workspace',
        url: sharedSlidesSource.replace('/edit', '/preview'),
        workspaceService: 'docs',
        documentId: 'untrusted',
      },
    ],
  });
  try {
    for (const block of editor.document) {
      assert.equal(block.type, 'googleWorkspaceEmbed');
      if (block.type !== 'googleWorkspaceEmbed') continue;
      assert.equal(block.props.url, sharedSlidesSource);
      assert.equal(block.props.workspaceService, 'slides');
      assert.equal(block.props.documentId, sharedSlidesId);
    }
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});
