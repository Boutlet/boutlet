import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, TextSelection, type Transaction } from '@tiptap/pm/state';

import { createPostEditorSchema } from '../schema/post-editor-schema';
import { collectPaywallDocument, getPaywallTransitionError } from './paywall-document';
import {
  insertParagraphAfterEmptyPaywallParagraph,
  paywallBlocksFromProseMirror,
  PostEditorPaywallGuardExtension,
} from './paywall-guard';

const props = {
  key: 'pw_empty_line',
  optionsJson: JSON.stringify([
    {
      id: 'option',
      network: 'GIWA_SEPOLIA',
      token: 'T_USDC',
      price: '1',
      isDefault: 'true',
    },
  ]),
};

function makeEditor(published = false, following = false) {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'public-before', type: 'paragraph', content: 'Public before' },
      {
        id: 'paid',
        type: 'paywall',
        props,
        children: [
          { id: 'private', type: 'paragraph', content: 'Private before' },
          { id: 'blank', type: 'paragraph' },
          ...(following
            ? [
                {
                  id: 'following',
                  type: 'paragraph' as const,
                  content: 'Private following',
                },
              ]
            : []),
        ],
      },
      { id: 'public-after', type: 'paragraph', content: 'Public after' },
    ],
  });
  const extension = PostEditorPaywallGuardExtension({ published, enabled: true })({
    editor,
  });
  const state = EditorState.create({
    schema: editor.pmSchema,
    doc: editor.transact((tr) => tr.doc),
    plugins: [history(), ...extension.prosemirrorPlugins],
  });
  editor.setTextCursorPosition('blank', 'start');
  return { editor, extension, state };
}

test('Enter on an empty paid paragraph preserves a spacer and keeps continued typing paid in draft and published posts', () => {
  for (const published of [false, true]) {
    const { editor, extension, state } = makeEditor(published);
    try {
      const before = editor.document;
      let mutation!: Transaction;
      editor.transact((tr) => {
        mutation = tr;
        assert.equal(extension.keyboardShortcuts!.Enter({ editor }), true);
      });
      assert.equal(mutation.scrolledIntoView, true);
      const guarded = state.applyTransaction(mutation);
      assert.equal(guarded.transactions.length, 1);
      assert.deepEqual(
        paywallBlocksFromProseMirror(guarded.state.doc),
        paywallBlocksFromProseMirror(editor.transact((tr) => tr.doc)),
      );
      assert.equal(editor.getTextCursorPosition().parentBlock?.id, 'paid');
      editor.transact((tr) => tr.insertText('Private after blank'));
      const after = editor.document;
      assert.equal(after.length, 3);
      assert.deepEqual(after[0], before[0]);
      assert.deepEqual(after[2], before[2]);
      assert.equal(after[1].children.length, 3);
      assert.equal(after[1].children[1].id, 'blank');
      assert.deepEqual(after[1].children[1].content, []);
      assert.equal(
        JSON.stringify(after[1].children[2].content).includes('Private after blank'),
        true,
      );
      assert.equal(
        getPaywallTransitionError(before, after, { published, enabled: true }),
        null,
      );
      for (const child of after[1].children)
        assert.equal(
          collectPaywallDocument(after).scopeByBlockId.get(child.id),
          props.key,
        );
    } finally {
      editor._tiptapEditor.destroy();
    }
  }
});

