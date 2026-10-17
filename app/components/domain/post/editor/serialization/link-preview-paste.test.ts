import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { LinkPreviewApiResult } from '~/lib/api/posts/link-preview.api';

import { insertLinkPreviewFromPaste } from '../blocks/link-preview-paste';
import { createPostEditorLinkPreviewController } from '../blocks/post-editor-link-preview-controller';
import { insertPostEditorBlockFromPaste } from '../blocks/post-editor-paste';
import {
  createPostEditorSchema,
  type PostEditorInstance,
} from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';

const url = 'https://www.khan.co.kr/article/202610171937001';
const settleLookup = () => new Promise<void>((resolve) => setImmediate(resolve));
function metadataResponse(value = url) {
  const data: LinkPreviewApiResult = {
    id: 'article-preview',
    url: value,
    normalizedUrl: value,
    title: '기사 제목',
    description: '기사 요약',
    image: 'https://cdn.example.test/article.jpg',
    siteName: '경향신문',
    favicon: 'https://www.khan.co.kr/favicon.ico',
    status: 'SUCCESS',
    cached: true,
  };
  return { ok: true as const, status: 200, headers: new Headers(), data };
}
function createEditor() {
  return BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'paste', type: 'paragraph' }],
  });
}
function previewBlock(editor: PostEditorInstance) {
  const block = editor.getBlock('paste');
  assert.ok(block?.type === 'linkPreview');
  return block;
}

