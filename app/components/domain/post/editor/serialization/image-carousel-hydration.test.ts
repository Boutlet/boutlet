import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type {
  ImageCarouselBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import type { DraftBundleFile } from '~/lib/api/posts/types/post.types';

import {
  findDuplicateCarouselItemUpdates,
  parseCarouselItems,
  serializeCarouselItems,
} from '../media/image-carousel-editor-utils';
import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import { getInitialEditorBlocks } from './initial-editor-blocks';

const blocked: DraftBundleFile = {
  id: 'blocked',
  kind: 'IMAGE',
  status: 'READY',
  nsfwStatus: 'BLOCKED',
  blockedReason: 'NSFW',
  mimeType: 'image/png',
  publicUrl: null,
  renderCache: { original: { url: null, blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj' } },
  width: 640,
  height: 480,
  blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj',
  dominantColorHex: null,
  durationMs: null,
};
const slider: ImageCarouselBlock = {
  id: 'carousel',
  type: 'imageCarousel',
  align: 'center',
  items: [
    {
      id: 'first',
      fileId: 'missing-resource',
      alt: 'First',
      caption: [{ type: 'text', text: 'Caption', marks: { bold: true } }],
    },
    { id: 'second', fileId: 'blocked' },
  ],
};
function editorFor(blocks: PostDocumentV1['blocks']) {
  return BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({
      structure: { version: 1, blocks },
      filesById: { blocked },
    }),
  });
}

test('carousel hydration keeps blocked and missing image references editable and survives editor JSON round-trip', () => {
  const editor = editorFor([slider]);
  try {
    assert.equal(editor.document[0].type, 'imageCarousel');
    const block = editor.document[0];
    if (block.type !== 'imageCarousel') throw new Error('missing carousel');
    assert.deepEqual(parseCarouselItems(block.props.itemsJson), slider.items);
    assert.doesNotMatch(block.props.itemsJson, /"url"|publicUrl|blurhash/);
    assertEditorDocumentSupported(editor.document);
    const reopened = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: JSON.parse(JSON.stringify(editor.document)),
    });
    try {
      assert.deepEqual(reopened.document, editor.document);
    } finally {
      reopened._tiptapEditor.destroy();
    }
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('blocked single images retain permanent file ids and rich captions without requiring a URL', () => {
  const editor = editorFor([
    {
      id: 'image',
      type: 'image',
      fileId: 'blocked',
      caption: [{ type: 'text', text: 'Caption', marks: { italic: true } }],
    },
  ]);
  try {
    const block = editor.document[0];
    if (block.type !== 'image') throw new Error('missing image');
    assert.equal(block.props.fileId, 'blocked');
    assert.equal(block.props.url, '');
    assert.deepEqual(JSON.parse(block.props.captionJson), [
      { type: 'text', text: 'Caption', marks: { italic: true } },
    ]);
    assertEditorDocumentSupported(editor.document);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('empty, partially uploaded and corrupt carousels cannot be saved or published', () => {
  for (const itemsJson of [
    '[]',
    'not json',
    serializeCarouselItems([
      { id: 'uploaded', fileId: 'ready' },
      { id: 'pending', fileId: '' },
    ]),
  ]) {
    const editor = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: [{ type: 'imageCarousel', props: { itemsJson } }],
    });
    try {
      assert.throws(() => assertEditorDocumentSupported(editor.document));
    } finally {
      editor._tiptapEditor.destroy();
    }
  }
});

test('image layout replacement uses one undoable transaction and restores original ids with Undo and Redo', () => {
  const editor = editorFor([
    slider,
    { id: 'after', type: 'paragraph', content: [{ type: 'text', text: 'Text after' }] },
  ]);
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
      editor.replaceBlocks(
        ['carousel'],
        [
          {
            id: 'carousel',
            type: 'image',
            props: { fileId: 'blocked', url: '', caption: 'Caption' },
          },
          { id: 'other', type: 'image', props: { fileId: 'missing-resource', url: '' } },
        ],
      );
    });
    state = state.apply(replacement!);
    assert.deepEqual(
      editor.document.map((block) => block.type),
      ['image', 'image', 'paragraph'],
    );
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

test('copied carousel regenerates only duplicate slide ids, prioritizing the existing gallery', () => {
  const editor = editorFor([{ ...slider, id: 'copied-before-original' }, slider]);
  try {
    let generated = 0;
    const updates = findDuplicateCarouselItemUpdates(
      editor.document,
      new Set(['carousel']),
      () => `fresh-${++generated}`,
    );
    assert.deepEqual(
      updates.map((update) => update.blockId),
      ['copied-before-original'],
    );
    assert.deepEqual(
      updates[0].items.map((item) => item.id),
      ['fresh-1', 'fresh-2'],
    );
    assert.deepEqual(
      updates[0].items.map((item) => item.fileId),
      slider.items.map((item) => item.fileId),
    );
    assert.deepEqual(updates[0].items[0].caption, slider.items[0].caption);
    const original = editor.document.find((block) => block.id === 'carousel');
    if (original.type !== 'imageCarousel') throw new Error('missing original');
    assert.deepEqual(parseCarouselItems(original.props.itemsJson), slider.items);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('carousel copy identities avoid ordinary image attachment ids through nested paywall content', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'first', type: 'image', props: { fileId: 'same-file', url: '' } },
      {
        id: 'paywall',
        type: 'paywall',
        props: { key: 'paid' },
        children: [
          {
            id: 'nested',
            type: 'imageCarousel',
            props: { itemsJson: serializeCarouselItems(slider.items) },
          },
        ],
      },
    ],
  });
  try {
    const updates = findDuplicateCarouselItemUpdates(
      editor.document,
      new Set(['nested']),
      () => 'new-slide',
    );
    assert.deepEqual(
      updates[0].items.map((item) => item.id),
      ['new-slide', 'second'],
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});
