import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import {
  createPlainYouTubeLink,
  createYouTubeEmbedProps,
  insertYouTubeEmbedFromPaste,
  youTubePropsFromParagraph,
} from '../blocks/youtube-embed-utils';
import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import { EditorHydrationError, getInitialEditorBlocks } from './initial-editor-blocks';

const url = 'https://youtu.be/M7lc1UVf-VE?t=1m30s';

function hydrate(structure: PostDocumentV1) {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({ structure }),
  });
  const document = editor.document;
  editor._tiptapEditor.destroy();
  return document;
}

test('YouTube embed hydration keeps identity, title and URL-derived start without preview metadata', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      {
        id: 'video',
        type: 'embed',
        provider: 'youtube',
        url,
        title: 'Video title',
      },
    ],
  });
  assert.equal(blocks[0].id, 'video');
  assert.equal(blocks[0].type, 'youtubeEmbed');
  if (blocks[0].type !== 'youtubeEmbed') return;
  assert.equal(blocks[0].props.url, url);
  assert.equal(blocks[0].props.title, 'Video title');
  assert.equal(blocks[0].props.videoId, 'M7lc1UVf-VE');
  assert.equal(blocks[0].props.startSeconds, 90);
  assert.doesNotThrow(() => assertEditorDocumentSupported(blocks));

  const reopened = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: JSON.parse(JSON.stringify(blocks)),
  });
  assert.deepEqual(reopened.document, blocks);
  reopened._tiptapEditor.destroy();
});

test('ID-only YouTube embeds hydrate with start time while an existing URL remains authoritative', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      {
        id: 'id-only',
        type: 'embed',
        provider: 'youtube',
        videoId: 'dQw4w9WgXcQ',
        startSeconds: 90,
        title: 'ID-only title',
      },
      {
        id: 'with-url',
        type: 'embed',
        provider: 'youtube',
        url,
        videoId: 'dQw4w9WgXcQ',
        startSeconds: 10,
      },
    ],
  });
  assert.equal(blocks[0].id, 'id-only');
  assert.equal(blocks[0].type, 'youtubeEmbed');
  assert.equal(blocks[1].type, 'youtubeEmbed');
  if (blocks[0].type !== 'youtubeEmbed' || blocks[1].type !== 'youtubeEmbed') return;
  assert.equal(blocks[0].props.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90');
  assert.equal(blocks[0].props.videoId, 'dQw4w9WgXcQ');
  assert.equal(blocks[0].props.startSeconds, 90);
  assert.equal(blocks[0].props.title, 'ID-only title');
  assert.equal(blocks[1].props.url, url);
  assert.equal(blocks[1].props.videoId, 'M7lc1UVf-VE');
  assert.equal(blocks[1].props.startSeconds, 90);
  assert.doesNotThrow(() => assertEditorDocumentSupported(blocks));
});

test('legacy YouTube previews hydrate independently of metadata lookup status', () => {
  const blocks = hydrate({
    version: 1,
    blocks: [
      { id: 'legacy', type: 'linkPreview', url, title: 'Legacy title', status: 'failed' },
      {
        id: 'blocked',
        type: 'linkPreview',
        url,
        title: 'Blocked title',
        status: 'blocked',
        linkPreviewId: 'blocked-preview',
      },
      {
        id: 'ordinary',
        type: 'linkPreview',
        url: 'https://example.com',
        linkPreviewId: 'ordinary-preview',
      },
    ],
  });
  assert.equal(blocks[0].type, 'youtubeEmbed');
  if (blocks[0].type === 'youtubeEmbed')
    assert.equal(blocks[0].props.title, 'Legacy title');
  assert.equal(blocks[1].type, 'youtubeEmbed');
  if (blocks[1].type === 'youtubeEmbed')
    assert.equal(blocks[1].props.title, 'Blocked title');
  assert.equal(blocks[2].type, 'linkPreview');
  assert.doesNotThrow(() => assertEditorDocumentSupported(blocks));
});