test('the new paid paragraph is inserted before an existing following paid sibling', () => {
  const { editor } = makeEditor(false, true);
  try {
    assert.equal(insertParagraphAfterEmptyPaywallParagraph(editor), true);
    const children = editor.document[1].children;
    assert.deepEqual(
      children
        .map((child) => child.id)
        .filter((id) => id !== editor.getTextCursorPosition().block.id),
      ['private', 'blank', 'following'],
    );
    assert.equal(children[2].id, editor.getTextCursorPosition().block.id);
    assert.equal(children[3].id, 'following');
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('repeated empty Enter remains inside the section without permitting empty blocks to escape', () => {
  const { editor } = makeEditor();
  try {
    const before = editor.document;
    for (let i = 0; i < 3; i++)
      assert.equal(insertParagraphAfterEmptyPaywallParagraph(editor), true);
    assert.equal(editor.document[1].children.length, 5);
    assert.equal(editor.document.length, 3);
    const child = editor.document[1].children.at(-1)!;
    const escaped = structuredClone(editor.document);
    escaped[1].children.pop();
    escaped.push(child);
    assert.equal(
      getPaywallTransitionError(editor.document, escaped, {
        published: false,
        enabled: true,
      }),
      'protected-boundary',
    );
    assert.equal(
      getPaywallTransitionError(before, editor.document, {
        published: false,
        enabled: true,
      }),
      null,
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('public, nonempty, whitespace, hard-break and deeper nested paragraphs keep native handling', () => {
  const { editor } = makeEditor();
  try {
    for (const id of ['public-before', 'private']) {
      editor.setTextCursorPosition(id, 'end');
      const before = editor.document;
      assert.equal(insertParagraphAfterEmptyPaywallParagraph(editor), false);
      assert.deepEqual(editor.document, before);
    }
    editor.insertBlocks(
      [{ id: 'public-blank', type: 'paragraph' }],
      'public-after',
      'after',
    );
    editor.setTextCursorPosition('public-blank', 'start');
    assert.equal(insertParagraphAfterEmptyPaywallParagraph(editor), false);
    for (const text of [' ', '\n']) {
      editor.updateBlock('blank', { content: text });
      editor.setTextCursorPosition('blank', 'start');
      assert.equal(insertParagraphAfterEmptyPaywallParagraph(editor), false);
    }
    editor.updateBlock('blank', {
      content: [],
      children: [{ id: 'nested', type: 'paragraph' }],
    });
    editor.setTextCursorPosition('nested', 'start');
    assert.equal(insertParagraphAfterEmptyPaywallParagraph(editor), false);
    editor.setTextCursorPosition('blank', 'start');
    assert.equal(insertParagraphAfterEmptyPaywallParagraph(editor), false);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('a range selection keeps native replacement handling', () => {
  const { editor } = makeEditor();
  try {
    editor.setTextCursorPosition('private', 'start');
    editor.transact((tr) =>
      tr.setSelection(
        TextSelection.create(tr.doc, tr.selection.from, tr.selection.from + 1),
      ),
    );
    assert.equal(insertParagraphAfterEmptyPaywallParagraph(editor), false);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('blank insertion is one undoable transaction and published payment settings remain guarded', () => {
  const { editor, state } = makeEditor(true);
  try {
    const original = state.doc.toJSON();
    let mutation!: Transaction;
    editor.transact((tr) => {
      mutation = tr;
      insertParagraphAfterEmptyPaywallParagraph(editor);
    });
    let current = state.applyTransaction(mutation).state;
    const inserted = current.doc.toJSON();
    assert.notDeepEqual(inserted, original);
    assert.equal(
      undo(current, (tr) => {
        current = current.applyTransaction(tr).state;
      }),
      true,
    );
    assert.deepEqual(current.doc.toJSON(), original);
    assert.equal(
      redo(current, (tr) => {
        current = current.applyTransaction(tr).state;
      }),
      true,
    );
    assert.deepEqual(current.doc.toJSON(), inserted);
    const before = editor.document;
    const changed = structuredClone(before);
    const section = changed[1];
    if (section.type !== 'paywall') assert.fail('Expected the paid section');
    const optionsJson = JSON.stringify([
      {
        id: 'other',
        network: 'GIWA_SEPOLIA',
        token: 'T_USDC',
        price: '5',
        isDefault: 'true',
      },
    ]);
    changed[1] = { ...section, props: { ...section.props, optionsJson } };
    assert.equal(
      getPaywallTransitionError(before, changed, { published: true, enabled: true }),
      'published-payment',
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});