test('a standalone article paste resolves without Enter and retains metadata through serialization', async (t) => {
  const editor = createEditor();
  t.mock.method(editor, 'focus', () => {});
  const calls: string[] = [];
  const controller = createPostEditorLinkPreviewController(editor, async (value) => {
    calls.push(value);
    return metadataResponse(value);
  });
  try {
    assert.equal(insertPostEditorBlockFromPaste(editor, url), true);
    assert.equal(editor.document[0].id, 'paste');
    assert.equal(editor.document[0].type, 'linkPreview');
    assert.equal(editor.document[1].type, 'paragraph');
    assert.equal(editor.getTextCursorPosition().block.id, editor.document[1].id);
    assert.throws(() => assertEditorDocumentSupported(editor.document));
    controller.scan();
    controller.scan();
    await settleLookup();
    assert.deepEqual(calls, [url]);
    const saved = JSON.parse(JSON.stringify(editor.document));
    assert.equal(saved[0].props.linkPreviewId, 'article-preview');
    assert.equal(saved[0].props.title, '기사 제목');
    assert.equal(saved[0].props.description, '기사 요약');
    assert.equal(saved[0].props.status, 'success');
    assert.deepEqual(JSON.parse(saved[0].props.imageJson), {
      url: 'https://cdn.example.test/article.jpg',
    });
    assert.doesNotThrow(() => assertEditorDocumentSupported(saved));
    const reopened = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: saved,
    });
    try {
      assert.deepEqual(JSON.parse(JSON.stringify(reopened.document)), saved);
    } finally {
      reopened._tiptapEditor.destroy();
    }
    controller.scan();
    assert.equal(calls.length, 1);
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('ordinary pending cards hydrate even when selected, but normal typing waits for the next paragraph', async (t) => {
  const editor = createEditor();
  t.mock.method(editor, 'focus', () => {});
  const calls: string[] = [];
  const controller = createPostEditorLinkPreviewController(editor, async (value) => {
    calls.push(value);
    return metadataResponse(value);
  });
  try {
    editor.updateBlock('paste', { content: url });
    editor.setTextCursorPosition('paste', 'end');
    controller.scan();
    assert.deepEqual(calls, []);
    assert.equal(editor.document[0].type, 'paragraph');
    editor.updateBlock('paste', { content: [] });
    assert.equal(insertLinkPreviewFromPaste(editor, url), true);
    editor.setTextCursorPosition(editor.document[0], 'start');
    controller.scan();
    await settleLookup();
    assert.deepEqual(calls, [url]);
    assert.equal(editor.document[0].type, 'linkPreview');
    assert.equal(previewBlock(editor).props.status, 'success');
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('the shared paste dispatcher preserves local provider embeds ahead of metadata cards', (t) => {
  for (const [value, type] of [
    ['https://youtu.be/dQw4w9WgXcQ', 'youtubeEmbed'],
    ['https://x.com/boutlet/status/20', 'xEmbed'],
    ['https://www.threads.com/@boutlet/post/C8YcmV2ySg7', 'threadsEmbed'],
    [url, 'linkPreview'],
  ]) {
    const editor = createEditor();
    t.mock.method(editor, 'focus', () => {});
    try {
      assert.equal(insertPostEditorBlockFromPaste(editor, value), true, value);
      assert.equal(editor.document[0].type, type, value);
      assert.equal(editor.document[1].type, 'paragraph', value);
    } finally {
      editor._tiptapEditor.destroy();
    }
  }
});

test('paste leaves prose, selections, code, lists and nested authored content untouched', (t) => {
  const cases: Array<{
    name: string;
    prepare(editor: PostEditorInstance): void;
  }> = [
    {
      name: 'prose',
      prepare: (editor) => editor.updateBlock('paste', { content: 'Keep this sentence' }),
    },
    {
      name: 'selected text',
      prepare: (editor) => {
        const next = editor.insertBlocks(
          [{ type: 'paragraph', content: 'Selected' }],
          'paste',
          'after',
        )[0];
        editor.setSelection('paste', next);
      },
    },
    {
      name: 'code block',
      prepare: (editor) => editor.updateBlock('paste', { type: 'codeBlock' }),
    },
    {
      name: 'inline code',
      prepare: (editor) => editor.addStyles({ code: true }),
    },
    {
      name: 'list',
      prepare: (editor) => editor.updateBlock('paste', { type: 'bulletListItem' }),
    },
    {
      name: 'children',
      prepare: (editor) =>
        editor.updateBlock('paste', {
          children: [{ type: 'paragraph', content: 'Keep' }],
        }),
    },
    {
      name: 'nested paragraph',
      prepare: (editor) => {
        editor.updateBlock('paste', {
          type: 'quote',
          children: [{ id: 'child', type: 'paragraph' }],
        });
        editor.setTextCursorPosition('child', 'start');
      },
    },
    {
      name: 'read-only',
      prepare: (editor) => {
        editor.isEditable = false;
      },
    },
  ];
  for (const item of cases) {
    const editor = createEditor();
    t.mock.method(editor, 'focus', () => {});
    try {
      item.prepare(editor);
      const before = editor.document;
      assert.equal(insertLinkPreviewFromPaste(editor, url), false, item.name);
      assert.deepEqual(editor.document, before, item.name);
    } finally {
      editor._tiptapEditor.destroy();
    }
  }
});

test('only a single valid web URL is accepted and bare domains are normalized consistently', (t) => {
  const editor = createEditor();
  t.mock.method(editor, 'focus', () => {});
  try {
    for (const value of [
      '',
      'Read ' + url,
      url + '\nhttps://example.com',
      'javascript:alert(1)',
      'file:///etc/passwd',
      'https://',
    ]) {
      assert.equal(insertLinkPreviewFromPaste(editor, value), false, value);
      assert.equal(editor.document[0].type, 'paragraph');
    }
    assert.equal(insertLinkPreviewFromPaste(editor, '  www.example.com/article  '), true);
    assert.equal(previewBlock(editor).props.url, 'https://www.example.com/article');
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('ordinary metadata failure restores the original URL and is not retried on every scan', async (t) => {
  for (const fail of ['response', 'throw'] as const) {
    const editor = createEditor();
    t.mock.method(editor, 'focus', () => {});
    let calls = 0;
    const controller = createPostEditorLinkPreviewController(editor, async () => {
      calls++;
      if (fail === 'throw') throw new Error('Unavailable');
      return { ok: false as const, status: 503 };
    });
    try {
      insertLinkPreviewFromPaste(editor, url);
      controller.scan();
      await settleLookup();
      const restored = editor.document[0];
      assert.equal(restored.type, 'paragraph');
      assert.deepEqual(restored.content, [
        { type: 'link', href: url, content: [{ type: 'text', text: url, styles: {} }] },
      ]);
      controller.scan();
      controller.scan();
      await settleLookup();
      assert.equal(calls, 1, fail);
      assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    } finally {
      controller.dispose();
      editor._tiptapEditor.destroy();
    }
  }
});

test('an existing article card prevents repeated automatic conversion of the same typed URL', async (t) => {
  const editor = createEditor();
  t.mock.method(editor, 'focus', () => {});
  let calls = 0;
  const controller = createPostEditorLinkPreviewController(editor, async (value) => {
    calls++;
    return metadataResponse(value);
  });
  try {
    insertLinkPreviewFromPaste(editor, url);
    controller.scan();
    await settleLookup();
    const next = editor.document[1];
    editor.updateBlock(next, { content: url });
    const cursor = editor.insertBlocks([{ type: 'paragraph' }], next, 'after')[0];
    editor.setTextCursorPosition(cursor);
    controller.scan();
    await settleLookup();
    assert.equal(calls, 1);
    assert.equal(editor.document[1].type, 'paragraph');
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});

test('terminal failed and blocked ordinary cards are not looked up again', async (t) => {
  for (const status of ['FAILED', 'BLOCKED'] as const) {
    const editor = createEditor();
    t.mock.method(editor, 'focus', () => {});
    let calls = 0;
    const controller = createPostEditorLinkPreviewController(editor, async (value) => {
      calls++;
      const response = metadataResponse(value);
      return { ...response, data: { ...response.data, status } };
    });
    try {
      insertLinkPreviewFromPaste(editor, url);
      controller.scan();
      await settleLookup();
      assert.equal(previewBlock(editor).props.status, status.toLowerCase());
      controller.scan();
      // Missing legacy ids do not turn a terminal card into a new pending lookup.
      editor.updateBlock('paste', { props: { linkPreviewId: '' } });
      controller.scan();
      await settleLookup();
      assert.equal(calls, 1, status);
    } finally {
      controller.dispose();
      editor._tiptapEditor.destroy();
    }
  }
});

test('deleting, editing, locking or closing a pasted card aborts its lookup and ignores late metadata', async (t) => {
  for (const action of ['delete', 'edit', 'read-only', 'dispose'] as const) {
    const editor = createEditor();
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
      insertLinkPreviewFromPaste(editor, url);
      controller.scan();
      if (action === 'delete') editor.removeBlocks(['paste']);
      if (action === 'edit')
        editor.updateBlock('paste', { type: 'paragraph', content: 'My replacement' });
      if (action === 'read-only') editor.isEditable = false;
      if (action === 'dispose') controller.dispose();
      else controller.cancelInvalid();
      assert.equal(signal?.aborted, true, action);
      const before = editor.document;
      resolve(metadataResponse());
      await settleLookup();
      assert.deepEqual(editor.document, before, action);
    } finally {
      controller.dispose();
      editor._tiptapEditor.destroy();
    }
  }
});

test('one Undo restores the empty paragraph and Redo restores the entire pasted card', (t) => {
  const editor = createEditor();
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
      assert.equal(insertLinkPreviewFromPaste(editor, url), true);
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

test('Undo and Redo cannot revive metadata from an older pasted-card lookup', async (t) => {
  const editor = createEditor();
  t.mock.method(editor, 'focus', () => {});
  const resolvers: Array<(value: ReturnType<typeof metadataResponse>) => void> = [];
  const signals: AbortSignal[] = [];
  const controller = createPostEditorLinkPreviewController(editor, (_value, signal) => {
    signals.push(signal!);
    return new Promise((resolve) => {
      resolvers.push(resolve);
    });
  });
  try {
    insertLinkPreviewFromPaste(editor, url);
    const pending = editor.document[0];
    controller.scan();
    editor.updateBlock('paste', { type: 'paragraph', content: [] });
    controller.cancelInvalid();
    editor.updateBlock('paste', pending);
    controller.scan();
    assert.equal(signals[0].aborted, true);
    assert.equal(resolvers.length, 2);
    resolvers[0](metadataResponse());
    await settleLookup();
    assert.equal(previewBlock(editor).props.status, 'pending');
    resolvers[1]({
      ...metadataResponse(),
      data: { ...metadataResponse().data, title: 'New lookup' },
    });
    await settleLookup();
    assert.equal(previewBlock(editor).props.title, 'New lookup');
  } finally {
    controller.dispose();
    editor._tiptapEditor.destroy();
  }
});