test('unsupported embeds and invalid YouTube URLs still protect the original document', () => {
  for (const block of [
    { id: 'custom', type: 'embed', provider: 'custom', html: '<p>Original</p>' },
    { id: 'bad-id', type: 'embed', provider: 'youtube', videoId: 'invalid' },
    {
      id: 'bad-start',
      type: 'embed',
      provider: 'youtube',
      videoId: 'dQw4w9WgXcQ',
      startSeconds: -1,
    },
    {
      id: 'invalid',
      type: 'embed',
      provider: 'youtube',
      url: 'https://youtube.com/@channel',
    },
  ] as PostDocumentV1['blocks'])
    assert.throws(
      () => getInitialEditorBlocks({ structure: { version: 1, blocks: [block] } }),
      EditorHydrationError,
    );

  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ type: 'youtubeEmbed', props: { url: 'javascript:alert(1)' } }],
  });
  assert.throws(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('only a standalone URL or sole URL-labelled link is a YouTube conversion candidate', () => {
  const paragraph = {
    id: 'url',
    type: 'paragraph',
    content: [{ type: 'text', text: url }],
    children: [],
  };
  assert.equal(youTubePropsFromParagraph(paragraph)?.videoId, 'M7lc1UVf-VE');
  assert.equal(
    youTubePropsFromParagraph({
      ...paragraph,
      content: [{ type: 'link', href: url, content: [{ type: 'text', text: url }] }],
    })?.startSeconds,
    90,
  );
  for (const block of [
    { ...paragraph, content: [{ type: 'text', text: `Watch ${url}` }] },
    {
      ...paragraph,
      content: [
        {
          type: 'link',
          href: url,
          content: [{ type: 'text', text: 'Watch on YouTube' }],
        },
      ],
    },
    { ...paragraph, type: 'quote' },
    { ...paragraph, type: 'bulletListItem' },
    { ...paragraph, type: 'codeBlock' },
    { ...paragraph, type: 'heading' },
    { ...paragraph, children: [{ type: 'paragraph' }] },
  ])
    assert.equal(youTubePropsFromParagraph(block), undefined);
});

test('restoring an ordinary descriptive link remains ordinary through serialization', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [createPlainYouTubeLink(url, 'YouTube에서 보기')],
  });
  assert.equal(editor.document[0].type, 'paragraph');
  assert.equal(youTubePropsFromParagraph(editor.document[0]), undefined);
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('empty-paragraph paste inserts a YouTube block and preserves a following input paragraph', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'empty', type: 'paragraph' }],
  });
  t.mock.method(editor, 'focus', () => {});
  assert.equal(insertYouTubeEmbedFromPaste(editor, url), true);
  assert.equal(editor.document[0].id, 'empty');
  assert.equal(editor.document[0].type, 'youtubeEmbed');
  assert.equal(editor.document[1].type, 'paragraph');
  assert.equal(editor.getTextCursorPosition().block.id, editor.document[1].id);
  assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  editor._tiptapEditor.destroy();
});

test('YouTube paste restores the original paragraph with one Undo and Redo', (t) => {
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
      assert.equal(insertYouTubeEmbedFromPaste(editor, url), true);
    });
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

test('paste leaves existing prose and unsupported destinations to the default handler', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'prose', type: 'paragraph', content: 'Keep this sentence' }],
  });
  t.mock.method(editor, 'focus', () => {});
  const before = editor.document;
  assert.equal(insertYouTubeEmbedFromPaste(editor, url), false);
  assert.equal(insertYouTubeEmbedFromPaste(editor, 'https://example.com'), false);
  assert.deepEqual(editor.document, before);
  editor._tiptapEditor.destroy();
  assert.equal(
    createYouTubeEmbedProps('https://youtube.com/playlist?list=abc'),
    undefined,
  );
});
